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
import Subcategory from "../../../models/Subcategory";
import { sendResponse } from "../../../utils/express";
import { ObjectId } from "../../../utils/mongoose";

export const Create = async (
  data: {
    name: string;
    categoryId: string;
  },
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const { name, categoryId } = data;

    const existingName = await Subcategory.findOne({
      name: name,
      deletedAt: { $eq: null },
    });
    if (existingName) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ALREADY_EXIST(MODULE_NAME.SUBCATEGORY)
      );
    }

    const existingData = await Subcategory.create({
      name,
      categoryId,
      createdAt: new Date(),
      createdBy: userId,
    });

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_CREATE(MODULE_NAME.SUBCATEGORY)
    );
  } catch (e) {
    next(e);
  }
};

const Update = async (
  subcategoryId: string,
  data: {
    categoryId: string;
    name: string;
  },
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const { name, categoryId } = data;

    const existingData = await Subcategory.findById(subcategoryId);
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.SUBCATEGORY)
      );
    }

    const existingName = await Subcategory.findOne({
      _id: { $ne: subcategoryId },
      name: name,
      deletedAt: { $eq: null },
    });
    if (existingName) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ALREADY_EXIST(MODULE_NAME.SUBCATEGORY)
      );
    }

    existingData.name = name || existingData.name;
    existingData.categoryId = categoryId || (existingData.categoryId as any);
    existingData.updatedAt = new Date();
    existingData.updatedBy = ObjectId(userId);

    await existingData.save();

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_UPDATE(MODULE_NAME.SUBCATEGORY)
    );
  } catch (e) {
    next(e);
  }
};

const Delete = async (
  subcategoryId: string,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const existingData = await Subcategory.findOne({
      _id: subcategoryId,
      deletedAt: { $eq: null },
    });
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.SUBCATEGORY)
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
      SUCCESS_DELETE(MODULE_NAME.SUBCATEGORY)
    );
  } catch (e) {
    next(e);
  }
};

const GetById = async (id: string, res: Response, next: NextFunction) => {
  try {
    const existingData = await Subcategory.findOne({
      _id: id,
      deletedAt: { $eq: null },
    });

    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.SUBCATEGORY)
      );
    }

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_GET_DETAIL(MODULE_NAME.SUBCATEGORY)
    );
  } catch (e) {
    next(e);
  }
};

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
  Create,
  Delete,
  GetById,
  GetList,
  Update,
};
export default SubcategoryUsecase;
