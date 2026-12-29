import express from 'express';
import { confirmDeliveryPin, unlockDeliveryPin } from '../controllers/deliveryController.js';
import { authorizeRoles, protect } from '../middlewares/authMiddleware.js';
import { pinConfirmationRateLimiter } from '../middlewares/rateLimiter.js';

// Preuve de livraison par code PIN (sequestre)
const router = express.Router();

router.post('/:orderId/confirm-pin', protect, authorizeRoles('driver'), pinConfirmationRateLimiter, confirmDeliveryPin);
router.post('/:orderId/unlock-pin', protect, authorizeRoles('admin'), unlockDeliveryPin);

export default router;
