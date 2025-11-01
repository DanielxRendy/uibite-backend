import { NextFunction, Request, Response } from "express";
import User from "../../../models/user";
import App from "../../../models/app";
import AppLike from "../../../models/appLike";
import { MODULE_NAME } from "../../../constant/app";
import {
  ERR_NOT_FOUND,
  SUCCESS_CREATE,
  SUCCESS_DELETE,
} from "../../../constant/message";
import { sendResponse } from "../../../utils/express";

const LikeApp = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = req.headers["screenboard-token"] || req.headers.authorization;
    const user = await User.findOne({ token: token, deletedAt: { $eq: null } });

    if (!user) {
      return sendResponse(
        res,
        401,
        false,
        null,
        "Unauthorized: User not authenticated"
      );
    }

    const appId = req.body.appId;
    if (!appId) {
      return sendResponse(res, 400, false, null, "App ID is required");
    }

    // Check if app exists
    const app = await App.findOne({ _id: appId, deletedAt: { $eq: null } });
    if (!app) {
      return sendResponse(
        res,
        404,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.APP)
      );
    }

    // Check if user already liked this app
    const existingLike = await AppLike.findOne({
      user: user._id,
      app: appId,
      deletedAt: { $eq: null },
    });

    if (existingLike) {
      return sendResponse(res, 400, false, null, "App already liked");
    }

    // Create new like
    const newLike = new AppLike({
      user: user._id,
      app: appId,
      createdBy: user._id,
      createdAt: new Date(),
    });
    user.appLikes = [...user.appLikes, appId];

    await newLike.save();
    await user.save();

    return sendResponse(res, 201, true, newLike, SUCCESS_CREATE("App Like"));
  } catch (e) {
    next(e);
  }
};

const DislikeApp = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = req.headers["screenboard-token"] || req.headers.authorization;
    const user = await User.findOne({ token: token, deletedAt: { $eq: null } });

    if (!user) {
      return sendResponse(
        res,
        401,
        false,
        null,
        "Unauthorized: User not authenticated"
      );
    }

    const appId = req.body.appId;
    if (!appId) {
      return sendResponse(res, 400, false, null, "App ID is required");
    }

    // Check if app exists
    const app = await App.findOne({ _id: appId, deletedAt: { $eq: null } });
    if (!app) {
      return sendResponse(
        res,
        404,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.APP)
      );
    }

    // Find existing like
    const existingLike = await AppLike.findOne({
      user: user._id,
      app: appId,
      deletedAt: { $eq: null },
    });

    if (!existingLike) {
      return sendResponse(res, 404, false, null, "Like not found");
    }

    // Soft delete the like
    existingLike.deletedAt = new Date();
    existingLike.deletedBy = user._id;
    user.appLikes = user.appLikes.filter(
      (d) => d.toString() !== appId.toString()
    );

    await user.save();
    await existingLike.save();

    return sendResponse(
      res,
      200,
      true,
      existingLike,
      SUCCESS_DELETE("App Like")
    );
  } catch (e) {
    next(e);
  }
};

const AppLikeUsecase = {
  LikeApp,
  DislikeApp,
};

export default AppLikeUsecase;
