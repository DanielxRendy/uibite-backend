import { NextFunction, Request, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import { ERR_NOT_FOUND } from "../../../constant/message";
import SubcategoryUsecase from "../../../usecase/Admin/Subcategory";
import { sendResponse } from "../../../utils/express";

const Create = async (req: any, res: Response, next: NextFunction) => {
  try {
    const { name, categoryId } = req.body;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    await SubcategoryUsecase.Create(
      {
        name,
        categoryId,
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
    const { name, subcategoryId, categoryId } = req.body;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    await SubcategoryUsecase.Update(
      subcategoryId,
      {
        name,
        categoryId,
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
    const subcategoryId = req.params.subcategoryId;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    if (!subcategoryId) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.SUBCATEGORY)
      );
    }

    await SubcategoryUsecase.Delete(subcategoryId, userId, res, next);
  } catch (e) {
    next(e);
  }
};

const GetById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const subcategoryId = req.params.subcategoryId;

    if (!subcategoryId) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.SUBCATEGORY)
      );
    }

    await SubcategoryUsecase.GetById(subcategoryId, res, next);
  } catch (e) {
    next(e);
  }
};

const GetList = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await SubcategoryUsecase.GetList(res, next);
  } catch (e) {
    next(e);
  }
};

const SubcategoryController = {
  Create,
  Update,
  Delete,
  GetById,
  GetList,
};

export default SubcategoryController;
