import { Router } from 'express';
import express from 'express';
import {
  validateContext,
  getNextNumbers,
  createProductionReceive,
  lookupProductionReceiveByChallanNumber,
  getProductionReceiveById,
  listProductionReceives,
  updateProductionReceive,
  cancelProductionReceive,
  getProductionReceiveNavigation,
  extractProductionReceiveImage,
} from '../controllers/productionReceiveController.js';

const router = Router();

router.get('/validate-context', validateContext);
router.get('/next-number', getNextNumbers);
router.get('/lookup', lookupProductionReceiveByChallanNumber);
// Higher limit for base64 challan image extraction payloads (image is capped in service too)
router.post('/extract-image', express.json({ limit: '15mb' }), extractProductionReceiveImage);
router.post('/', createProductionReceive);
router.get('/:id/navigation', getProductionReceiveNavigation);
router.patch('/:id/cancel', cancelProductionReceive);
router.patch('/:id', updateProductionReceive);
router.get('/:id', getProductionReceiveById);
router.get('/', listProductionReceives);

export default router;
