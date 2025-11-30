import { NextFunction, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import {
  ERR_NOT_FOUND,
  SUCCESS_CREATE,
  SUCCESS_DELETE,
  SUCCESS_GET_DETAIL,
  SUCCESS_GET_LIST,
  SUCCESS_UPDATE,
} from "../../../constant/message";
import Component from "../../../models/component";

import { sendResponse } from "../../../utils/express";
import { ObjectId } from "../../../utils/mongoose";
import { convertToWebp } from "../../../utils/imageConverter";
import path from "path";

export const Create = async (
  data: {
    name: string;
    notes: string;
    category: string;
    appId: string;
  },
  screens: any,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const { name, notes, category, appId } = data;
    const tempScreens: string[] = [];
    for (const image of screens) {
      if (image) {
        const originalPath = path.join(process.cwd(), image.path);
        const webpPath = await convertToWebp(originalPath);
        const relativePath = webpPath.replace(process.cwd(), "");
        tempScreens.push(relativePath);
      }
    }

    const existingData = await Component.create({
      name,
      notes,
      category,
      appId,
      screens: tempScreens,
      createdAt: new Date(),
      createdBy: userId,
    });

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_CREATE(MODULE_NAME.COMPONENT)
    );
  } catch (e) {
    next(e);
  }
};

const Update = async (
  componentId: string,
  data: {
    name: string;
    notes: string;
    category: string;
    appId: string;
    oldScreens: string[];
  },
  screens: any,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const { name, notes, category, appId, oldScreens } = data;

    const existingData = await Component.findById(componentId);
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.COMPONENT)
      );
    }

    let tempScreens: string[] = [];
    for (const image of screens) {
      if (image) {
        const originalPath = path.join(process.cwd(), image.path);
        const webpPath = await convertToWebp(originalPath);
        const relativePath = webpPath.replace(process.cwd(), "");
        tempScreens.push(relativePath);
      }
    }
    tempScreens = [...tempScreens, ...oldScreens];

    existingData.name = name;
    existingData.notes = notes;
    existingData.appId = appId as any;
    existingData.category = category as any;
    existingData.updatedAt = new Date();
    existingData.updatedBy = ObjectId(userId);
    existingData.screens = tempScreens;

    await existingData.save();

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_UPDATE(MODULE_NAME.COMPONENT)
    );
  } catch (e) {
    next(e);
  }
};

const Delete = async (
  componentId: string,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const existingData = await Component.findOne({
      _id: componentId,
      deletedAt: { $eq: null },
    });
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.COMPONENT)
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
      SUCCESS_DELETE(MODULE_NAME.COMPONENT)
    );
  } catch (e) {
    next(e);
  }
};

const GetById = async (id: string, res: Response, next: NextFunction) => {
  try {
    const existingData = await Component.findOne({
      _id: id,
      deletedAt: { $eq: null },
    });

    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.COMPONENT)
      );
    }

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_GET_DETAIL(MODULE_NAME.COMPONENT)
    );
  } catch (e) {
    next(e);
  }
};

const GetList = async (
  filters: {
    appId: String;
  },
  res: Response,
  next: NextFunction
) => {
  try {
    const searchQuery = filters.appId
      ? {
          appId: filters.appId,
        }
      : {};

    const detailData = await Component.find({
      ...searchQuery,
      deletedAt: { $eq: null },
    });

    return sendResponse(
      res,
      200,
      true,
      detailData,
      SUCCESS_GET_LIST(MODULE_NAME.COMPONENT)
    );
  } catch (e) {
    next(e);
  }
};

const ComponentUsecase = {
  Create,
  Delete,
  GetById,
  GetList,
  Update,
};

export default ComponentUsecase;
