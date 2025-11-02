import express from 'express';
import {
  getPlansController,
  createCheckoutSessionController,
  getUserSubscriptionController,
  cancelSubscriptionController,
  reactivateSubscriptionController,
  getPaymentHistoryController,
  createBillingPortalController,
  checkSubscriptionStatusController,
  verifyCheckoutSessionController,
} from '../../../controller/User/Subscription';
import { stripeWebhookController } from '../../../controller/User/Subscription/webhook';
import { asyncErrorHandler } from '../../../middleware';
import { isAuth } from '../../../middleware/userAuth';

const SubscriptionRouter = express.Router();

// Public routes
SubscriptionRouter.get('/plans', asyncErrorHandler(getPlansController));
SubscriptionRouter.get('/verify-session', asyncErrorHandler(verifyCheckoutSessionController));

// Protected routes (requires authentication)
SubscriptionRouter.post(
  '/checkout',
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(createCheckoutSessionController)
);

SubscriptionRouter.get(
  '/current',
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(getUserSubscriptionController)
);

SubscriptionRouter.post(
  '/cancel',
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(cancelSubscriptionController)
);

SubscriptionRouter.post(
  '/reactivate',
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(reactivateSubscriptionController)
);

SubscriptionRouter.get(
  '/payment-history',
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(getPaymentHistoryController)
);

SubscriptionRouter.post(
  '/billing-portal',
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(createBillingPortalController)
);

SubscriptionRouter.get(
  '/status',
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(checkSubscriptionStatusController)
);

// Webhook endpoint (no authentication, handled by Stripe signature)
// Note: This needs to be registered with raw body parser in server.ts
SubscriptionRouter.post('/webhook', stripeWebhookController);

export default SubscriptionRouter;
