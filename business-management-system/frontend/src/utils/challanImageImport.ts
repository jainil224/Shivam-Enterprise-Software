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
  source?: 'gemini' | 'text-fallback';
}

const GROSS_MIN = 0.5;
const GROSS_MAX = 200;
const round3 = (value: number): number => Math.round(value * 1000) / 1000;

const normalizeCartonNumber = (value: unknown): string => String(value ?? '').trim().replace(/[^0-9A-Za-z-]/g, '');

const parseGrossWeight = (value: unknown): { rawGross: string; grossWeight: number } | null => {
  if (value === null || value === undefined) return null;
  let raw = String(value).trim();
  if (!raw) return null;
  raw = raw.replace(/\s+/g, '');
  const normalized = raw.replace(',', '.').replace('/', '.').replace('-', '.');
  const m = normalized.match(/^(\d{1,3})(?:\.(\d{1,3}))?$/);
  if (!m) return null;
  const kg = m[1];
  const grams = (m[2] ?? '').padEnd(3, '0').slice(0, 3);
  const grossWeight = round3(Number(`${kg}.${grams}`));
  if (!Number.isFinite(grossWeight) || grossWeight < GROSS_MIN || grossWeight > GROSS_MAX) return null;
  return { rawGross: raw, grossWeight };
};

const extractGrossFromLooseText = (value: string): { rawGross: string; grossWeight: number } | null => {
  const explicit = value.match(/(\d{1,3})\s*[\/,.-]\s*(\d{1,3})/);
  if (explicit) return parseGrossWeight(`${explicit[1]}.${explicit[2]}`);
  const decimal = value.match(/(\d{1,3}\.\d{1,3})/);
  if (decimal) return parseGrossWeight(decimal[1]);
  return null;
};

const isLikelyDateToken = (value: string): boolean => /^\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}$/.test(value.trim());
const isLikelyTotalLine = (line: string): boolean => line.toLowerCase().includes('total');

const normalizeConfidence = (value: unknown): 'high' | 'medium' | 'low' | undefined => {
  const v = String(value ?? '').trim().toLowerCase();
  if (v === 'high' || v === 'medium' || v === 'low') return v;
  return undefined;
};

export const normalizeChallanExtractedRows = (
  inputRows: Array<Record<string, unknown>>
): { rows: ChallanExtractedRow[]; warnings: string[] } => {
  const warnings: string[] = [];
  const byCarton = new Map<string, ChallanExtractedRow>();

  (inputRows || []).forEach((row, i) => {
    const cartonNumber = normalizeCartonNumber((row as any).cartonNumber ?? (row as any).carton ?? (row as any).cartonNo ?? (row as any).takaNo);
    if (!cartonNumber) {
      warnings.push(`Row ${i + 1}: missing carton number.`);
      return;
    }
    const grossCandidate = (row as any).grossWeight ?? (row as any).gross ?? (row as any).weight ?? (row as any).rawGross;
    const gross = typeof grossCandidate === 'number' ? parseGrossWeight(grossCandidate.toFixed(3)) : parseGrossWeight(grossCandidate);
    if (!gross) {
      warnings.push(`Carton ${cartonNumber}: invalid gross weight.`);
      return;
    }
    const srNum = Number((row as any).sr ?? (row as any).serial ?? (row as any).sno ?? i + 1);
    const sr = Number.isFinite(srNum) && srNum > 0 ? Math.floor(srNum) : i + 1;
    const confidence = normalizeConfidence((row as any).confidence);
    const uncertainReason = String((row as any).uncertainReason ?? (row as any).uncertainty ?? '').trim() || null;
    if (!byCarton.has(cartonNumber)) byCarton.set(cartonNumber, { sr, cartonNumber, rawGross: gross.rawGross, grossWeight: gross.grossWeight, ...(confidence ? { confidence } : {}), ...(uncertainReason ? { uncertainReason } : {}) });
    else warnings.push(`Duplicate carton ${cartonNumber} ignored.`);
  });

  let rows = Array.from(byCarton.values())
    .sort((a, b) => {
      if (a.sr !== b.sr) return a.sr - b.sr;
      const an = Number(a.cartonNumber); const bn = Number(b.cartonNumber);
      if (Number.isFinite(an) && Number.isFinite(bn)) return an - bn;
      return a.cartonNumber.localeCompare(b.cartonNumber);
    })
    .map((r, idx) => ({ ...r, sr: idx + 1 }));

  // Frontend-side safety net: flag obvious sequence breaks / unusual weights / low confidence.
  for (let i = 0; i < rows.length; i++) {
    const cur = Number(rows[i].cartonNumber);
    const prev = i > 0 ? Number(rows[i - 1].cartonNumber) : NaN;
    const next = i < rows.length - 1 ? Number(rows[i + 1].cartonNumber) : NaN;
    const msgs: string[] = [];
    if (Number.isFinite(cur) && Number.isFinite(prev) && Number.isFinite(next)) {
      const expected = prev + 1;
      if (cur !== expected && next === expected + 1) {
        rows[i].hasSequenceWarning = true;
        rows[i].expectedCartonNumber = String(expected);
        msgs.push(`Sequence mismatch (expected ${expected})`);
      }
    }
    if (rows[i].grossWeight < 10 || rows[i].grossWeight > 50) { rows[i].hasSequenceWarning = true; msgs.push(`Unusual gross ${rows[i].grossWeight.toFixed(3)} kg`); }
    if (rows[i].confidence && rows[i].confidence !== 'high') { rows[i].hasSequenceWarning = true; msgs.push(`Confidence ${rows[i].confidence}`); }
    if (rows[i].uncertainReason) { rows[i].hasSequenceWarning = true; msgs.push(String(rows[i].uncertainReason)); }
    if (msgs.length) {
      const parts: string[] = [];
      const existing = rows[i].warningMessage;
      if (typeof existing === 'string' && existing.trim()) parts.push(existing.trim());
      for (const m of msgs) { if (typeof m === 'string' && m.trim()) parts.push(m.trim()); }
      const msg = parts.join('. ');
      rows[i].warningMessage = msg;
      warnings.push(`Sr ${rows[i].sr} carton ${rows[i].cartonNumber}: ${msg}`);
    }
  }

  return { rows, warnings };
};

export const parseChallanTextFallback = (rawText: string): ChallanExtractedRow[] => {
  const lines = String(rawText || '').replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
  const rows: ChallanExtractedRow[] = [];

  for (const line of lines) {
    if (isLikelyTotalLine(line) || isLikelyDateToken(line)) continue;
    const letters = (line.match(/[A-Za-z]/g) || []).length;
    const digits = (line.match(/\d/g) || []).length;
    if (letters > 3 && digits < 4) continue;

    const cleaned = line.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
    if (isLikelyDateToken(cleaned)) continue;

    let sr: number | undefined;
    let rest = cleaned;
    const srMatch = cleaned.match(/^(\d{1,3})\s*[\).:-]\s*(.+)$/);
    if (srMatch) {
      const after = srMatch[2].trim();
      const afterHasGross = /(\d{1,3})\s*[\/,.-]\s*(\d{1,3})/.test(after) || /\d{1,3}\.\d{1,3}/.test(after);
      const afterHasCarton = /\d{2,6}/.test(after);
      if (afterHasGross && afterHasCarton) { sr = Number(srMatch[1]); rest = after; }
    }

    const gross = extractGrossFromLooseText(rest);
    if (!gross) continue;
    const restWithoutGross = rest
      .replace(/(\d{1,3})\s*[\/,.-]\s*(\d{1,3})/, ' ')
      .replace(/(\d{1,3}\.\d{1,3})/, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const cartonMatch = restWithoutGross.match(/(\d{2,6})(?!.*\d{2,6})/) || restWithoutGross.match(/([A-Za-z0-9-]{2,12})(?!.*[A-Za-z0-9-]{2,12})/);
    if (!cartonMatch) continue;
    const cartonNumber = normalizeCartonNumber(cartonMatch[1]);
    if (!cartonNumber) continue;
    rows.push({ sr: sr ?? rows.length + 1, cartonNumber, rawGross: gross.rawGross, grossWeight: gross.grossWeight });
  }

  return normalizeChallanExtractedRows(rows as unknown as Array<Record<string, unknown>>).rows;
};
