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
import GlobalComponent from "../../../models/globalComponent";

import { sendResponse } from "../../../utils/express";
import { ObjectId } from "../../../utils/mongoose";
import { convertToWebp } from "../../../utils/imageConverter";
import path from "path";
import { IScreenshot } from "../../../interface/IGlobalComponent";

export const Create = async (
  data: {
    name: string;
    description: string;
    link: string;
    tags: string[];
    category: string;
  },
  screenshots: any,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const { name, description, link, tags, category } = data;
    const tempScreenshots: IScreenshot[] = [];
    for (const image of screenshots) {
      if (image) {
        const originalPath = path.join(process.cwd(), image.path);
        const webpPath = await convertToWebp(originalPath);
        const relativePath = webpPath.replace(process.cwd(), "");
        tempScreenshots.push({
          filePath: relativePath,
          fileName: image?.originalname ?? image?.filename ?? "",
        });
      }
    }

    const existingData = await GlobalComponent.create({
      name,
      description,
      link,
      tags,
      category,
      screenshots: tempScreenshots,
      createdAt: new Date(),
      createdBy: userId,
    });

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_CREATE(MODULE_NAME.GLOBALCOMPONENT)
    );
  } catch (e) {
    next(e);
  }
};

const Update = async (
  globalComponentId: string,
  data: {
    name: string;
    description: string;
    link: string;
    tags: string[];
    oldScreenshots: IScreenshot[];
    category: string;
  },
  screenshots: any,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const { name, description, link, tags, oldScreenshots, category } = data;

    const existingData = await GlobalComponent.findById(globalComponentId);
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.GLOBALCOMPONENT)
      );
    }

    let tempScreenshots: IScreenshot[] = [];
    for (const image of screenshots) {
      if (image) {
        const originalPath = path.join(process.cwd(), image.path);
        const webpPath = await convertToWebp(originalPath);
        const relativePath = webpPath.replace(process.cwd(), "");
        tempScreenshots.push({
          filePath: relativePath,
          fileName: image?.originalname ?? image?.filename ?? "",
        });
      }
    }
    tempScreenshots = [...tempScreenshots, ...oldScreenshots];

    existingData.name = name;
    existingData.description = description;
    existingData.link = link;
    existingData.tags = tags;
    existingData.category = ObjectId(category);
    existingData.updatedAt = new Date();
    existingData.updatedBy = ObjectId(userId);
    existingData.screenshots = tempScreenshots;

    await existingData.save();

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_UPDATE(MODULE_NAME.GLOBALCOMPONENT)
    );
  } catch (e) {
    next(e);
  }
};

const Delete = async (
  globalComponentId: string,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const existingData = await GlobalComponent.findOne({
      _id: globalComponentId,
      deletedAt: { $eq: null },
    });
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.GLOBALCOMPONENT)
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
      SUCCESS_DELETE(MODULE_NAME.GLOBALCOMPONENT)
    );
  } catch (e) {
    next(e);
  }
};

const GetById = async (id: string, res: Response, next: NextFunction) => {
  try {
    const existingData = await GlobalComponent.findOne({
      _id: id,
      deletedAt: { $eq: null },
    }).populate("category", "_id name");

    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.GLOBALCOMPONENT)
      );
    }

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_GET_DETAIL(MODULE_NAME.GLOBALCOMPONENT)
    );
  } catch (e) {
    next(e);
  }
};

const GetList = async (res: Response, next: NextFunction) => {
  try {
    const detailData = await GlobalComponent.find({
      deletedAt: { $eq: null },
    }).populate("category", "_id name");

    return sendResponse(
      res,
      200,
      true,
      detailData,
      SUCCESS_GET_LIST(MODULE_NAME.GLOBALCOMPONENT)
    );
  } catch (e) {
    next(e);
  }
};

const GlobalComponentUsecase = {
  Create,
  Delete,
  GetById,
  GetList,
  Update,
};

export default GlobalComponentUsecase;
