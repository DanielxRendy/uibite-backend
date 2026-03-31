import { NextFunction, Request, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import { ERR_NOT_FOUND } from "../../../constant/message";
import ModulUsecase from "../../../usecase/User/Modul";
import { sendResponse } from "../../../utils/express";

const GetList = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = req.headers["screenboard-token"] || req.headers.authorization;
    const isLogin = !!token;
    await ModulUsecase.GetList(isLogin, res, next);
  } catch (e) {
    next(e);
  }
};

const GetById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const modulId = req.params.modulId;
    if (!modulId) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.MODUL)
      );
    }
    await ModulUsecase.GetById(modulId, res, next);
  } catch (e) {
    next(e);
  }
};

const ModulController = {
  GetList,
  GetById,
};

export default ModulController;
