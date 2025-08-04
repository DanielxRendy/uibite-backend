import { NextFunction, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import {
  ALREADY_EXIST,
  ERR_NOT_FOUND,
  SUCCESS_CREATE,
  SUCCESS_DELETE,
  SUCCESS_GET_DETAIL,
  SUCCESS_GET_LIST,
  SUCCESS_UPDATE,
} from "../../../constant/message";
import ScreenCategory from "../../../models/screenCategory";
import { sendResponse } from "../../../utils/express";
import { ObjectId } from "../../../utils/mongoose";

export const Create = async (
  data: {
    name: string;
  },
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const { name } = data;

    const existingName = await ScreenCategory.findOne({
      name: name,
      deletedAt: { $eq: null },
    });
    if (existingName) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ALREADY_EXIST(MODULE_NAME.SCREENCATEGORY)
      );
    }

    const existingData = await ScreenCategory.create({
      name,
      createdAt: new Date(),
      createdBy: userId,
    });

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_CREATE(MODULE_NAME.SCREENCATEGORY)
    );
  } catch (e) {
    next(e);
  }
};

const Update = async (
  categoryId: string,
  data: {
    name: string;
  },
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const { name } = data;

    const existingData = await ScreenCategory.findById(categoryId);
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.SCREENCATEGORY)
      );
    }

    const existingName = await ScreenCategory.findOne({
      _id: { $ne: categoryId },
      name: name,
      deletedAt: { $eq: null },
    });

    if (existingName) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ALREADY_EXIST(MODULE_NAME.SCREENCATEGORY)
      );
    }

    existingData.name = name || existingData.name;
    existingData.updatedAt = new Date();
    existingData.updatedBy = ObjectId(userId);

    await existingData.save();

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_UPDATE(MODULE_NAME.SCREENCATEGORY)
    );
  } catch (e) {
    next(e);
  }
};

const Delete = async (
  categoryId: string,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const existingData = await ScreenCategory.findOne({
      _id: categoryId,
      deletedAt: { $eq: null },
    });
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.SCREENCATEGORY)
      );
    }

    existingData.deletedAt = new Date();
    existingData.deletedBy = ObjectId(userId);
    await existingData.save();
    return sendResponse(
      res,
      200,
      true,
      null,
      SUCCESS_DELETE(MODULE_NAME.SCREENCATEGORY)
    );
  } catch (e) {
    next(e);
  }
};

const GetById = async (id: string, res: Response, next: NextFunction) => {
  try {
    const existingData = await ScreenCategory.findOne({
      _id: id,
      deletedAt: { $eq: null },
    });

    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.SCREENCATEGORY)
      );
    }

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_GET_DETAIL(MODULE_NAME.SCREENCATEGORY)
    );
  } catch (e) {
    next(e);
  }
};

const GetList = async (res: Response, next: NextFunction) => {
  try {
    const detailData = await ScreenCategory.find({
      deletedAt: { $eq: null },
    });

    return sendResponse(
      res,
      200,
      true,
      detailData,
      SUCCESS_GET_LIST(MODULE_NAME.SCREENCATEGORY)
    );
  } catch (e) {
    next(e);
  }
};

const ScreenCategoryUsecase = {
  Create,
  Delete,
  GetById,
  GetList,
  Update,
};
export default ScreenCategoryUsecase;
