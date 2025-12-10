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
import { sendResponse } from "../../../utils/express";
import { ObjectId } from "../../../utils/mongoose";
import CategoryGlobalComponent from "../../../models/categoryGlobalComponent";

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

    const existingName = await CategoryGlobalComponent.findOne({
      name: name,
      deletedAt: { $eq: null },
    });
    if (existingName) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ALREADY_EXIST(MODULE_NAME.CATEGORYGLOBALCOMPONENT)
      );
    }

    const existingData = await CategoryGlobalComponent.create({
      name,
      createdAt: new Date(),
      createdBy: userId,
    });

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_CREATE(MODULE_NAME.CATEGORYGLOBALCOMPONENT)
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

    const existingData = await CategoryGlobalComponent.findById(categoryId);
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.CATEGORYGLOBALCOMPONENT)
      );
    }

    const existingName = await CategoryGlobalComponent.findOne({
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
        ALREADY_EXIST(MODULE_NAME.CATEGORYGLOBALCOMPONENT)
      );
    }

    existingData.name = name;
    existingData.updatedAt = new Date();
    existingData.updatedBy = ObjectId(userId);

    await existingData.save();

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_UPDATE(MODULE_NAME.CATEGORYGLOBALCOMPONENT)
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
    const existingData = await CategoryGlobalComponent.findOne({
      _id: categoryId,
      deletedAt: { $eq: null },
    });
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.CATEGORYGLOBALCOMPONENT)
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
      SUCCESS_DELETE(MODULE_NAME.CATEGORYGLOBALCOMPONENT)
    );
  } catch (e) {
    next(e);
  }
};

const GetById = async (id: string, res: Response, next: NextFunction) => {
  try {
    const existingData = await CategoryGlobalComponent.findOne({
      _id: id,
      deletedAt: { $eq: null },
    });

    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.CATEGORYGLOBALCOMPONENT)
      );
    }

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_GET_DETAIL(MODULE_NAME.CATEGORYGLOBALCOMPONENT)
    );
  } catch (e) {
    next(e);
  }
};

const GetList = async (res: Response, next: NextFunction) => {
  try {
    const detailData = await CategoryGlobalComponent.find({
      deletedAt: { $eq: null },
    });

    return sendResponse(
      res,
      200,
      true,
      detailData,
      SUCCESS_GET_LIST(MODULE_NAME.CATEGORYGLOBALCOMPONENT)
    );
  } catch (e) {
    next(e);
  }
};

const CategoryGlobalComponentUsecase = {
  Create,
  Delete,
  GetById,
  GetList,
  Update,
};
export default CategoryGlobalComponentUsecase;
