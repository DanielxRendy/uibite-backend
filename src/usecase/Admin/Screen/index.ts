import { NextFunction, Response } from "express";
import { sanitizeFilename } from "../../../utils/string";
import { MODULE_NAME } from "../../../constant/app";
import {
  ERR_NOT_FOUND,
  SUCCESS_CREATE,
  SUCCESS_DELETE,
  SUCCESS_GET_DETAIL,
  SUCCESS_GET_LIST,
  SUCCESS_UPDATE,
} from "../../../constant/message";
import Modul from "../../../models/modul";
import Screen from "../../../models/screen";
import ScreenCategory from "../../../models/screenCategory";
import { sendResponse } from "../../../utils/express";
import { ObjectId } from "../../../utils/mongoose";

export const Create = async (
  data: {
    app: string;
    name: string;
    category: string;
    description: string;
    modul: string;
  },
  image: any,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const { app, name, category, description, modul } = data;
    console.log(JSON.stringify(image));
    let imagePath = "";
    if (image) {
      imagePath = `/${image.path}`;
    }

    const existingData = await Screen.create({
      app,
      name,
      category,
      description,
      modul,
      originalName: image?.originalname
        ? sanitizeFilename(image.originalname)
        : "",
      image: imagePath,
      createdAt: new Date(),
      createdBy: userId,
    });

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_CREATE(MODULE_NAME.SCREEN)
    );
  } catch (e) {
    next(e);
  }
};

const Update = async (
  screenId: string,
  data: {
    app: string;
    name: string;
    category: string;
    description: string;
    modul: string;
    isImageChange: boolean;
  },
  image: any,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const { app, name, category, description, modul, isImageChange } = data;

    const existingData = await Screen.findById(screenId);
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.SCREEN)
      );
    }

    let imagePath = existingData.image;
    if (image) {
      imagePath = `/${image.path}`;
    } else {
      if (isImageChange) {
        imagePath = "";
      }
    }

    existingData.app = app || (null as any);
    existingData.modul = modul || (null as any);
    existingData.name = name || existingData.name;
    existingData.category = category || (existingData.category as any);
    existingData.image = imagePath;
    existingData.originalName = image?.originalname
      ? sanitizeFilename(image.originalname)
      : existingData.originalName;
    existingData.description = description || existingData.description;
    existingData.updatedAt = new Date();
    existingData.updatedBy = ObjectId(userId);

    await existingData.save();

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_UPDATE(MODULE_NAME.SCREEN)
    );
  } catch (e) {
    next(e);
  }
};

const Delete = async (
  screenId: string,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const existingData = await Screen.findOne({
      _id: screenId,
      deletedAt: { $eq: null },
    });
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.SCREEN)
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
      SUCCESS_DELETE(MODULE_NAME.SCREEN)
    );
  } catch (e) {
    next(e);
  }
};

const GetById = async (id: string, res: Response, next: NextFunction) => {
  try {
    const existingData = await Screen.findOne({
      _id: id,
      deletedAt: { $eq: null },
    });

    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.SCREEN)
      );
    }

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_GET_DETAIL(MODULE_NAME.SCREEN)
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
          app: filters.appId,
        }
      : {};

    const detailData = await Screen.find({
      ...searchQuery,
      deletedAt: { $eq: null },
    });

    return sendResponse(
      res,
      200,
      true,
      detailData,
      SUCCESS_GET_LIST(MODULE_NAME.SCREEN)
    );
  } catch (e) {
    next(e);
  }
};

export const BulkUpload = async (
  data: {
    app: string;
    category: string;
    modul: string;
  },
  screens: any,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const { app, category, modul } = data;

    const existingModul = await Modul.findById(modul);
    if (!existingModul) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.MODUL)
      );
    }
    const categoryData = await ScreenCategory.findOne({
      _id: category,
      deletedAt: { $eq: null },
    });

    let i = 0;
    for (const image of screens) {
      if (image) {
        await Screen.create({
          app,
          category,
          modul,
          originalName: image?.originalname
            ? sanitizeFilename(image.originalname)
            : "",
          name: `Modul ${existingModul.name} - category ${
            categoryData?.name ?? "-"
          } - ${i + 1}`,
          image: `/${image.path}`,
          createdAt: new Date(),
          createdBy: userId,
        });
        i++;
      }
    }

    return sendResponse(res, 200, true, null, SUCCESS_CREATE(MODULE_NAME.APP));
  } catch (e) {
    next(e);
  }
};

const ScreenUsecase = {
  Create,
  Delete,
  GetById,
  GetList,
  Update,
  BulkUpload,
};
export default ScreenUsecase;
