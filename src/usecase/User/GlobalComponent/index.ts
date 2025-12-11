import { NextFunction, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import {
  ERR_NOT_FOUND,
  SUCCESS_GET_DETAIL,
  SUCCESS_GET_LIST,
} from "../../../constant/message";
import GlobalComponent from "../../../models/globalComponent";

import { sendResponse } from "../../../utils/express";

const GetById = async (id: string, res: Response, next: NextFunction) => {
  try {
    const existingData = await GlobalComponent.findOne({
      _id: id,
      deletedAt: { $eq: null },
    });

    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.GLOBALCOMPONENT)
      );
    }

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_GET_DETAIL(MODULE_NAME.GLOBALCOMPONENT)
    );
  } catch (e) {
    next(e);
  }
};

const GetList = async (res: Response, next: NextFunction) => {
  try {
    const detailData = await GlobalComponent.find({
      deletedAt: { $eq: null },
    }).populate("category", "_id name");

    return sendResponse(
      res,
      200,
      true,
      detailData,
      SUCCESS_GET_LIST(MODULE_NAME.GLOBALCOMPONENT)
    );
  } catch (e) {
    next(e);
  }
};

const GlobalComponentUsecase = {
  GetById,
  GetList,
};

export default GlobalComponentUsecase;
