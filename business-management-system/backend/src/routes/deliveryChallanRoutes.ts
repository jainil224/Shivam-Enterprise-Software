import { Router } from 'express';
import {
  listBooks,
  createBook,
  updateBook,
  validateContext,
  getNextNumber,
  getSourceProductionReceive,
  createDeliveryChallan,
  getDeliveryChallanById,
  listDeliveryChallans,
  updateDeliveryChallan,
  cancelDeliveryChallan,
  getDeliveryChallanNavigation,
} from '../controllers/deliveryChallanController.js';

const router = Router();

router.get('/books', listBooks);
router.post('/books', createBook);
router.patch('/books/:id', updateBook);

router.get('/validate-context', validateContext);
router.get('/next-number', getNextNumber);
router.get('/source-production-receive', getSourceProductionReceive);

router.post('/', createDeliveryChallan);
router.get('/', listDeliveryChallans);
router.get('/:id/navigation', getDeliveryChallanNavigation);
router.get('/:id', getDeliveryChallanById);
router.patch('/:id/cancel', cancelDeliveryChallan);
router.patch('/:id', updateDeliveryChallan);

export default router;
