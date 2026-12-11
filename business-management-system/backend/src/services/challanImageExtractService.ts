import { AppError } from '../utils/appError.js';

export interface ChallanExtractedRow {
  sr: number;
  cartonNumber: string;
  rawGross: string;
  grossWeight: number;
  confidence?: 'high' | 'medium' | 'low';
  uncertainReason?: string | null;
  hasSequenceWarning?: boolean;
  expectedCartonNumber?: string;
  warningMessage?: string;
}

export interface ChallanExtractionResult {
  rows: ChallanExtractedRow[];
  detectedDate?: string | null;
  notes?: string | null;
  source: 'gemini' | 'text-fallback';
}

const GROSS_MIN = 0.5;
const GROSS_MAX = 200;

const round3 = (value: number): number => Math.round(value * 1000) / 1000;

const cleanToken = (value: string): string =>
  value
    .replace(/[|]/g, ' ')
    .replace(/[^\dA-Za-z./,-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const normalizeCartonNumber = (value: unknown): string => {
  const raw = String(value ?? '').trim();
  // keep digits/letters (some cartons can be alphanumeric), but prefer digits
  const cleaned = raw.replace(/[^0-9A-Za-z-]/g, '');
  return cleaned;
};

const normalizeConfidence = (value: unknown): 'high' | 'medium' | 'low' | undefined => {
  const v = String(value ?? '').trim().toLowerCase();
  if (v === 'high' || v === 'medium' || v === 'low') return v;
  return undefined;
};

const parseGrossWeight = (value: unknown): { rawGross: string; grossWeight: number } | null => {
  if (value === null || value === undefined) return null;
  let raw = String(value).trim();
  if (!raw) return null;

  // Common OCR/handwriting variants: 26/820, 26.820, 26,820, 26-820
  raw = raw.replace(/\s+/g, '');
  const normalized = raw.replace(',', '.').replace('/', '.').replace('-', '.');

  // Accept plain decimal or kg/grams split as XX.YYY (1-3 decimals)
  const m = normalized.match(/^(\d{1,3})(?:\.(\d{1,3}))?$/);
  if (!m) return null;

  const kg = m[1];
  const grams = (m[2] ?? '').padEnd(3, '0').slice(0, 3);
  const grossWeight = round3(Number(`${kg}.${grams}`));
  if (!Number.isFinite(grossWeight) || grossWeight < GROSS_MIN || grossWeight > GROSS_MAX) return null;

  return { rawGross: raw, grossWeight };
};

const extractGrossFromLooseText = (value: string): { rawGross: string; grossWeight: number } | null => {
  // Prefer explicit kg/grams patterns first.
  const explicit = value.match(/(\d{1,3})\s*[\/,.-]\s*(\d{1,3})/);
  if (explicit) {
    return parseGrossWeight(`${explicit[1]}.${explicit[2]}`);
  }
  const decimal = value.match(/(\d{1,3}\.\d{1,3})/);
  if (decimal) return parseGrossWeight(decimal[1]);
  return null;
};

const isLikelyDateToken = (value: string): boolean => {
  // 6/12/26, 06/12/2026 etc.
  return /^\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}$/.test(value.trim());
};

const isLikelyTotalLine = (line: string): boolean => {
  const lower = line.toLowerCase();
  if (lower.includes('total')) return true;
  // e.g. 601/960 at bottom totals row; avoid classifying as carton+gross by context
  return false;
};

export const parseChallanTextFallback = (rawText: string): ChallanExtractedRow[] => {
  const lines = String(rawText || '')
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const rows: ChallanExtractedRow[] = [];

  for (const line of lines) {
    if (isLikelyTotalLine(line)) continue;
    if (isLikelyDateToken(line)) continue;

    // Ignore lines that are mostly alphabetic (headers/party names)
    const letters = (line.match(/[A-Za-z]/g) || []).length;
    const digits = (line.match(/\d/g) || []).length;
    if (letters > 3 && digits < 4) continue;

    // Common formats:
    // 1) 1569 26/820
    // 1. 1569 26.820
    // 1569 26/820
    // 1569  26.820
    const cleaned = line
      .replace(/[()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    // Skip pure date-like content
    if (/^\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}$/.test(cleaned)) continue;

    // Extract sr (optional)
    let sr: number | undefined;
    let rest = cleaned;
    const srMatch = cleaned.match(/^(\d{1,3})\s*[\).:-]\s*(.+)$/);
    if (srMatch) {
      const maybeSr = Number(srMatch[1]);
      // Avoid confusing "1569 26/820" (no sr) with sr; sr is valid when followed by carton+gross
      const after = srMatch[2].trim();
      const afterHasGross = /(\d{1,3})\s*[\/,.-]\s*(\d{1,3})/.test(after) || /\d{1,3}\.\d{1,3}/.test(after);
      const afterHasCarton = /\d{2,6}/.test(after);
      if (afterHasGross && afterHasCarton) {
        sr = maybeSr;
        rest = after;
      }
    }

    // Find gross weight token
    const gross = extractGrossFromLooseText(rest);
    if (!gross) continue;

    // Remove gross token from rest to isolate carton number
    const restWithoutGross = rest
      .replace(/(\d{1,3})\s*[\/,.-]\s*(\d{1,3})/, ' ')
      .replace(/(\d{1,3}\.\d{1,3})/, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    // Carton number: last 2-6 digit token (common), else any alnum token
    const cartonMatch =
      restWithoutGross.match(/(\d{2,6})(?!.*\d{2,6})/) ||
      restWithoutGross.match(/([A-Za-z0-9-]{2,12})(?!.*[A-Za-z0-9-]{2,12})/);
    if (!cartonMatch) continue;

    const cartonNumber = normalizeCartonNumber(cartonMatch[1]);
    if (!cartonNumber) continue;

    // Guard against header/date lines like 6/12/26 accidentally parsed
    if (isLikelyDateToken(`${cartonNumber}/${gross.rawGross}`)) continue;

    rows.push({
      sr: sr ?? rows.length + 1,
      cartonNumber,
      rawGross: gross.rawGross,
      grossWeight: gross.grossWeight,
    });
  }

  return normalizeChallanExtractedRows(rows as unknown as Array<Record<string, unknown>>).rows;
};

export const normalizeChallanExtractedRows = (
  inputRows: Array<Record<string, unknown>>
): { rows: ChallanExtractedRow[]; warnings: string[] } => {
  const warnings: string[] = [];
  const byCarton = new Map<string, ChallanExtractedRow>();

  for (let i = 0; i < (inputRows || []).length; i++) {
    const row = inputRows[i] || {};
    const cartonNumber = normalizeCartonNumber(row.cartonNumber ?? row.carton ?? row.cartonNo ?? row.takaNo);
    if (!cartonNumber) {
      warnings.push(`Row ${i + 1}: missing carton number.`);
      continue;
    }

    const grossCandidate = row.grossWeight ?? row.gross ?? row.weight ?? row.rawGross;
    const gross =
      typeof grossCandidate === 'number'
        ? parseGrossWeight(grossCandidate.toFixed(3))
        : parseGrossWeight(grossCandidate);

    if (!gross) {
      warnings.push(`Carton ${cartonNumber}: invalid gross weight.`);
      continue;
    }

    const srRaw = row.sr ?? row.serial ?? row.sno ?? i + 1;
    const srNum = Number(srRaw);
    const sr = Number.isFinite(srNum) && srNum > 0 ? Math.floor(srNum) : i + 1;

    const confidence = normalizeConfidence((row as any).confidence);
    const uncertainReason = String((row as any).uncertainReason ?? (row as any).uncertainty ?? '').trim() || null;

    const normalized: ChallanExtractedRow = {
      sr,
      cartonNumber,
      rawGross: gross.rawGross,
      grossWeight: gross.grossWeight,
      ...(confidence ? { confidence } : {}),
      ...(uncertainReason ? { uncertainReason } : {}),
    };

    // Deduplicate by carton number (keep first occurrence)
    if (!byCarton.has(cartonNumber)) {
      byCarton.set(cartonNumber, normalized);
    } else {
      warnings.push(`Duplicate carton ${cartonNumber} ignored.`);
    }
  }

  const sorted = Array.from(byCarton.values()).sort((a, b) => {
    if (a.sr !== b.sr) return a.sr - b.sr;
    const aNum = Number(a.cartonNumber);
    const bNum = Number(b.cartonNumber);
    if (Number.isFinite(aNum) && Number.isFinite(bNum)) return aNum - bNum;
    return a.cartonNumber.localeCompare(b.cartonNumber);
  });

  // Re-sequence sr for cleanliness before sequence validation.
  let rows = sorted.map((r, idx) => ({ ...r, sr: idx + 1 }));

  // Drop obvious previous-page bleed rows that appear before/after the real challan block.
  // SAFETY: never drop a row that is contiguous (+1) with the main carton sequence.
  // Example: partial old rows 1556-1565 before primary 1569..1589 block.
  if (rows.length >= 6) {
    const nums = rows.map((r) => Number(r.cartonNumber));
    const allNumeric = nums.every((n) => Number.isFinite(n));
    if (allNumeric) {
      // Find longest contiguous +1 carton-number run (main challan block).
      let bestStart = 0;
      let bestLen = 1;
      let curStart = 0;
      let curLen = 1;
      for (let i = 1; i < nums.length; i++) {
        if (nums[i] === nums[i - 1] + 1) {
          curLen += 1;
        } else {
          if (curLen > bestLen) {
            bestLen = curLen;
            bestStart = curStart;
          }
          curStart = i;
          curLen = 1;
        }
      }
      if (curLen > bestLen) {
        bestLen = curLen;
        bestStart = curStart;
      }
      const bestEnd = bestStart + bestLen - 1;

      if (bestLen >= 4) {
        const mainStartNum = nums[bestStart];
        const mainEndNum = nums[bestEnd];
        const kept: ChallanExtractedRow[] = [];
        for (let i = 0; i < rows.length; i++) {
          const n = nums[i];
          const inMain = i >= bestStart && i <= bestEnd;
          if (inMain) {
            kept.push(rows[i]);
            continue;
          }
          // Keep rows contiguous with main block edges.
          const contiguousWithMain = n === mainStartNum - 1 || n === mainEndNum + 1;
          if (contiguousWithMain) {
            kept.push(rows[i]);
            continue;
          }
          // Only drop isolated edge fragments that have a real gap from main contiguous block.
          const isLeading = i < bestStart;
          const hasGapFromMain = isLeading ? (mainStartNum - n !== 1) : (n - mainEndNum !== 1);
          const separatedByGap = isLeading ? (mainStartNum - n > 1) : (n - mainEndNum > 1);
          const isEdgeFragment = (isLeading && i <= 1) || (!isLeading && i >= rows.length - 2);
          if (hasGapFromMain && separatedByGap && isEdgeFragment) {
            warnings.push(`Ignored possible previous-page fragment carton ${rows[i].cartonNumber} (sr ${rows[i].sr}).`);
            continue;
          }
          // Otherwise keep (do not risk deleting real challan rows).
          kept.push(rows[i]);
        }
        if (kept.length >= 3) {
          rows = kept.map((r, idx) => ({ ...r, sr: idx + 1 }));
        }
      }
    }
  }

  // Sequential carton-number validation (+1 progression by sr/order).
  const numericRows = rows.map((r) => ({ r, n: Number(r.cartonNumber) })).filter((x) => Number.isFinite(x.n));
  if (numericRows.length >= 3) {
    // detect dominant +1 step
    const steps: number[] = [];
    for (let i = 1; i < numericRows.length; i++) {
      steps.push(numericRows[i].n - numericRows[i - 1].n);
    }
    const stepCounts = new Map<number, number>();
    for (const s of steps) stepCounts.set(s, (stepCounts.get(s) || 0) + 1);
    let dominantStep = 1;
    let dominantCount = -1;
    for (const [step, count] of stepCounts.entries()) {
      if (count > dominantCount) { dominantStep = step; dominantCount = count; }
    }
    if (dominantStep === 1) {
      for (let i = 0; i < rows.length; i++) {
        const current = Number(rows[i].cartonNumber);
        const prev = i > 0 ? Number(rows[i - 1].cartonNumber) : NaN;
        const next = i < rows.length - 1 ? Number(rows[i + 1].cartonNumber) : NaN;
        const messages: string[] = [];

        if (Number.isFinite(current) && Number.isFinite(prev) && Number.isFinite(next)) {
          const expected = prev + 1;
          if (current !== expected && next === expected + 1) {
            rows[i].hasSequenceWarning = true;
            rows[i].expectedCartonNumber = String(expected);
            messages.push(`Sequence mismatch (expected ${expected})`);
          }
        } else if (Number.isFinite(current) && Number.isFinite(prev) && !Number.isFinite(next)) {
          const expected = prev + 1;
          if (current !== expected && Math.abs(current - expected) >= 2) {
            rows[i].hasSequenceWarning = true;
            rows[i].expectedCartonNumber = String(expected);
            messages.push(`Sequence mismatch (expected ${expected})`);
          }
        } else if (Number.isFinite(current) && !Number.isFinite(prev) && Number.isFinite(next)) {
          const expected = next - 1;
          if (current !== expected && Math.abs(current - expected) >= 2) {
            rows[i].hasSequenceWarning = true;
            rows[i].expectedCartonNumber = String(expected);
            messages.push(`Sequence mismatch (expected ${expected})`);
          }
        }

        // Weight sanity warnings (common carton range) - flag only, do not auto-change.
        if (rows[i].grossWeight < 10 || rows[i].grossWeight > 50) {
          rows[i].hasSequenceWarning = true;
          messages.push(`Unusual gross weight ${rows[i].grossWeight.toFixed(3)} kg`);
        }

        if (rows[i].confidence && rows[i].confidence !== 'high') {
          rows[i].hasSequenceWarning = true;
          messages.push(`Confidence ${rows[i].confidence}`);
        }

        if (messages.length > 0) {
          rows[i].warningMessage = [rows[i].warningMessage, ...messages].filter(Boolean).join('. ');
          warnings.push(`Sr ${rows[i].sr} carton ${rows[i].cartonNumber}: ${rows[i].warningMessage}`);
        }
      }
    }
  } else {
    // Still flag unusual weights/confidence even when cartons aren't numeric sequence.
    for (const r of rows) {
      const messages: string[] = [];
      if (r.grossWeight < 10 || r.grossWeight > 50) {
        r.hasSequenceWarning = true;
        messages.push(`Unusual gross weight ${r.grossWeight.toFixed(3)} kg`);
      }
      if (r.confidence && r.confidence !== 'high') {
        r.hasSequenceWarning = true;
        messages.push(`Confidence ${r.confidence}`);
      }
      if (messages.length) {
        r.warningMessage = [r.warningMessage, ...messages].filter(Boolean).join('. ');
        warnings.push(`Sr ${r.sr} carton ${r.cartonNumber}: ${r.warningMessage}`);
      }
    }
  }

  return { rows, warnings };
};

const extractJsonObject = (text: string): any => {
  const raw = String(text || '').trim();
  if (!raw) throw new Error('Empty AI response.');

  // Direct JSON
  try {
    return JSON.parse(raw);
  } catch {
    // continue
  }

  // fenced ```json ... ```
  const fenceMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    return JSON.parse(fenceMatch[1].trim());
  }

  // best-effort object slice
  const first = raw.indexOf('{');
  const last = raw.lastIndexOf('}');
  if (first >= 0 && last > first) {
    return JSON.parse(raw.slice(first, last + 1));
  }

  throw new Error('AI response was not valid JSON.');
};

const getGeminiApiKey = (): string =>
  (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || '')
    .trim()
    .replace(/^['"]|['"]$/g, '');

const getGeminiModel = (): string =>
  (process.env.GEMINI_MODEL || 'gemini-2.5-pro').trim().replace(/^['"]|['"]$/g, '') || 'gemini-2.5-pro';

const buildGeminiModelCandidates = (configuredModel: string): string[] => {
  const out: string[] = [];
  // Accuracy-first order (lite only as last fallback).
  for (const model of [configuredModel, 'gemini-2.5-pro', 'gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-3.5-flash-lite']) {
    const normalized = String(model || '').trim().replace(/^models\//, '');
    if (normalized && !out.includes(normalized)) out.push(normalized);
  }
  return out;
};

const extractGeminiText = (payload: any): string =>
  payload?.candidates?.[0]?.content?.parts
    ?.map((p: any) => (typeof p?.text === 'string' ? p.text : ''))
    .filter(Boolean)
    .join('\n') || '';

const fetchJsonWithTimeout = async (url: string, init: RequestInit, timeoutMs: number) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

const callGeminiGenerateContent = async (params: {
  apiKey: string;
  model: string;
  prompt: string;
  mimeType: string;
  imageBase64: string;
}): Promise<{ ok: true; text: string } | { ok: false; status: number; detail: string }> => {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(params.model)}:generateContent?key=${encodeURIComponent(params.apiKey)}`;
  let response: Response;
  try {
    response = await fetchJsonWithTimeout(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { text: params.prompt },
              {
                inline_data: {
                  mime_type: params.mimeType.toLowerCase() === 'image/jpg' ? 'image/jpeg' : params.mimeType.toLowerCase(),
                  data: params.imageBase64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json',
        },
      }),
    }, 45000);
  } catch (err: any) {
    const isAbort = err?.name === 'AbortError' || /aborted|timeout/i.test(String(err?.message || err));
    return { ok: false, status: isAbort ? 504 : 502, detail: isAbort ? `Model ${params.model} timed out after 45s.` : (err?.message || 'Network error calling Gemini API.') };
  }

  if (!response.ok) {
    let detail = '';
    try {
      const errJson: any = await response.json();
      detail = errJson?.error?.message || JSON.stringify(errJson);
    } catch {
      detail = await response.text().catch(() => '');
    }
    return { ok: false, status: response.status, detail };
  }

  const payload: any = await response.json();
  return { ok: true, text: extractGeminiText(payload) };
};

const discoverFlashGenerateContentModel = async (apiKey: string): Promise<string | null> => {
  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`;
    const response = await fetchJsonWithTimeout(endpoint, { method: 'GET' }, 15000);
    if (!response.ok) return null;
    const payload: any = await response.json();
    const models: any[] = Array.isArray(payload?.models) ? payload.models : [];
    const supported = models.filter((m) => {
      const methods: string[] = Array.isArray(m?.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
      return methods.includes('generateContent');
    });
    const pick = (predicate: (name: string) => boolean) =>
      supported.find((m) => predicate(String(m?.name || '').replace(/^models\//, '').toLowerCase()));

    // Prefer full-accuracy non-lite pro/flash models first; lite only as last resort.
    const preferred =
      pick((name) => name.includes('pro') && !name.includes('lite')) ||
      pick((name) => name.includes('flash') && !name.includes('lite')) ||
      pick((name) => name.includes('pro')) ||
      pick((name) => name.includes('flash')) ||
      supported[0];

    const name = String(preferred?.name || '').replace(/^models\//, '').trim();
    return name || null;
  } catch {
    return null;
  }
};

export const isGeminiConfigured = (): boolean => getGeminiApiKey().length > 0;

export const extractChallanFromImage = async (params: {
  imageBase64: string;
  mimeType?: string;
}): Promise<ChallanExtractionResult> => {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new AppError(
      400,
      'GEMINI_API_KEY is missing. Add GEMINI_API_KEY to backend/.env (then restart backend) to enable challan image extraction. You can still use the "Paste Text" fallback in the import modal.'
    );
  }

  let imageBase64 = String(params.imageBase64 || '').trim();
  if (!imageBase64) {
    throw new AppError(400, 'Challan image is required.');
  }

  // Strip data URL prefix if present
  const dataUrlMatch = imageBase64.match(/^data:([a-zA-Z0-9.+/-]+);base64,(.+)$/);
  let mimeType = (params.mimeType || '').trim() || 'image/jpeg';
  if (dataUrlMatch) {
    mimeType = dataUrlMatch[1];
    imageBase64 = dataUrlMatch[2];
  }

  // Basic payload size guard (~10MB image => ~13.3MB base64)
  if (imageBase64.length > 14 * 1024 * 1024) {
    throw new AppError(400, 'Image is too large. Please upload an image up to 10 MB.');
  }

  const allowedMime = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
  if (!allowedMime.has(mimeType.toLowerCase())) {
    throw new AppError(400, 'Unsupported image type. Please upload JPG, PNG, or WEBP image.');
  }

  const prompt = [
    'You are extracting carton production challan entries from a handwritten ruled notebook image. Accuracy is critical (billing/weights).',
    'Auto-detect orientation (90/180/270) before reading.',
    'IMPORTANT SCOPE RULE: Focus ONLY on the primary challan block that starts at serial 1) below the date/party header (example header: 6/12/26 and party name like "guru tex.").',
    'STRICTLY IGNORE any partial/cut-off rows from an older challan visible at the top edge, side edge, or above the header. Do not output those rows.',
    'The page may contain 2 or 3 vertical columns side-by-side. Read ALL columns in order (left-to-right, top-to-bottom within each column).',
    'Read column-by-column carefully: Column 1 (1) to 8)), Column 2 (9) to 16)), Column 3 (17) onward). Keep each (sr, cartonNumber, rawGross) strictly on the SAME horizontal ruled line.',
    'Never mix a carton number from one line with a gross weight from another line/column.',
    'Each entry usually has: serial number, carton number, gross weight.',
    'Gross weight may be handwritten as XX/YYY (e.g. 26/820, 30/030, 32/820). Convert slash to decimal XX.YYY (26.820, 30.030, 32.820). Also accept 26.820 format.',
    'Verify every digit character-by-character before returning. Distinguish 2 vs 1, 8 vs 6, 3 vs 8, 5 vs 6, 7 vs 1, 9 vs 4. Read all 3 digits after "/" carefully.',
    'Carton numbers on one challan usually increment by +1 with Sr (example 1569,1570,...,1583,1584,...,1589). Before returning JSON, self-check the sequence and re-inspect any row that breaks +1 progression or looks out of order.',
    'Ignore dates (6/12/26), headers/party names, and bottom totals (e.g. 601/960) or signatures.',
    'Do NOT invent rows. If a digit is smudged/crossed/unclear, return your best reading and mark confidence low/medium with uncertainReason.',
    'Return STRICT JSON only with this exact shape:',
    '{"rows":[{"sr":1,"cartonNumber":"1569","rawGross":"26/820","grossWeight":26.82,"confidence":"high","uncertainReason":""}],"detectedDate":"06-12-2026","notes":""}',
    'Rules:',
    '- rows must contain every readable carton entry from the primary challan block only.',
    '- cartonNumber must be the carton number (digits/string as seen).',
    '- grossWeight must be a number in kilograms (decimal).',
    '- rawGross must preserve the original written gross text when possible (e.g. 26/820).',
    '- confidence must be one of: high, medium, low.',
    '- uncertainReason must be a short string (or empty string) explaining uncertainty.',
    '- sort rows by sr ascending; if sr missing use visual order.',
  ].join('\n');

  const configuredModel = getGeminiModel();
  const modelCandidates = buildGeminiModelCandidates(configuredModel);
  let text = '';
  let lastError: { status: number; detail: string; model: string } | null = null;
  let usedModel: string | null = null;

  for (const model of modelCandidates) {
    const result = await callGeminiGenerateContent({ apiKey, model, prompt, mimeType, imageBase64 });
    if (result.ok) {
      text = result.text;
      usedModel = model;
      break;
    }
    lastError = { status: result.status, detail: result.detail, model };
    // 404 = model unavailable for key/project; 504 = model-specific timeout. Try next candidate.
    if (result.status !== 404 && result.status !== 504) {
      throw new AppError(
        502,
        `Challan image extraction failed (${result.status}) using model "${model}". ${result.detail || 'Please try a clearer image or use Paste Text fallback.'}`
      );
    }
  }

  if (!usedModel && lastError?.status === 404) {
    const discoveredModel = await discoverFlashGenerateContentModel(apiKey);
    if (discoveredModel && !modelCandidates.includes(discoveredModel)) {
      const result = await callGeminiGenerateContent({ apiKey, model: discoveredModel, prompt, mimeType, imageBase64 });
      if (result.ok) {
        text = result.text;
        usedModel = discoveredModel;
      } else {
        lastError = { status: result.status, detail: result.detail, model: discoveredModel };
      }
    }
  }

  if (!usedModel) {
    if (lastError?.status === 404) {
      throw new AppError(
        502,
        `Challan image extraction failed (404). No compatible Gemini model was available (tried: ${modelCandidates.join(', ')}). Set GEMINI_MODEL in backend/.env to a model available to your key, then restart backend. ${lastError.detail || ''}`.trim()
      );
    }
    if (lastError?.status === 504) {
      throw new AppError(
        504,
        `Challan image extraction timed out. Tried: ${modelCandidates.join(', ')}. ${lastError.detail || ''} Try a clearer/upright cropped image, or set GEMINI_MODEL to a faster available model in backend/.env and restart backend.`.trim()
      );
    }
    throw new AppError(
      502,
      `Challan image extraction failed (${lastError?.status || 'unknown'}). ${lastError?.detail || 'Please try a clearer image or use Paste Text fallback.'}`
    );
  }

  let parsed: any;
  try {
    parsed = extractJsonObject(text);
  } catch (err: any) {
    throw new AppError(502, `AI returned unreadable extraction result. Please retry or use Paste Text fallback. ${err?.message || ''}`.trim());
  }

  const rawRows = Array.isArray(parsed?.rows) ? parsed.rows : [];
  const { rows, warnings } = normalizeChallanExtractedRows(rawRows as unknown as Array<Record<string, unknown>>);

  if (rows.length === 0) {
    throw new AppError(
      422,
      'No carton rows could be detected from the image. Please upload a clearer image or use Paste Text fallback.'
    );
  }

  const notesParts = [parsed?.notes, warnings.length ? `Warnings: ${warnings.join(' ')}` : null]
    .map((v) => (typeof v === 'string' ? v.trim() : ''))
    .filter(Boolean);

  const usedModelNote = usedModel ? `Model: ${usedModel}` : null;
  return {
    rows,
    detectedDate: typeof parsed?.detectedDate === 'string' ? parsed.detectedDate : null,
    notes: [usedModelNote, ...notesParts].filter(Boolean).join(' | ') || null,
    source: 'gemini',
  };
};

export const extractChallanFromText = (rawText: string): ChallanExtractionResult => {
  const text = String(rawText || '').trim();
  if (!text) {
    throw new AppError(400, 'Please paste challan text to parse.');
  }

  const rows = parseChallanTextFallback(text);
  if (rows.length === 0) {
    throw new AppError(
      422,
      'No carton rows were detected in the pasted text. Use lines like "1) 1569 26/820" or "1569 26.820".'
    );
  }

  return {
    rows,
    detectedDate: null,
    notes: 'Parsed using deterministic text fallback (no AI).',
    source: 'text-fallback',
  };
};
