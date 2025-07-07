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
import App from "../../../models/app";
import { sendResponse } from "../../../utils/express";
import { ObjectId } from "../../../utils/mongoose";

export const Create = async (
  data: {
    name: string;
    category: string;
    subcategory: string;
    platform: "iOS" | "Android" | "Both";
    iconUrl: string;
    screenshots: string[];
    description: string;
    downloads: string;
    rating: number;
    tags: string[];
    color: string;
    company: string;
  },
  screenshot: any,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const {
      name,
      category,
      subcategory,
      platform,
      iconUrl,
      screenshots,
      description,
      downloads,
      rating,
      tags,
      color,
      company,
    } = data;

    let imagesSlideUrl: string[] = [];
    for (const image of screenshot) {
      if (image) {
        imagesSlideUrl.push(`/${image.path}`);
      }
    }

    const existingData = await App.create({
      name,
      category,
      subcategory,
      platform,
      iconUrl,
      screenshots,
      description,
      downloads,
      rating,
      tags,
      color,
      company,
      screenshot: imagesSlideUrl,
      createdAt: new Date(),
      createdBy: userId,
    });

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_CREATE(MODULE_NAME.APP)
    );
  } catch (e) {
    next(e);
  }
};

const Update = async (
  appId: string,
  data: {
    name: string;
    category: string;
    subcategory: string;
    platform: "iOS" | "Android" | "Both";
    iconUrl: string;
    screenshots: string[];
    description: string;
    downloads: string;
    rating: number;
    tags: string[];
    color: string;
    company: string;
    oldScreenshot: string[];
  },
  screenshot: any,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const {
      name,
      category,
      subcategory,
      platform,
      iconUrl,
      screenshots,
      oldScreenshot,
      description,
      downloads,
      rating,
      tags,
      color,
      company,
    } = data;

    const existingData = await App.findById(appId);
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.APP)
      );
    }

    const imagesUrl: string[] = [];
    if (screenshot) {
      for (const image of screenshot) {
        if (image.path) {
          imagesUrl.push(`/${image.path}`);
        }
      }
    }

    let fixScreenshot: string[] = [];
    if (oldScreenshot) {
      fixScreenshot = oldScreenshot;
    } else {
      fixScreenshot = [...existingData.screenshots];
    }
    fixScreenshot = [...fixScreenshot, ...imagesUrl];

    existingData.name = name || existingData.name;
    existingData.category = category || existingData.category;
    existingData.subcategory = subcategory || existingData.subcategory;
    existingData.platform = platform || existingData.platform;
    existingData.iconUrl = iconUrl || existingData.iconUrl;
    existingData.description = description || existingData.description;
    existingData.downloads = downloads || existingData.downloads;
    existingData.rating = rating || existingData.rating;
    existingData.tags = tags || existingData.tags;
    existingData.color = color || existingData.color;
    existingData.company = company || existingData.company;
    existingData.screenshots = fixScreenshot;
    existingData.updatedAt = new Date();
    existingData.updatedBy = ObjectId(userId);

    await existingData.save();

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_UPDATE(MODULE_NAME.APP)
    );
  } catch (e) {
    next(e);
  }
};

const Delete = async (
  appId: string,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const existingData = await App.findOne({
      _id: appId,
      deletedAt: { $eq: null },
    });
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.APP)
      );
    }

    existingData.deletedAt = new Date();
    existingData.deletedBy = ObjectId(userId);
    await existingData.save();
    return sendResponse(res, 200, true, null, SUCCESS_DELETE(MODULE_NAME.APP));
  } catch (e) {
    next(e);
  }
};

const GetById = async (id: string, res: Response, next: NextFunction) => {
  try {
    const existingData = await App.findOne({
      _id: id,
      deletedAt: { $eq: null },
    });

    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.APP)
      );
    }

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_GET_DETAIL(MODULE_NAME.APP)
    );
  } catch (e) {
    next(e);
  }
};

const GetList = async (res: Response, next: NextFunction) => {
  try {
    const detailData = await App.find({
      deletedAt: { $eq: null },
    });

    return sendResponse(
      res,
      200,
      true,
      detailData,
      SUCCESS_GET_LIST(MODULE_NAME.APP)
    );
  } catch (e) {
    next(e);
  }
};

const AppUsecase = {
  Create,
  Delete,
  GetById,
  GetList,
  Update,
};
export default AppUsecase;
