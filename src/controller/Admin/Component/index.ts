import { NextFunction, Request, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import { ERR_NOT_FOUND } from "../../../constant/message";
import ComponentUsecase from "../../../usecase/Admin/Component";
import { sendResponse } from "../../../utils/express";

const Create = async (req: any, res: Response, next: NextFunction) => {
  try {
    const { name, notes, category, appId } = req.body;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    await ComponentUsecase.Create(
      {
        name,
        notes,
        category,
        appId,
      },
      req?.files?.screens ?? [],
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
    const { name, notes, category, appId, componentId, oldScreens } = req.body;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    await ComponentUsecase.Update(
      componentId,
      {
        name,
        notes,
        category,
        appId,
        oldScreens: JSON.parse(oldScreens),
      },
      req?.files?.screens ?? [],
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
    const componentId = req.params.componentId;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    if (!componentId) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.COMPONENT)
      );
    }

    await ComponentUsecase.Delete(componentId, userId, res, next);
  } catch (e) {
    next(e);
  }
};

const GetById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const componentId = req.params.componentId;

    if (!componentId) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.COMPONENT)
      );
    }

    await ComponentUsecase.GetById(componentId, res, next);
  } catch (e) {
    next(e);
  }
};

const GetList = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { app } = req.query;

    await ComponentUsecase.GetList({ appId: app as string }, res, next);
  } catch (e) {
    next(e);
  }
};

const ComponentController = {
  Create,
  Update,
  Delete,
  GetById,
  GetList,
};

export default ComponentController;
