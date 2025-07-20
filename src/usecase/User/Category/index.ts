import { NextFunction, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import { SUCCESS_GET_LIST } from "../../../constant/message";
import Category from "../../../models/category";
import { sendResponse } from "../../../utils/express";

const GetList = async (res: Response, next: NextFunction) => {
  try {
    const detailData = await Category.find({
      deletedAt: { $eq: null },
    });

    return sendResponse(
      res,
      200,
      true,
      detailData,
      SUCCESS_GET_LIST(MODULE_NAME.CATEGORY)
    );
  } catch (e) {
    next(e);
  }
};

const CategoryUsecase = {
  GetList,
};
export default CategoryUsecase;
