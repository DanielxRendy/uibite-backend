import { NextFunction, Request, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import { ERR_NOT_FOUND } from "../../../constant/message";
import GlobalComponentUsecase from "../../../usecase/User/GlobalComponent";
import { sendResponse } from "../../../utils/express";

const GetById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const globalComponentId = req.params.globalComponentId;

    if (!globalComponentId) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.GLOBALCOMPONENT)
      );
    }

    await GlobalComponentUsecase.GetById(globalComponentId, res, next);
  } catch (e) {
    next(e);
  }
};

const GetList = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await GlobalComponentUsecase.GetList(res, next);
  } catch (e) {
    next(e);
  }
};

const GlobalComponentController = {
  GetById,
  GetList,
};

export default GlobalComponentController;
