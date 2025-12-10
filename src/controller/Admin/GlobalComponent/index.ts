import { NextFunction, Request, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import { ERR_NOT_FOUND } from "../../../constant/message";
import GlobalComponentUsecase from "../../../usecase/Admin/GlobalComponent";
import { sendResponse } from "../../../utils/express";

const Create = async (req: any, res: Response, next: NextFunction) => {
  try {
    const { name, description, link, tags, category } = req.body;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    const parsedTags = typeof tags === "string" ? JSON.parse(tags) : tags;

    await GlobalComponentUsecase.Create(
      {
        name,
        description,
        link,
        tags: parsedTags,
        category,
      },
      req?.files?.screenshots ?? [],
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
    const {
      name,
      description,
      link,
      tags,
      globalComponentId,
      oldScreenshots,
      category,
    } = req.body;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    const parsedTags = typeof tags === "string" ? JSON.parse(tags) : tags;
    const parsedOldScreenshots =
      typeof oldScreenshots === "string"
        ? JSON.parse(oldScreenshots)
        : oldScreenshots;

    await GlobalComponentUsecase.Update(
      globalComponentId,
      {
        name,
        description,
        link,
        tags: parsedTags,
        oldScreenshots: parsedOldScreenshots,
        category,
      },
      req?.files?.screenshots ?? [],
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
    const globalComponentId = req.params.globalComponentId;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    if (!globalComponentId) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.GLOBALCOMPONENT)
      );
    }

    await GlobalComponentUsecase.Delete(globalComponentId, userId, res, next);
  } catch (e) {
    next(e);
  }
};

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
  Create,
  Update,
  Delete,
  GetById,
  GetList,
};

export default GlobalComponentController;
