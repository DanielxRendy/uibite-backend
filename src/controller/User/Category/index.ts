import { NextFunction, Request, Response } from "express";
import CategoryUsecase from "../../../usecase/User/Category";

const GetList = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await CategoryUsecase.GetList(res, next);
  } catch (e) {
    next(e);
  }
};

const CategoryController = {
  GetList,
};

export default CategoryController;
