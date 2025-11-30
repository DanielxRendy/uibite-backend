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
import App from "../../../models/app";
import { sendResponse } from "../../../utils/express";
import { ObjectId } from "../../../utils/mongoose";
import { convertToWebp } from "../../../utils/imageConverter";
import path from "path";

export const Create = async (
  data: {
    name: string;
    category: string;
    subcategory: string;
    platform: "iOS" | "Android" | "Both";
    iconUrl: string;
    description: string;
    downloads: string;
    rating: number;
    tags: string[];
    color: string;
    company: string;
    countries: string[];
    linkPlayStore: string;
    linkAppStore: string;
    linkWebsite: string;
  },
  icon: any,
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
      description,
      downloads,
      rating,
      tags,
      color,
      company,
      countries,
      linkPlayStore,
      linkAppStore,
      linkWebsite,
    } = data;
    const existingName = await App.findOne({
      name: name,
      deletedAt: { $eq: null },
    });
    if (existingName) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ALREADY_EXIST(MODULE_NAME.APP)
      );
    }

    let imagesSlideUrl: string[] = [];
    for (const image of screenshot) {
      if (image) {
        const originalPath = path.join(process.cwd(), image.path);
        const webpPath = await convertToWebp(originalPath);
        const relativePath = webpPath.replace(process.cwd(), "");
        imagesSlideUrl.push(relativePath);
      }
    }

    let icons: string[] = [];
    for (const image of icon) {
      if (image) {
        const originalPath = path.join(process.cwd(), image.path);
        const webpPath = await convertToWebp(originalPath);
        const relativePath = webpPath.replace(process.cwd(), "");
        icons.push(relativePath);
      }
    }
    const existingData = await App.create({
      name,
      category,
      subcategory,
      platform,
      iconUrl,
      description,
      downloads,
      rating,
      tags,
      color,
      company,
      countries,
      linkPlayStore,
      linkAppStore,
      linkWebsite,
      iconFile: icons[0],
      screenshots: imagesSlideUrl,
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
    description: string;
    downloads: string;
    rating: number;
    tags: string[];
    color: string;
    company: string;
    oldScreenshot: string[];
    oldIcon: string;
    countries: string[];
    linkPlayStore: string;
    linkAppStore: string;
    linkWebsite: string;
  },
  icon: any,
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
      oldScreenshot,
      description,
      downloads,
      rating,
      tags,
      color,
      company,
      oldIcon,
      countries,
      linkPlayStore,
      linkAppStore,
      linkWebsite,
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

    const existingName = await App.findOne({
      _id: { $ne: appId },
      name: name,
      deletedAt: { $eq: null },
    });

    if (existingName) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ALREADY_EXIST(MODULE_NAME.APP)
      );
    }

    const imagesUrl: string[] = [];
    if (screenshot) {
      for (const image of screenshot) {
        if (image.path) {
          const originalPath = path.join(process.cwd(), image.path);
          const webpPath = await convertToWebp(originalPath);
          const relativePath = webpPath.replace(process.cwd(), "");
          imagesUrl.push(relativePath);
        }
      }
    }

    const iconsUrl: string[] = [];
    if (icon) {
      for (const image of icon) {
        if (image.path) {
          const originalPath = path.join(process.cwd(), image.path);
          const webpPath = await convertToWebp(originalPath);
          const relativePath = webpPath.replace(process.cwd(), "");
          iconsUrl.push(relativePath);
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

    let fixIcon: string[] = [];
    if (oldIcon) {
      fixIcon = [oldIcon];
    } else {
      fixIcon = [...iconsUrl];
    }
    fixIcon = [...fixIcon];

    existingData.name = name;
    existingData.category = category as any;
    existingData.subcategory = subcategory as any;
    existingData.platform = platform;
    existingData.iconUrl = iconUrl;
    existingData.description = description;
    existingData.downloads = downloads;
    existingData.rating = rating;
    existingData.tags = tags;
    existingData.color = color;
    existingData.linkPlayStore = linkPlayStore;
    existingData.linkAppStore = linkAppStore;
    existingData.linkWebsite = linkWebsite;
    existingData.company = company;
    existingData.countries = countries;
    existingData.screenshots = fixScreenshot;
    existingData.iconFile = fixIcon[0];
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
    })
      .populate("category", "_id name")
      .populate("subcategory", "_id name");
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
    })
      .populate("category", "_id name")
      .populate("subcategory", "_id name");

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
