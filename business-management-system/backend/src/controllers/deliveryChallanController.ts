import { Request, Response, NextFunction } from 'express';
import { DeliveryChallanService } from '../services/deliveryChallanService.js';
import { getCompanyId, getFinancialYearId } from './masterController.js';

const service = new DeliveryChallanService();

export const listBooks = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = getCompanyId(req);
    const financialYearId = getFinancialYearId(req);
    const data = await service.listBooks(companyId, financialYearId);
    res.status(200).json({ success: true, data });
  } catch (err) { next(err); }
};

export const createBook = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = getCompanyId(req);
    const financialYearId = getFinancialYearId(req);
    const data = await service.createBook(companyId, financialYearId, req.body);
    res.status(201).json({ success: true, data });
  } catch (err) { next(err); }
};

export const updateBook = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = getCompanyId(req);
    const financialYearId = getFinancialYearId(req);
    const data = await service.updateBook(companyId, financialYearId, req.params.id, req.body);
    res.status(200).json({ success: true, data });
  } catch (err) { next(err); }
};

export const validateContext = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = getCompanyId(req);
    const financialYearId = getFinancialYearId(req);
    const deliveryChallanBookId = (req.query.deliveryChallanBookId as string) || req.body?.deliveryChallanBookId;
    if (!deliveryChallanBookId) return res.status(400).json({ success: false, error: { message: 'Delivery Challan Book ID is required.' } });
    const data = await service.validateContext(companyId, financialYearId, deliveryChallanBookId);
    res.status(200).json({ success: true, data });
  } catch (err) { next(err); }
};

export const getNextNumber = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = getCompanyId(req);
    const financialYearId = getFinancialYearId(req);
    const deliveryChallanBookId = req.query.deliveryChallanBookId as string;
    if (!deliveryChallanBookId) return res.status(400).json({ success: false, error: { message: 'Delivery Challan Book ID is required.' } });
    const data = await service.getNextNumber(companyId, financialYearId, deliveryChallanBookId);
    res.status(200).json({ success: true, data });
  } catch (err) { next(err); }
};

export const getSourceProductionReceive = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = getCompanyId(req);
    const financialYearId = getFinancialYearId(req);
    const productionBookId = req.query.productionBookId as string;
    const challanNumber = req.query.challanNumber as string;
    const data = await service.getSourceProductionReceive(companyId, financialYearId, productionBookId, challanNumber);
    res.status(200).json({ success: true, data });
  } catch (err) { next(err); }
};

export const createDeliveryChallan = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = getCompanyId(req);
    const financialYearId = getFinancialYearId(req);
    const data = await service.create(companyId, financialYearId, req.body);
    res.status(201).json({ success: true, data, message: `Delivery challan #${data.challanNumber} saved successfully.` });
  } catch (err) { next(err); }
};

export const getDeliveryChallanById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = getCompanyId(req);
    const financialYearId = getFinancialYearId(req);
    const data = await service.getById(companyId, financialYearId, req.params.id);
    res.status(200).json({ success: true, data });
  } catch (err) { next(err); }
};

export const listDeliveryChallans = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = getCompanyId(req);
    const financialYearId = getFinancialYearId(req);
    const data = await service.list(companyId, financialYearId, req.query);
    res.status(200).json({ success: true, ...data });
  } catch (err) { next(err); }
};

export const updateDeliveryChallan = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = getCompanyId(req);
    const financialYearId = getFinancialYearId(req);
    const data = await service.update(companyId, financialYearId, req.params.id, req.body);
    res.status(200).json({ success: true, data, message: `Delivery challan #${data.challanNumber} updated successfully.` });
  } catch (err) { next(err); }
};

export const cancelDeliveryChallan = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = getCompanyId(req);
    const financialYearId = getFinancialYearId(req);
    const { cancellationReason } = req.body;
    const data = await service.cancel(companyId, financialYearId, req.params.id, cancellationReason);
    res.status(200).json({ success: true, data, message: `Delivery challan #${data.challanNumber} cancelled.` });
  } catch (err) { next(err); }
};

export const getDeliveryChallanNavigation = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = getCompanyId(req);
    const financialYearId = getFinancialYearId(req);
    const bookId = req.query.deliveryChallanBookId as string;
    const data = await service.getNavigation(companyId, financialYearId, bookId, req.params.id);
    res.status(200).json({ success: true, data });
  } catch (err) { next(err); }
};
