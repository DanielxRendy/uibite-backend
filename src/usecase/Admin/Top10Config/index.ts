import { NextFunction, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import {
  SUCCESS_GET_DETAIL,
  SUCCESS_UPDATE,
} from "../../../constant/message";
import App from "../../../models/app";
import Top10Config, {
  TOP10_CONFIG_SINGLETON_KEY,
} from "../../../models/top10Config";
import { sendResponse } from "../../../utils/express";
import { ObjectId } from "../../../utils/mongoose";

const getOrCreateConfig = async () => {
  return Top10Config.findOneAndUpdate(
    { key: TOP10_CONFIG_SINGLETON_KEY },
    { $setOnInsert: { mode: "auto", manualApps: [] } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
};

const GetConfig = async (res: Response, next: NextFunction) => {
  try {
    const config = await getOrCreateConfig();
    await config.populate(
      "manualApps.app",
      "_id name iconUrl company platform"
    );

    // Drop stale references (deleted/missing apps) from what's displayed —
    // storage is only cleaned up the next time the admin saves the list.
    const manualApps = config.manualApps.filter((entry: any) => {
      const app = entry.app;
      return app && !app.deletedAt;
    });

    return sendResponse(
      res,
      200,
      true,
      {
        _id: config._id,
        mode: config.mode,
        manualApps,
        updatedAt: config.updatedAt,
      },
      SUCCESS_GET_DETAIL(MODULE_NAME.TOP10CONFIG)
    );
  } catch (e) {
    next(e);
  }
};

const UpdateMode = async (
  mode: string,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    if (mode !== "auto" && mode !== "manual") {
      return sendResponse(res, 400, false, null, "Invalid mode");
    }

    const config = await getOrCreateConfig();
    config.mode = mode;
    config.updatedAt = new Date();
    config.updatedBy = ObjectId(userId);
    await config.save();

    return sendResponse(
      res,
      200,
      true,
      { mode: config.mode },
      SUCCESS_UPDATE(MODULE_NAME.TOP10CONFIG)
    );
  } catch (e) {
    next(e);
  }
};

const UpdateManualApps = async (
  appIds: string[],
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!Array.isArray(appIds)) {
      return sendResponse(res, 400, false, null, "appIds must be an array");
    }

    if (appIds.length > 10) {
      return sendResponse(
        res,
        400,
        false,
        null,
        "Top 10 manual list cannot exceed 10 apps"
      );
    }

    if (new Set(appIds).size !== appIds.length) {
      return sendResponse(res, 400, false, null, "Duplicate app selection");
    }

    if (appIds.length > 0) {
      const existing = await App.find({
        _id: { $in: appIds },
        deletedAt: { $eq: null },
      }).select("_id");
      if (existing.length !== appIds.length) {
        return sendResponse(
          res,
          400,
          false,
          null,
          "Some selected apps were not found"
        );
      }
    }

    const config = await getOrCreateConfig();
    config.manualApps = appIds.map((app, idx) => ({
      app: ObjectId(app),
      rank: idx + 1,
    })) as any;
    config.updatedAt = new Date();
    config.updatedBy = ObjectId(userId);
    await config.save();

    return sendResponse(
      res,
      200,
      true,
      { manualApps: config.manualApps },
      SUCCESS_UPDATE(MODULE_NAME.TOP10CONFIG)
    );
  } catch (e) {
    next(e);
  }
};

const Top10ConfigUsecase = {
  GetConfig,
  UpdateMode,
  UpdateManualApps,
};

export default Top10ConfigUsecase;
