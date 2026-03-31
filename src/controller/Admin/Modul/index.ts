import { NextFunction, Request, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import { ERR_NOT_FOUND } from "../../../constant/message";
import ModulUsecase from "../../../usecase/Admin/Modul";
import { sendResponse } from "../../../utils/express";

const Create = async (req: any, res: Response, next: NextFunction) => {
  try {
    const { name, description } = req.body;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    await ModulUsecase.Create(
      {
        name,
        description,
      },
      userId,
      res,
      next
    );
  } catch (e) {
    next(e);
  }
};

const Update = async (req: any, res: Response, next: NextFunction) => {
  try {
    const { name, description, modulId } = req.body;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    await ModulUsecase.Update(
      modulId,
      {
        name,
        description,
      },
      userId,
      res,
      next
    );
  } catch (e) {
    next(e);
  }
};

const Delete = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const modulId = req.params.modulId;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    if (!modulId) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.MODUL)
      );
    }

    await ModulUsecase.Delete(modulId, userId, res, next);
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

const GetList = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { app } = req.query;

    await ModulUsecase.GetList(res, next);
  } catch (e) {
    next(e);
  }
};

const ModulController = {
  Create,
  Update,
  Delete,
  GetById,
  GetList,
};

export default ModulController;
