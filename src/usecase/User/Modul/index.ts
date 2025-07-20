import { NextFunction, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import { SUCCESS_GET_LIST } from "../../../constant/message";
import Modul from "../../../models/modul";
import { sendResponse } from "../../../utils/express";

const GetList = async (res: Response, next: NextFunction) => {
  try {
    const detailData = await Modul.find({
      deletedAt: { $eq: null },
    });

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

const ModulUsecase = {
  GetList,
};
export default ModulUsecase;
