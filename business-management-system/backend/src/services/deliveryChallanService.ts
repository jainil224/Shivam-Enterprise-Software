import { Prisma } from '@prisma/client';
import { DeliveryChallanRepository } from '../repositories/deliveryChallanRepository.js';
import { ProductionReceiveRepository } from '../repositories/productionReceiveRepository.js';
import { PartyRepository, YarnQualityRepository, YarnGradeRepository } from '../repositories/masterRepositories.js';

const repo = new DeliveryChallanRepository();
const prRepo = new ProductionReceiveRepository();
const partyRepo = new PartyRepository();
const qualityRepo = new YarnQualityRepository();
const gradeRepo = new YarnGradeRepository();

export interface SaveDeliveryChallanPayload {
  deliveryChallanBookId: string;
  challanNumber: string;
  challanDate: string | Date;
  partyId?: string | null;
  deliveryAddress?: string | null;
  partyGstin?: string | null;
  yarnQualityId?: string | null;
  qualityText?: string | null;
  yarnGradeId?: string | null;
  gradeText?: string | null;
  lotNumber?: string | null;
  brokerId?: string | null;
  brokerName?: string | null;
  rate?: number | string | null;
  lrNumber?: string | null;
  vehicleNumber?: string | null;
  remark?: string | null;
  orderNumber?: string | null;
  sourceProductionReceiveId: string;
  selectedItemIds: string[]; // source ProductionReceiveItem ids
}

function asDate(value: string | Date, field: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    const err: any = new Error(`${field} is invalid.`);
    err.statusCode = 400;
    throw err;
  }
  return d;
}

function toDec3(v: any) { return new Prisma.Decimal(v ?? 0).toDecimalPlaces(3); }
function toMoney(v: any) {
  if (v === null || v === undefined || v === '') return null;
  const n = new Prisma.Decimal(v).toDecimalPlaces(2);
  return n;
}

export class DeliveryChallanService {
  async listBooks(companyId: string, financialYearId: string) {
    return repo.listBooks(companyId, financialYearId);
  }

  async createBook(companyId: string, financialYearId: string, payload: { prefix: string; bookName: string; openingBalance?: number | string }) {
    if (!payload.prefix?.trim()) { const e: any = new Error('Prefix is required.'); e.statusCode = 400; throw e; }
    if (!payload.bookName?.trim()) { const e: any = new Error('Book name is required.'); e.statusCode = 400; throw e; }
    return repo.createBook({
      companyId,
      financialYearId,
      prefix: payload.prefix.trim(),
      bookName: payload.bookName.trim(),
      openingBalance: toDec3(payload.openingBalance ?? 0),
    });
  }

  async updateBook(companyId: string, financialYearId: string, id: string, payload: { prefix?: string; bookName?: string; openingBalance?: number | string; isActive?: boolean }) {
    const data: any = {};
    if (payload.prefix !== undefined) data.prefix = payload.prefix.trim();
    if (payload.bookName !== undefined) data.bookName = payload.bookName.trim();
    if (payload.openingBalance !== undefined) data.openingBalance = toDec3(payload.openingBalance);
    if (payload.isActive !== undefined) data.isActive = !!payload.isActive;
    return repo.updateBook(id, companyId, financialYearId, data);
  }

  async validateContext(companyId: string, financialYearId: string, deliveryChallanBookId: string) {
    const book = await repo.getBookById(deliveryChallanBookId, companyId, financialYearId);
    if (!book) { const e: any = new Error('Delivery challan book not found for this company/financial year.'); e.statusCode = 404; throw e; }
    if (book.financialYear.isLocked) { const e: any = new Error(`Financial year '${book.financialYear.yearName}' is locked.`); e.statusCode = 403; throw e; }
    if (!book.isActive) { const e: any = new Error(`Delivery challan book '${book.bookName}' is inactive.`); e.statusCode = 400; throw e; }
    return book;
  }

  async getNextNumber(companyId: string, financialYearId: string, deliveryChallanBookId: string) {
    await this.validateContext(companyId, financialYearId, deliveryChallanBookId);
    const nextChallanNumber = await repo.getNextNumber(companyId, financialYearId, deliveryChallanBookId);
    return { nextChallanNumber };
  }

  async getSourceProductionReceive(companyId: string, financialYearId: string, productionBookId: string, challanNumber: string) {
    if (!productionBookId) { const e: any = new Error('Production Book is required.'); e.statusCode = 400; throw e; }
    if (!challanNumber?.trim()) { const e: any = new Error('Production challan number is required.'); e.statusCode = 400; throw e; }
    // validates context + ownership
    await (prRepo as any).validateContext(companyId, financialYearId, productionBookId);
    const record = await (prRepo as any).findExactByChallanNumber(companyId, financialYearId, productionBookId, challanNumber.trim());
    if (!record) { const e: any = new Error(`Production challan '${challanNumber}' not found in selected book.`); e.statusCode = 404; throw e; }
    if ((record as any).status === 'CANCELLED') { const e: any = new Error('Source production challan is cancelled.'); e.statusCode = 400; throw e; }

    const itemIds = ((record as any).items || []).map((i: any) => i.id);
    const dispatched = await repo.getDispatchedItemIds(itemIds);
    const items = ((record as any).items || []).map((item: any) => ({ ...item, alreadyDispatched: dispatched.has(item.id) }));
    return { ...(record as any), items };
  }

  private async buildItemsFromSource(companyId: string, financialYearId: string, sourceProductionReceiveId: string, selectedItemIds: string[], excludeChallanId?: string) {
    const source = await prRepo.findById(companyId, sourceProductionReceiveId);
    if (!source) { const e: any = new Error('Source production challan not found.'); e.statusCode = 404; throw e; }
    if (source.status === 'CANCELLED') { const e: any = new Error('Source production challan is cancelled.'); e.statusCode = 400; throw e; }

    const selectedSet = new Set(selectedItemIds);
    const selected = source.items.filter((i: any) => selectedSet.has(i.id));
    if (selected.length === 0) { const e: any = new Error('Select at least one carton row for delivery challan.'); e.statusCode = 400; throw e; }
    if (selected.length !== selectedSet.size) {
      const found = new Set(selected.map((i: any) => i.id));
      const missing = selectedItemIds.filter((id) => !found.has(id));
      const e: any = new Error(`Some selected rows do not belong to source challan: ${missing.length} invalid row(s).`);
      e.statusCode = 400; throw e;
    }

    // prevent double dispatch (also enforced in repo transaction, but fail early with clear message)
    const dispatched = await repo.getDispatchedItemIds(selectedItemIds, excludeChallanId);
    if (dispatched.size > 0) {
      const bad = selected.filter((i: any) => dispatched.has(i.id));
      const detail = bad.map((i: any) => `Carton ${i.cartonNumber}`).join(', ');
      const e: any = new Error(`Selected carton(s) already dispatched in another delivery challan: ${detail}`);
      e.statusCode = 409; throw e;
    }

    const items = selected.map((item: any, idx: number) => ({
      sourceProductionReceiveId: source.id,
      sourceProductionReceiveItemId: item.id,
      rowNumber: idx + 1,
      cartonNumber: String(item.cartonNumber),
      cartonWeight: toDec3(item.cartonWeight),
      cops: Number(item.cops || 0),
      grossWeight: toDec3(item.grossWeight),
      copsWeight: toDec3(item.copsWeight),
      tareWeight: toDec3(item.tareWeight),
      netWeight: toDec3(item.netWeight),
      averageWeight: toDec3(item.averageWeight),
      twist: item.twist ?? null,
      lotNumber: item.lotNumber ?? null,
      grade: item.grade ?? null,
    }));

    const totals = items.reduce((acc, it) => {
      acc.totalCartons += 1;
      acc.totalCops += it.cops;
      acc.totalGrossWeight = acc.totalGrossWeight.add(it.grossWeight);
      acc.totalNetWeight = acc.totalNetWeight.add(it.netWeight);
      return acc;
    }, { totalCartons: 0, totalCops: 0, totalGrossWeight: new Prisma.Decimal(0), totalNetWeight: new Prisma.Decimal(0) });

    return { source, items, totals };
  }

  private async validateRefs(companyId: string, payload: SaveDeliveryChallanPayload) {
    if (payload.partyId) {
      const party = await partyRepo.findById(companyId, payload.partyId);
      if (!party) { const e: any = new Error('Selected party not found.'); e.statusCode = 400; throw e; }
    }
    if (payload.yarnQualityId) {
      const q = await qualityRepo.findById(companyId, payload.yarnQualityId);
      if (!q) { const e: any = new Error('Selected yarn quality not found.'); e.statusCode = 400; throw e; }
    }
    if (payload.yarnGradeId) {
      const g = await gradeRepo.findById(companyId, payload.yarnGradeId);
      if (!g) { const e: any = new Error('Selected yarn grade not found.'); e.statusCode = 400; throw e; }
    }
    if (payload.brokerId) {
      // optional existence check: broker master may be managed separately; skip hard fail if not found by lightweight query
      // (keeps integration tolerant while still company-scoped in UI)
    }
  }

  async create(companyId: string, financialYearId: string, payload: SaveDeliveryChallanPayload) {
    const book = await this.validateContext(companyId, financialYearId, payload.deliveryChallanBookId);
    if (!payload.sourceProductionReceiveId) { const e: any = new Error('Source production challan is required.'); e.statusCode = 400; throw e; }
    if (!Array.isArray(payload.selectedItemIds) || payload.selectedItemIds.length === 0) { const e: any = new Error('Select at least one carton row.'); e.statusCode = 400; throw e; }
    await this.validateRefs(companyId, payload);

    const challanDate = asDate(payload.challanDate, 'Challan date');
    const fyStart = new Date(book.financialYear.startDate); fyStart.setHours(0,0,0,0);
    const fyEnd = new Date(book.financialYear.endDate); fyEnd.setHours(23,59,59,999);
    const cDate = new Date(challanDate); cDate.setHours(0,0,0,0);
    if (cDate < fyStart || cDate > fyEnd) {
      const e: any = new Error(`Challan date must fall within active financial year '${book.financialYear.yearName}'.`);
      e.statusCode = 400; throw e;
    }

    const challanNumber = String(payload.challanNumber || '').trim();
    if (!challanNumber) { const e: any = new Error('Challan number is required.'); e.statusCode = 400; throw e; }

    const { source, items, totals } = await this.buildItemsFromSource(companyId, financialYearId, payload.sourceProductionReceiveId, payload.selectedItemIds);

    return repo.create({
      companyId,
      financialYearId,
      deliveryChallanBookId: payload.deliveryChallanBookId,
      challanNumber,
      challanDate: cDate,
      partyId: payload.partyId || source.partyId || null,
      deliveryAddress: payload.deliveryAddress ?? (source.party as any)?.address ?? null,
      partyGstin: payload.partyGstin ?? (source.party as any)?.gstin ?? null,
      yarnQualityId: payload.yarnQualityId ?? source.yarnQualityId ?? null,
      qualityText: payload.qualityText ?? (source.yarnQuality as any)?.qualityName ?? null,
      yarnGradeId: payload.yarnGradeId ?? source.yarnGradeId ?? null,
      gradeText: payload.gradeText ?? (source.yarnGrade as any)?.gradeName ?? null,
      lotNumber: payload.lotNumber ?? source.lotNumber ?? null,
      brokerId: payload.brokerId || null,
      brokerName: payload.brokerName || null,
      rate: toMoney(payload.rate),
      lrNumber: payload.lrNumber || null,
      vehicleNumber: payload.vehicleNumber || null,
      remark: payload.remark || null,
      orderNumber: payload.orderNumber || null,
      sourceProductionReceiveId: source.id,
      totalCartons: totals.totalCartons,
      totalCops: totals.totalCops,
      totalGrossWeight: totals.totalGrossWeight.toDecimalPlaces(3),
      totalNetWeight: totals.totalNetWeight.toDecimalPlaces(3),
      items,
    });
  }

  async getById(companyId: string, financialYearId: string, id: string) {
    const record = await repo.findById(id, companyId, financialYearId);
    if (!record) { const e: any = new Error('Delivery challan not found.'); e.statusCode = 404; throw e; }
    return record;
  }

  async list(companyId: string, financialYearId: string, options: any) {
    const parsed: any = { ...options };
    if (parsed.fromDate) parsed.fromDate = new Date(parsed.fromDate);
    if (parsed.toDate) { const d = new Date(parsed.toDate); d.setHours(23,59,59,999); parsed.toDate = d; }
    if (parsed.page) parsed.page = parseInt(parsed.page, 10);
    if (parsed.limit) parsed.limit = Math.min(parseInt(parsed.limit, 10) || 50, 200);
    return repo.list(companyId, financialYearId, parsed);
  }

  async update(companyId: string, financialYearId: string, id: string, payload: SaveDeliveryChallanPayload) {
    const existing = await repo.findById(id, companyId, financialYearId);
    if (!existing) { const e: any = new Error('Delivery challan not found.'); e.statusCode = 404; throw e; }
    if (existing.status === 'CANCELLED') { const e: any = new Error('Cannot edit a cancelled delivery challan.'); e.statusCode = 400; throw e; }

    await this.validateContext(companyId, financialYearId, existing.deliveryChallanBookId);
    await this.validateRefs(companyId, payload);

    if (!payload.sourceProductionReceiveId) { const e: any = new Error('Source production challan is required.'); e.statusCode = 400; throw e; }
    if (payload.sourceProductionReceiveId !== existing.sourceProductionReceiveId) {
      const e: any = new Error('Source production challan cannot be changed for an existing delivery challan.'); e.statusCode = 400; throw e;
    }
    if (!Array.isArray(payload.selectedItemIds) || payload.selectedItemIds.length === 0) { const e: any = new Error('Select at least one carton row.'); e.statusCode = 400; throw e; }

    const challanDate = asDate(payload.challanDate, 'Challan date');
    const book = await this.validateContext(companyId, financialYearId, existing.deliveryChallanBookId);
    const fyStart = new Date(book.financialYear.startDate); fyStart.setHours(0,0,0,0);
    const fyEnd = new Date(book.financialYear.endDate); fyEnd.setHours(23,59,59,999);
    const cDate = new Date(challanDate); cDate.setHours(0,0,0,0);
    if (cDate < fyStart || cDate > fyEnd) {
      const e: any = new Error(`Challan date must fall within active financial year '${book.financialYear.yearName}'.`);
      e.statusCode = 400; throw e;
    }

    const challanNumber = String(payload.challanNumber || '').trim();
    if (!challanNumber) { const e: any = new Error('Challan number is required.'); e.statusCode = 400; throw e; }

    const { source, items, totals } = await this.buildItemsFromSource(companyId, financialYearId, payload.sourceProductionReceiveId, payload.selectedItemIds, id);

    return repo.update(id, companyId, financialYearId, {
      challanNumber,
      challanDate: cDate,
      partyId: payload.partyId || source.partyId || null,
      deliveryAddress: payload.deliveryAddress ?? (source.party as any)?.address ?? null,
      partyGstin: payload.partyGstin ?? (source.party as any)?.gstin ?? null,
      yarnQualityId: payload.yarnQualityId ?? source.yarnQualityId ?? null,
      qualityText: payload.qualityText ?? (source.yarnQuality as any)?.qualityName ?? null,
      yarnGradeId: payload.yarnGradeId ?? source.yarnGradeId ?? null,
      gradeText: payload.gradeText ?? (source.yarnGrade as any)?.gradeName ?? null,
      lotNumber: payload.lotNumber ?? source.lotNumber ?? null,
      brokerId: payload.brokerId || null,
      brokerName: payload.brokerName || null,
      rate: toMoney(payload.rate),
      lrNumber: payload.lrNumber || null,
      vehicleNumber: payload.vehicleNumber || null,
      remark: payload.remark || null,
      orderNumber: payload.orderNumber || null,
      sourceProductionReceiveId: source.id,
      totalCartons: totals.totalCartons,
      totalCops: totals.totalCops,
      totalGrossWeight: totals.totalGrossWeight.toDecimalPlaces(3),
      totalNetWeight: totals.totalNetWeight.toDecimalPlaces(3),
      items,
    });
  }

  async cancel(companyId: string, financialYearId: string, id: string, reason: string) {
    if (!reason || !reason.trim()) { const e: any = new Error('Cancellation reason is required.'); e.statusCode = 400; throw e; }
    return repo.cancel(id, companyId, financialYearId, reason);
  }

  async getNavigation(companyId: string, financialYearId: string, bookId: string, id: string) {
    if (!bookId) { const e: any = new Error('Delivery challan book id is required.'); e.statusCode = 400; throw e; }
    return repo.getNavigation(companyId, financialYearId, bookId, id);
  }
}
