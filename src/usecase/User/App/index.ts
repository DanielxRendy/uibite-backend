import { NextFunction, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import {
  ERR_NOT_FOUND,
  SUCCESS_GET_DETAIL,
  SUCCESS_GET_LIST,
} from "../../../constant/message";
import App from "../../../models/app";
import Screen from "../../../models/screen";
import { sendResponse } from "../../../utils/express";

const GetById = async (id: string, res: Response, next: NextFunction) => {
  try {
    const existingData: any = await App.findOne({
      _id: id,
      deletedAt: { $eq: null },
    })
      .populate("category", "_id name")
      .populate("subcategory", "_id name");
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.APP)
      );
    }

    const listScreensByApp = await Screen.find({
      app: existingData._id,
      deletedAt: { $eq: null },
    })
      .populate("modul", "_id name")
      .populate("app", "_id name");

    const result = {
      ...(existingData.toObject?.() ?? existingData),
      screens: listScreensByApp,
    };

    return sendResponse(
      res,
      200,
      true,
      result,
      SUCCESS_GET_DETAIL(MODULE_NAME.APP)
    );
  } catch (e) {
    next(e);
  }
};

const GetList = async (res: Response, next: NextFunction) => {
  try {
    let listData: any = await App.find({
      deletedAt: { $eq: null },
    })
      .populate("category", "_id name")
      .populate("subcategory", "_id name");
    const result = await Promise.all(
      listData.map(async (d: any) => {
        const listScreensByApp = await Screen.find({
          app: d._id,
          deletedAt: { $eq: null },
        })
          .populate("modul", "_id name")
          .populate("app", "_id name")
          .populate("category", "_id name");

        return {
          ...(d.toObject?.() ?? d),
          screens: listScreensByApp,
        };
      })
    );

    // );
    return sendResponse(
      res,
      200,
      true,
      result,
      SUCCESS_GET_LIST(MODULE_NAME.APP)
    );
  } catch (e) {
    next(e);
  }
};

const AppUsecase = {
  GetById,
  GetList,
};
export default AppUsecase;
