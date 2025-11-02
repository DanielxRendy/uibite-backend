import { NextFunction, Response } from 'express';
import SubscriptionPlan from '../../models/subscriptionPlan';
import { Types } from 'mongoose';

export const adminPlansGetListUsecase = async (
  res: Response,
  next: NextFunction
) => {
  try {
    const plans = await SubscriptionPlan.find({ deletedAt: null }).sort({ price: 1 });

    return res.status(200).send({
      success: true,
      data: plans,
      message: 'Plans fetched successfully',
    });
  } catch (err) {
    next(err);
  }
};

export const adminPlansCreateUsecase = async (
  payload: {
    name: string;
    slug: 'pro' | 'business';
    description: string;
    price: number;
    currency: string;
    interval: 'month' | 'year';
    stripePriceId: string;
    stripeProductId: string;
    features: string[];
    isActive: boolean;
  },
  res: Response,
  next: NextFunction
) => {
  try {
    // Check if plan with slug already exists
    const existingPlan = await SubscriptionPlan.findOne({
      slug: payload.slug,
      deletedAt: null,
    });

    if (existingPlan) {
      return res.status(400).send({
        success: false,
        data: null,
        message: 'Plan with this slug already exists',
      });
    }

    const plan = await SubscriptionPlan.create(payload);

    return res.status(201).send({
      success: true,
      data: plan,
      message: 'Plan created successfully',
    });
  } catch (err) {
    next(err);
  }
};

export const adminPlansUpdateUsecase = async (
  planId: string,
  payload: {
    name?: string;
    slug?: 'pro' | 'business';
    description?: string;
    price?: number;
    currency?: string;
    interval?: 'month' | 'year';
    stripePriceId?: string;
    stripeProductId?: string;
    features?: string[];
    isActive?: boolean;
  },
  res: Response,
  next: NextFunction
) => {
  try {
    const plan = await SubscriptionPlan.findOne({
      _id: new Types.ObjectId(planId),
      deletedAt: null,
    });

    if (!plan) {
      return res.status(404).send({
        success: false,
        data: null,
        message: 'Plan not found',
      });
    }

    // If slug is being updated, check if it's already taken
    if (payload.slug && payload.slug !== plan.slug) {
      const existingPlan = await SubscriptionPlan.findOne({
        slug: payload.slug,
        deletedAt: null,
        _id: { $ne: planId },
      });

      if (existingPlan) {
        return res.status(400).send({
          success: false,
          data: null,
          message: 'Plan with this slug already exists',
        });
      }
    }

    // Update plan
    Object.assign(plan, payload);
    await plan.save();

    return res.status(200).send({
      success: true,
      data: plan,
      message: 'Plan updated successfully',
    });
  } catch (err) {
    next(err);
  }
};

export const adminPlansDeleteUsecase = async (
  planId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const plan = await SubscriptionPlan.findOne({
      _id: new Types.ObjectId(planId),
      deletedAt: null,
    });

    if (!plan) {
      return res.status(404).send({
        success: false,
        data: null,
        message: 'Plan not found',
      });
    }

    // Soft delete
    plan.deletedAt = new Date();
    await plan.save();

    return res.status(200).send({
      success: true,
      data: plan,
      message: 'Plan deleted successfully',
    });
  } catch (err) {
    next(err);
  }
};

export const adminPlansDetailUsecase = async (
  planId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const plan = await SubscriptionPlan.findOne({
      _id: new Types.ObjectId(planId),
      deletedAt: null,
    });

    if (!plan) {
      return res.status(404).send({
        success: false,
        data: null,
        message: 'Plan not found',
      });
    }

    return res.status(200).send({
      success: true,
      data: plan,
      message: 'Plan fetched successfully',
    });
  } catch (err) {
    next(err);
  }
};
