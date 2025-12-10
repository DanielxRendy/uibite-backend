import { NextFunction, Request, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import { ERR_NOT_FOUND } from "../../../constant/message";
import CategoryGlobalComponentUsecase from "../../../usecase/Admin/CategoryGlobalComponent";
import { sendResponse } from "../../../utils/express";

const Create = async (req: any, res: Response, next: NextFunction) => {
  try {
    const { name } = req.body;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    await CategoryGlobalComponentUsecase.Create(
      {
        name,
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
    const { name, id } = req.body;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    await CategoryGlobalComponentUsecase.Update(
      id,
      {
        name,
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
    const categoryId = req.params.categoryId;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    if (!categoryId) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.CATEGORYGLOBALCOMPONENT)
      );
    }

    await CategoryGlobalComponentUsecase.Delete(categoryId, userId, res, next);
  } catch (e) {
    next(e);
  }
};

const GetById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const categoryId = req.params.categoryId;

    if (!categoryId) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.CATEGORYGLOBALCOMPONENT)
      );
    }

    await CategoryGlobalComponentUsecase.GetById(categoryId, res, next);
  } catch (e) {
    next(e);
  }
};

const GetList = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await CategoryGlobalComponentUsecase.GetList(res, next);
  } catch (e) {
    next(e);
  }
};

const CategoryGlobalComponentController = {
  Create,
  Update,
  Delete,
  GetById,
  GetList,
};

export default CategoryGlobalComponentController;
