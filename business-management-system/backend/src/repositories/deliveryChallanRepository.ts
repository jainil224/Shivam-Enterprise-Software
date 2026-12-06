import { Prisma, PrismaClient } from '@prisma/client';
import { CalculatedCartonWeight } from '../utils/weightCalculations.js';

const prisma = new PrismaClient();

export interface DeliveryChallanItemSnapshot {
  sourceProductionReceiveId: string;
  sourceProductionReceiveItemId: string;
  rowNumber: number;
  cartonNumber: string;
  cartonWeight: Prisma.Decimal;
  cops: number;
  grossWeight: Prisma.Decimal;
  copsWeight: Prisma.Decimal;
  tareWeight: Prisma.Decimal;
  netWeight: Prisma.Decimal;
  averageWeight: Prisma.Decimal;
  twist?: string | null;
  lotNumber?: string | null;
  grade?: string | null;
}

export interface CreateDeliveryChallanInput {
  companyId: string;
  financialYearId: string;
  deliveryChallanBookId: string;
  challanNumber: string;
  challanDate: Date;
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
  rate?: Prisma.Decimal | null;
  lrNumber?: string | null;
  vehicleNumber?: string | null;
  remark?: string | null;
  orderNumber?: string | null;
  sourceProductionReceiveId: string;
  totalCartons: number;
  totalCops: number;
  totalGrossWeight: Prisma.Decimal;
  totalNetWeight: Prisma.Decimal;
  items: DeliveryChallanItemSnapshot[];
}

export type UpdateDeliveryChallanInput = Omit<CreateDeliveryChallanInput, 'companyId' | 'financialYearId' | 'deliveryChallanBookId' | 'sourceProductionReceiveId'> & {
  sourceProductionReceiveId?: string;
};

const includeFull = {
  deliveryChallanBook: true,
  party: true,
  yarnQuality: true,
  yarnGrade: true,
  broker: true,
  sourceProductionReceive: {
    include: {
      productionBook: true,
      party: true,
      yarnQuality: true,
      yarnGrade: true,
    },
  },
  items: { orderBy: { rowNumber: 'asc' as const } },
  financialYear: true,
  company: true,
} satisfies Prisma.DeliveryChallanInclude;

export class DeliveryChallanRepository {
  async getBookById(id: string, companyId: string, financialYearId: string) {
    return prisma.deliveryChallanBook.findFirst({
      where: { id, companyId, financialYearId },
      include: { financialYear: true, company: true },
    });
  }

  async listBooks(companyId: string, financialYearId: string) {
    const books = await prisma.deliveryChallanBook.findMany({
      where: { companyId, financialYearId },
      orderBy: [{ isActive: 'desc' }, { bookName: 'asc' }],
      include: { _count: { select: { deliveryChallans: true } } },
    });
    if (books.length === 0) return [];

    // Count active (non-cancelled) delivery challans and selected carton totals per book.
    const activeChallans = await prisma.deliveryChallan.findMany({
      where: {
        companyId,
        financialYearId,
        deliveryChallanBookId: { in: books.map((b) => b.id) },
        status: { not: 'CANCELLED' },
      },
      select: {
        id: true,
        deliveryChallanBookId: true,
        totalCartons: true,
        totalNetWeight: true,
      },
    });
    const byBook = new Map<string, { challanCount: number; cartonCount: number; netWeight: number }>();
    for (const c of activeChallans) {
      const agg = byBook.get(c.deliveryChallanBookId) || { challanCount: 0, cartonCount: 0, netWeight: 0 };
      agg.challanCount += 1;
      agg.cartonCount += Number(c.totalCartons || 0);
      agg.netWeight += Number(c.totalNetWeight || 0);
      byBook.set(c.deliveryChallanBookId, agg);
    }

    return books.map((book: any) => {
      const t = byBook.get(book.id);
      const challanCount = Number(t?.challanCount || 0);
      const cartonCount = Number(t?.cartonCount || 0);
      const netWeight = Number(t?.netWeight || 0);
      const opening = Number(book.openingBalance || 0);
      // Live balance: opening + active (non-cancelled) carton count
      const balance = opening + cartonCount;
      return {
        ...book,
        challanCount,
        cartonCount,
        totalNetWeight: netWeight,
        balance,
      };
    });
  }

  async createBook(data: { companyId: string; financialYearId: string; prefix: string; bookName: string; openingBalance: Prisma.Decimal }) {
    return prisma.deliveryChallanBook.create({ data });
  }

  async updateBook(id: string, companyId: string, financialYearId: string, data: { prefix?: string; bookName?: string; openingBalance?: Prisma.Decimal; isActive?: boolean }) {
    const existing = await prisma.deliveryChallanBook.findFirst({ where: { id, companyId, financialYearId } });
    if (!existing) {
      const err: any = new Error('Delivery challan book not found.');
      err.statusCode = 404;
      throw err;
    }
    return prisma.deliveryChallanBook.update({ where: { id }, data });
  }

  async getNextNumber(companyId: string, financialYearId: string, bookId: string) {
    const last = await prisma.deliveryChallan.findFirst({
      where: { companyId, financialYearId, deliveryChallanBookId: bookId },
      orderBy: { createdAt: 'desc' },
      select: { challanNumber: true },
    });
    if (!last) return '1';
    const n = parseInt(last.challanNumber, 10);
    if (!isNaN(n) && n >= 0) return (n + 1).toString();
    const m = last.challanNumber.match(/(\d+)$/);
    if (m) {
      const num = parseInt(m[1], 10);
      const prefix = last.challanNumber.slice(0, m.index);
      return prefix + (num + 1).toString();
    }
    return `${last.challanNumber}-1`;
  }

  async findByChallanNumber(companyId: string, financialYearId: string, bookId: string, challanNumber: string) {
    return prisma.deliveryChallan.findFirst({
      where: { companyId, financialYearId, deliveryChallanBookId: bookId, challanNumber },
      include: includeFull,
    });
  }

  async findById(id: string, companyId: string, financialYearId: string) {
    return prisma.deliveryChallan.findFirst({
      where: { id, companyId, financialYearId },
      include: includeFull,
    });
  }

  async list(companyId: string, financialYearId: string, options: {
    bookId?: string; search?: string; challanNumber?: string; partyId?: string;
    fromDate?: Date; toDate?: Date; status?: string; page?: number; limit?: number; sortOrder?: 'asc' | 'desc';
  }) {
    const { bookId, search, challanNumber, partyId, fromDate, toDate, status, page = 1, limit = 50, sortOrder = 'desc' } = options;
    const where: Prisma.DeliveryChallanWhereInput = { companyId, financialYearId };
    if (bookId) where.deliveryChallanBookId = bookId;
    if (challanNumber) where.challanNumber = { contains: challanNumber, mode: 'insensitive' };
    if (partyId) where.partyId = partyId;
    if (status) where.status = status as any;
    if (fromDate || toDate) {
      where.challanDate = {};
      if (fromDate) (where.challanDate as any).gte = fromDate;
      if (toDate) (where.challanDate as any).lte = toDate;
    }
    if (search) {
      where.OR = [
        { challanNumber: { contains: search, mode: 'insensitive' } },
        { lotNumber: { contains: search, mode: 'insensitive' } },
        { qualityText: { contains: search, mode: 'insensitive' } },
        { gradeText: { contains: search, mode: 'insensitive' } },
        { brokerName: { contains: search, mode: 'insensitive' } },
        { remark: { contains: search, mode: 'insensitive' } },
        { party: { partyName: { contains: search, mode: 'insensitive' } } },
      ];
    }
    const [total, records] = await Promise.all([
      prisma.deliveryChallan.count({ where }),
      prisma.deliveryChallan.findMany({
        where,
        include: includeFull,
        orderBy: [{ challanDate: sortOrder }, { challanNumber: sortOrder }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    return { records, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getDispatchedItemIds(sourceProductionReceiveItemIds: string[], excludeChallanId?: string) {
    if (sourceProductionReceiveItemIds.length === 0) return new Set<string>();
    const rows = await prisma.deliveryChallanItem.findMany({
      where: {
        sourceProductionReceiveItemId: { in: sourceProductionReceiveItemIds },
        deliveryChallan: {
          status: { not: 'CANCELLED' },
          ...(excludeChallanId ? { id: { not: excludeChallanId } } : {}),
        },
      },
      select: { sourceProductionReceiveItemId: true },
    });
    return new Set(rows.map((r) => r.sourceProductionReceiveItemId));
  }

  async create(data: CreateDeliveryChallanInput) {
    return prisma.$transaction(async (tx) => {
      const book = await tx.deliveryChallanBook.findFirst({
        where: { id: data.deliveryChallanBookId, companyId: data.companyId, financialYearId: data.financialYearId },
        include: { financialYear: true },
      });
      if (!book) { const e: any = new Error('Delivery challan book not found.'); e.statusCode = 404; throw e; }
      if (!book.isActive) { const e: any = new Error('Delivery challan book is inactive.'); e.statusCode = 400; throw e; }
      if (book.financialYear.isLocked) { const e: any = new Error(`Financial year '${book.financialYear.yearName}' is locked.`); e.statusCode = 403; throw e; }

      const duplicate = await tx.deliveryChallan.findFirst({
        where: { companyId: data.companyId, financialYearId: data.financialYearId, deliveryChallanBookId: data.deliveryChallanBookId, challanNumber: data.challanNumber },
        select: { id: true },
      });
      if (duplicate) { const e: any = new Error(`Delivery challan number '${data.challanNumber}' already exists in this book.`); e.statusCode = 409; throw e; }

      // prevent double-dispatch of same source carton row in non-cancelled challans
      const sourceItemIds = data.items.map((i) => i.sourceProductionReceiveItemId);
      const already = await tx.deliveryChallanItem.findMany({
        where: {
          sourceProductionReceiveItemId: { in: sourceItemIds },
          deliveryChallan: { status: { not: 'CANCELLED' }, companyId: data.companyId },
        },
        select: { sourceProductionReceiveItemId: true, cartonNumber: true, deliveryChallan: { select: { challanNumber: true } } },
      });
      if (already.length > 0) {
        const detail = already.map((a) => `Carton ${a.cartonNumber} (already in DC ${a.deliveryChallan.challanNumber})`).join(', ');
        const e: any = new Error(`Selected production carton(s) already dispatched: ${detail}`);
        e.statusCode = 409;
        throw e;
      }

      return tx.deliveryChallan.create({
        data: {
          companyId: data.companyId,
          financialYearId: data.financialYearId,
          deliveryChallanBookId: data.deliveryChallanBookId,
          challanNumber: data.challanNumber,
          challanDate: data.challanDate,
          partyId: data.partyId || null,
          deliveryAddress: data.deliveryAddress || null,
          partyGstin: data.partyGstin || null,
          yarnQualityId: data.yarnQualityId || null,
          qualityText: data.qualityText || null,
          yarnGradeId: data.yarnGradeId || null,
          gradeText: data.gradeText || null,
          lotNumber: data.lotNumber || null,
          brokerId: data.brokerId || null,
          brokerName: data.brokerName || null,
          rate: data.rate ?? null,
          lrNumber: data.lrNumber || null,
          vehicleNumber: data.vehicleNumber || null,
          remark: data.remark || null,
          orderNumber: data.orderNumber || null,
          sourceProductionReceiveId: data.sourceProductionReceiveId,
          totalCartons: data.totalCartons,
          totalCops: data.totalCops,
          totalGrossWeight: data.totalGrossWeight,
          totalNetWeight: data.totalNetWeight,
          status: 'CONFIRMED',
          items: {
            create: data.items.map((item) => ({
              sourceProductionReceiveId: item.sourceProductionReceiveId,
              sourceProductionReceiveItemId: item.sourceProductionReceiveItemId,
              rowNumber: item.rowNumber,
              cartonNumber: item.cartonNumber,
              cartonWeight: item.cartonWeight,
              cops: item.cops,
              grossWeight: item.grossWeight,
              copsWeight: item.copsWeight,
              tareWeight: item.tareWeight,
              netWeight: item.netWeight,
              averageWeight: item.averageWeight,
              twist: item.twist || null,
              lotNumber: item.lotNumber || null,
              grade: item.grade || null,
            })),
          },
        },
        include: includeFull,
      });
    });
  }

  async update(id: string, companyId: string, financialYearId: string, data: UpdateDeliveryChallanInput) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.deliveryChallan.findFirst({
        where: { id, companyId, financialYearId },
        include: { financialYear: true, items: true },
      });
      if (!existing) { const e: any = new Error('Delivery challan not found.'); e.statusCode = 404; throw e; }
      if (existing.status === 'CANCELLED') { const e: any = new Error('Cannot edit a cancelled delivery challan.'); e.statusCode = 400; throw e; }
      if (existing.financialYear.isLocked) { const e: any = new Error(`Cannot edit challan in locked financial year '${existing.financialYear.yearName}'.`); e.statusCode = 403; throw e; }

      const duplicate = await tx.deliveryChallan.findFirst({
        where: { companyId, financialYearId, deliveryChallanBookId: existing.deliveryChallanBookId, challanNumber: data.challanNumber, id: { not: id } },
        select: { id: true },
      });
      if (duplicate) { const e: any = new Error(`Delivery challan number '${data.challanNumber}' already exists in this book.`); e.statusCode = 409; throw e; }

      const sourceItemIds = data.items.map((i) => i.sourceProductionReceiveItemId);
      const already = await tx.deliveryChallanItem.findMany({
        where: {
          sourceProductionReceiveItemId: { in: sourceItemIds },
          deliveryChallan: { status: { not: 'CANCELLED' }, companyId, id: { not: id } },
        },
        select: { sourceProductionReceiveItemId: true, cartonNumber: true, deliveryChallan: { select: { challanNumber: true } } },
      });
      if (already.length > 0) {
        const detail = already.map((a) => `Carton ${a.cartonNumber} (already in DC ${a.deliveryChallan.challanNumber})`).join(', ');
        const e: any = new Error(`Selected production carton(s) already dispatched: ${detail}`);
        e.statusCode = 409;
        throw e;
      }

      await tx.deliveryChallanItem.deleteMany({ where: { deliveryChallanId: id } });

      return tx.deliveryChallan.update({
        where: { id },
        data: {
          challanNumber: data.challanNumber,
          challanDate: data.challanDate,
          partyId: data.partyId || null,
          deliveryAddress: data.deliveryAddress || null,
          partyGstin: data.partyGstin || null,
          yarnQualityId: data.yarnQualityId || null,
          qualityText: data.qualityText || null,
          yarnGradeId: data.yarnGradeId || null,
          gradeText: data.gradeText || null,
          lotNumber: data.lotNumber || null,
          brokerId: data.brokerId || null,
          brokerName: data.brokerName || null,
          rate: data.rate ?? null,
          lrNumber: data.lrNumber || null,
          vehicleNumber: data.vehicleNumber || null,
          remark: data.remark || null,
          orderNumber: data.orderNumber || null,
          sourceProductionReceiveId: data.sourceProductionReceiveId || existing.sourceProductionReceiveId,
          totalCartons: data.totalCartons,
          totalCops: data.totalCops,
          totalGrossWeight: data.totalGrossWeight,
          totalNetWeight: data.totalNetWeight,
          items: {
            create: data.items.map((item) => ({
              sourceProductionReceiveId: item.sourceProductionReceiveId,
              sourceProductionReceiveItemId: item.sourceProductionReceiveItemId,
              rowNumber: item.rowNumber,
              cartonNumber: item.cartonNumber,
              cartonWeight: item.cartonWeight,
              cops: item.cops,
              grossWeight: item.grossWeight,
              copsWeight: item.copsWeight,
              tareWeight: item.tareWeight,
              netWeight: item.netWeight,
              averageWeight: item.averageWeight,
              twist: item.twist || null,
              lotNumber: item.lotNumber || null,
              grade: item.grade || null,
            })),
          },
        },
        include: includeFull,
      });
    });
  }

  async cancel(id: string, companyId: string, financialYearId: string, cancellationReason: string) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.deliveryChallan.findFirst({ where: { id, companyId, financialYearId }, include: { financialYear: true } });
      if (!existing) { const e: any = new Error('Delivery challan not found.'); e.statusCode = 404; throw e; }
      if (existing.status === 'CANCELLED') { const e: any = new Error('Delivery challan is already cancelled.'); e.statusCode = 400; throw e; }
      if (existing.financialYear.isLocked) { const e: any = new Error(`Cannot cancel challan in locked financial year '${existing.financialYear.yearName}'.`); e.statusCode = 403; throw e; }
      return tx.deliveryChallan.update({
        where: { id },
        data: { status: 'CANCELLED', cancellationReason: cancellationReason.trim(), cancelledAt: new Date() },
        include: includeFull,
      });
    });
  }

  async getNavigation(companyId: string, financialYearId: string, bookId: string, currentId: string) {
    const record = await prisma.deliveryChallan.findFirst({ where: { id: currentId, companyId, financialYearId, deliveryChallanBookId: bookId }, select: { challanDate: true, challanNumber: true } });
    if (!record) return { firstId: null, lastId: null, prevId: null, nextId: null };
    const all = await prisma.deliveryChallan.findMany({
      where: { companyId, financialYearId, deliveryChallanBookId: bookId },
      select: { id: true, challanDate: true, challanNumber: true },
      orderBy: [{ challanDate: 'asc' }, { challanNumber: 'asc' }],
    });
    const idx = all.findIndex((r) => r.id === currentId);
    return {
      firstId: all.length > 0 ? all[0].id : null,
      lastId: all.length > 0 ? all[all.length - 1].id : null,
      prevId: idx > 0 ? all[idx - 1].id : null,
      nextId: idx >= 0 && idx < all.length - 1 ? all[idx + 1].id : null,
      currentPosition: idx + 1,
      totalCount: all.length,
    };
  }
}
