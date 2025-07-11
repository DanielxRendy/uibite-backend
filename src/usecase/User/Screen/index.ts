import { NextFunction, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import {
  ERR_NOT_FOUND,
  SUCCESS_GET_DETAIL,
  SUCCESS_GET_LIST,
} from "../../../constant/message";
import Screen from "../../../models/screen";
import { sendResponse } from "../../../utils/express";

const GetById = async (id: string, res: Response, next: NextFunction) => {
  try {
    const existingData = await Screen.findOne({
      _id: id,
      deletedAt: { $eq: null },
    })
      .populate("modul", "_id name")
      .populate("app", "_id name");

    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.SCREEN)
      );
    }

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_GET_DETAIL(MODULE_NAME.SCREEN)
    );
  } catch (e) {
    next(e);
  }
};

const GetList = async (
  filters: {
    appId: String;
  },
  res: Response,
  next: NextFunction
) => {
  try {
    const searchQuery = filters.appId
      ? {
          app: filters.appId,
        }
      : {};

    const detailData = await Screen.find({
      ...searchQuery,
      deletedAt: { $eq: null },
    })
      .populate("modul", "_id name")
      .populate("app", "_id name");

    return sendResponse(
      res,
      200,
      true,
      detailData,
      SUCCESS_GET_LIST(MODULE_NAME.SCREEN)
    );
  } catch (e) {
    next(e);
  }
};

const ScreenUsecase = {
  GetById,
  GetList,
};
export default ScreenUsecase;
