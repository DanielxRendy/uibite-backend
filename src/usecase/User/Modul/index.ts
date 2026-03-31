import { NextFunction, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import {
  ERR_NOT_FOUND,
  SUCCESS_GET_DETAIL,
  SUCCESS_GET_LIST,
} from "../../../constant/message";
import Modul from "../../../models/modul";
import Screen from "../../../models/screen";
import { sendResponse } from "../../../utils/express";

const GUEST_LIMIT = 6;

const GetList = async (
  isLogin: boolean,
  res: Response,
  next: NextFunction
) => {
  try {
    const query = Modul.find({ deletedAt: { $eq: null } });
    if (!isLogin) {
      query.limit(GUEST_LIMIT);
    }
    const detailData = await query.exec();

    return sendResponse(
      res,
      200,
      true,
      detailData,
      SUCCESS_GET_LIST(MODULE_NAME.MODUL)
    );
  } catch (e) {
    next(e);
  }
};

const GetById = async (
  modulId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const modul = await Modul.findOne({ _id: modulId, deletedAt: null });
    if (!modul) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.MODUL)
      );
    }

    const screens = await Screen.find({
      modul: modulId,
      deletedAt: null,
    })
      .populate({
        path: "app",
        select: "_id name iconUrl company category subcategory",
        populate: [
          { path: "category", select: "_id name" },
          { path: "subcategory", select: "_id name" },
        ],
      })
      .populate("category", "_id name")
      .sort({ order: 1 });

    // Group screens by app
    const appsMap = new Map<string, any>();
    for (const screen of screens) {
      const app: any = screen.app;
      if (!app) continue;
      const appId = app._id.toString();
      if (!appsMap.has(appId)) {
        appsMap.set(appId, {
          ...(app.toObject ? app.toObject() : app),
          screens: [],
        });
      }
      appsMap.get(appId).screens.push(screen);
    }

    const apps = Array.from(appsMap.values());

    return sendResponse(
      res,
      200,
      true,
      { modul, apps, totalScreens: screens.length },
      SUCCESS_GET_DETAIL(MODULE_NAME.MODUL)
    );
  } catch (e) {
    next(e);
  }
};

const ModulUsecase = {
  GetList,
  GetById,
};
export default ModulUsecase;
