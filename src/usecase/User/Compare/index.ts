import { NextFunction, Request, Response } from "express";
import User from "../../../models/user";
import App from "../../../models/app";
import Screen from "../../../models/screen";
import {
  SUCCESS_CREATE,
  SUCCESS_DELETE,
  SUCCESS_GET_LIST,
} from "../../../constant/message";
import { sendResponse } from "../../../utils/express";
import { isUserPro } from "../../../utils/subscriptionHelper";

const MAX_COMPARE_FREE = 2;
const MAX_COMPARE_PRO = 5;

const getAuthUser = async (req: Request, res: Response) => {
  const token = req.headers["screenboard-token"] || req.headers.authorization;
  if (!token) return null;
  return User.findOne({ token, deletedAt: { $eq: null } });
};

const GetCompare = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getAuthUser(req, res);
    if (!user) {
      return sendResponse(res, 401, false, null, "Unauthorized: User not authenticated");
    }

    const appIds = user.compareAppIds ?? [];
    if (appIds.length === 0) {
      return sendResponse(res, 200, true, [], SUCCESS_GET_LIST("Compare"));
    }

    // Fetch each app with screens in order
    const results = [];
    for (const appId of appIds) {
      const app = await App.findOne({ _id: appId, deletedAt: { $eq: null } })
        .populate("category", "_id name")
        .populate("subcategory", "_id name")
        .populate("competitors", "_id name iconFile iconUrl");

      if (!app) continue;

      const screens = await Screen.find({ app: app._id, deletedAt: { $eq: null } })
        .populate("modul", "_id name")
        .populate("app", "_id name")
        .populate("category", "_id name")
        .sort({ order: 1 });

      results.push({ ...app.toObject(), screens });
    }

    return sendResponse(res, 200, true, results, SUCCESS_GET_LIST("Compare"));
  } catch (e) {
    next(e);
  }
};

const AddToCompare = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getAuthUser(req, res);
    if (!user) {
      return sendResponse(res, 401, false, null, "Unauthorized: User not authenticated");
    }

    const { appId } = req.body;
    if (!appId) {
      return sendResponse(res, 400, false, null, "appId is required");
    }

    const currentIds = user.compareAppIds ?? [];

    if (currentIds.includes(appId)) {
      return sendResponse(res, 200, true, null, "App already in compare");
    }

    const isPro = await isUserPro(String(user._id));
    const maxCompare = isPro ? MAX_COMPARE_PRO : MAX_COMPARE_FREE;

    if (currentIds.length >= maxCompare) {
      return sendResponse(res, 400, false, null, `Maximum ${maxCompare} apps allowed in compare`);
    }

    user.compareAppIds = [...currentIds, appId];
    await user.save();

    return sendResponse(res, 201, true, { compareAppIds: user.compareAppIds }, SUCCESS_CREATE("Compare"));
  } catch (e) {
    next(e);
  }
};

const RemoveFromCompare = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getAuthUser(req, res);
    if (!user) {
      return sendResponse(res, 401, false, null, "Unauthorized: User not authenticated");
    }

    const { appId } = req.params;
    user.compareAppIds = (user.compareAppIds ?? []).filter((id: string) => id !== appId);
    await user.save();

    return sendResponse(res, 200, true, null, SUCCESS_DELETE("Compare"));
  } catch (e) {
    next(e);
  }
};

const ClearCompare = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getAuthUser(req, res);
    if (!user) {
      return sendResponse(res, 401, false, null, "Unauthorized: User not authenticated");
    }

    user.compareAppIds = [];
    await user.save();

    return sendResponse(res, 200, true, null, "Compare cleared");
  } catch (e) {
    next(e);
  }
};

const CompareUsecase = {
  GetCompare,
  AddToCompare,
  RemoveFromCompare,
  ClearCompare,
};

export default CompareUsecase;
