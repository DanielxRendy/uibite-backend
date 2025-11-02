import { NextFunction, Request, Response } from "express";
import subscriptionUseCase from "../../../usecase/User/subscription.usecase";
import sanitizedConfig from "../../../config";

/**
 * Get all available subscription plans
 */
export const getPlansController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const plans = await subscriptionUseCase.getPlans();

    return res.status(200).send({
      success: true,
      data: plans,
      message: "Plans fetched successfully",
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Create checkout session for subscription
 */
export const createCheckoutSessionController = async (
  req: Request | any,
  res: Response,
  next: NextFunction
) => {
  try {
    const { planSlug } = req.body;
    const userId = req.user.userId;

    if (!planSlug) {
      return res.status(400).send({
        success: false,
        data: null,
        message: "Plan slug is required",
      });
    }

    // Get frontend URL from environment
    const frontendUrl = sanitizedConfig.FRONTEND_URL || "http://localhost:8001";
    const successUrl = `${frontendUrl}/subscription/success?session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${frontendUrl}/subscription/cancel`;

    const session = await subscriptionUseCase.createCheckoutSession(
      userId,
      planSlug,
      successUrl,
      cancelUrl
    );

    return res.status(200).send({
      success: true,
      data: session,
      message: "Checkout session created successfully",
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get user's current subscription
 */
export const getUserSubscriptionController = async (
  req: Request | any,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user.userId;
    const subscription = await subscriptionUseCase.getUserSubscription(userId);

    return res.status(200).send({
      success: true,
      data: subscription,
      message: subscription
        ? "Subscription fetched successfully"
        : "No subscription found",
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Cancel subscription
 */
export const cancelSubscriptionController = async (
  req: Request | any,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user.userId;
    const subscription = await subscriptionUseCase.cancelSubscription(userId);

    return res.status(200).send({
      success: true,
      data: subscription,
      message: "Subscription will be canceled at the end of billing period",
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Reactivate subscription
 */
export const reactivateSubscriptionController = async (
  req: Request | any,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user.userId;
    const subscription = await subscriptionUseCase.reactivateSubscription(
      userId
    );

    return res.status(200).send({
      success: true,
      data: subscription,
      message: "Subscription reactivated successfully",
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get payment history
 */
export const getPaymentHistoryController = async (
  req: Request | any,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user.userId;
    const limit = parseInt(req.query.limit as string) || 10;

    const payments = await subscriptionUseCase.getPaymentHistory(userId, limit);

    return res.status(200).send({
      success: true,
      data: payments,
      message: "Payment history fetched successfully",
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Create billing portal session
 */
export const createBillingPortalController = async (
  req: Request | any,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user.userId;
    const frontendUrl = sanitizedConfig.FRONTEND_URL || "http://localhost:8001";
    const returnUrl = `${frontendUrl}/subscription`;

    const session = await subscriptionUseCase.createBillingPortalSession(
      userId,
      returnUrl
    );

    return res.status(200).send({
      success: true,
      data: session,
      message: "Billing portal session created successfully",
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Check if user has active subscription
 */
export const checkSubscriptionStatusController = async (
  req: Request | any,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user.userId;
    const hasActive = await subscriptionUseCase.hasActiveSubscription(userId);

    return res.status(200).send({
      success: true,
      data: { hasActiveSubscription: hasActive },
      message: "Subscription status checked successfully",
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Verify checkout session
 */
export const verifyCheckoutSessionController = async (
  req: Request | any,
  res: Response,
  next: NextFunction
) => {
  try {
    const { sessionId } = req.query;

    if (!sessionId) {
      return res.status(400).send({
        success: false,
        data: null,
        message: "Session ID is required",
      });
    }

    const result = await subscriptionUseCase.verifyCheckoutSession(
      sessionId as string
    );

    return res.status(200).send({
      success: true,
      data: result,
      message: "Session verified successfully",
    });
  } catch (err) {
    next(err);
  }
};
