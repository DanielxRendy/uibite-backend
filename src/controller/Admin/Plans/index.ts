import { NextFunction, Request, Response } from 'express';
import {
  adminPlansGetListUsecase,
  adminPlansCreateUsecase,
  adminPlansUpdateUsecase,
  adminPlansDeleteUsecase,
  adminPlansDetailUsecase,
} from '../../../usecase/Admin/plans.usecase';

export const adminPlansGetListController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    await adminPlansGetListUsecase(res, next);
  } catch (err) {
    next(err);
  }
};

export const adminPlansCreateController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { name, slug, description, price, currency, interval, stripePriceId, stripeProductId, features, isActive } = req.body;

    // Validation
    if (!name || !slug || !description || price === undefined || !stripePriceId || !stripeProductId) {
      return res.status(400).send({
        success: false,
        data: null,
        message: 'All required fields must be provided',
      });
    }

    if (!['pro', 'business'].includes(slug)) {
      return res.status(400).send({
        success: false,
        data: null,
        message: 'Invalid slug. Must be "pro" or "business"',
      });
    }

    if (!['month', 'year'].includes(interval || 'month')) {
      return res.status(400).send({
        success: false,
        data: null,
        message: 'Invalid interval. Must be "month" or "year"',
      });
    }

    await adminPlansCreateUsecase(
      {
        name,
        slug,
        description,
        price: parseFloat(price),
        currency: currency || 'usd',
        interval: interval || 'month',
        stripePriceId,
        stripeProductId,
        features: features || [],
        isActive: isActive !== undefined ? isActive : true,
      },
      res,
      next
    );
  } catch (err) {
    next(err);
  }
};

export const adminPlansUpdateController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;
    const { name, slug, description, price, currency, interval, stripePriceId, stripeProductId, features, isActive } = req.body;

    if (!id) {
      return res.status(400).send({
        success: false,
        data: null,
        message: 'Plan ID is required',
      });
    }

    if (slug && !['pro', 'business'].includes(slug)) {
      return res.status(400).send({
        success: false,
        data: null,
        message: 'Invalid slug. Must be "pro" or "business"',
      });
    }

    if (interval && !['month', 'year'].includes(interval)) {
      return res.status(400).send({
        success: false,
        data: null,
        message: 'Invalid interval. Must be "month" or "year"',
      });
    }

    const updateData: any = {};
    if (name !== undefined) updateData.name = name;
    if (slug !== undefined) updateData.slug = slug;
    if (description !== undefined) updateData.description = description;
    if (price !== undefined) updateData.price = parseFloat(price);
    if (currency !== undefined) updateData.currency = currency;
    if (interval !== undefined) updateData.interval = interval;
    if (stripePriceId !== undefined) updateData.stripePriceId = stripePriceId;
    if (stripeProductId !== undefined) updateData.stripeProductId = stripeProductId;
    if (features !== undefined) updateData.features = features;
    if (isActive !== undefined) updateData.isActive = isActive;

    await adminPlansUpdateUsecase(id, updateData, res, next);
  } catch (err) {
    next(err);
  }
};

export const adminPlansDeleteController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).send({
        success: false,
        data: null,
        message: 'Plan ID is required',
      });
    }

    await adminPlansDeleteUsecase(id, res, next);
  } catch (err) {
    next(err);
  }
};

export const adminPlansDetailController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).send({
        success: false,
        data: null,
        message: 'Plan ID is required',
      });
    }

    await adminPlansDetailUsecase(id, res, next);
  } catch (err) {
    next(err);
  }
};
