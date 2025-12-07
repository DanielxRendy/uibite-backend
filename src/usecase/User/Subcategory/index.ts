import { NextFunction, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import { SUCCESS_GET_LIST } from "../../../constant/message";
import Subcategory from "../../../models/Subcategory";
import { sendResponse } from "../../../utils/express";

const GetList = async (res: Response, next: NextFunction) => {
  try {
    const detailData = await Subcategory.find({
      deletedAt: { $eq: null },
    }).populate("categoryId", "_id name");
    return sendResponse(
      res,
      200,
      true,
      detailData,
      SUCCESS_GET_LIST(MODULE_NAME.SUBCATEGORY)
    );
  } catch (e) {
    next(e);
  }
};

const SubcategoryUsecase = {
  GetList,
};
export default SubcategoryUsecase;
