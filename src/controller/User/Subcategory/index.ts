import { NextFunction, Request, Response } from "express";
import SubcategoryUsecase from "../../../usecase/User/Subcategory";

const GetList = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await SubcategoryUsecase.GetList(res, next);
  } catch (e) {
    next(e);
  }
};

const SubcategoryController = {
  GetList,
};

export default SubcategoryController;
