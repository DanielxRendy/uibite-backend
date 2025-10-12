import { NextFunction, Request, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import { ERR_NOT_FOUND } from "../../../constant/message";
import AppUsecase from "../../../usecase/User/App";
import { sendResponse } from "../../../utils/express";

const GetById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const appId = req.params.appId;

    if (!appId) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.APP)
      );
    }

    await AppUsecase.GetById(req, appId, res, next);
  } catch (e) {
    next(e);
  }
};

const GetList = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await AppUsecase.GetList(req, res, next);
  } catch (e) {
    next(e);
  }
};

const AppController = {
  GetById,
  GetList,
};

export default AppController;
