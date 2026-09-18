import { NextFunction, Request, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import { ERR_NOT_FOUND } from "../../../constant/message";
import AppUsecase from "../../../usecase/Admin/App";
import { sendResponse } from "../../../utils/express";

const Create = async (req: any, res: Response, next: NextFunction) => {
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
      packageName,
    } = req.body;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    await AppUsecase.Create(
      {
        name,
        category,
        subcategory,
        platform,
        iconUrl,
        description,
        downloads,
        rating: rating ? Number(rating) : 0,
        tags: JSON.parse(tags),
        countries: JSON.parse(countries),
        color,
        company,
        linkPlayStore,
        linkAppStore,
        linkWebsite,
        packageName: packageName || null,
      },
      req?.files?.icon ?? [],
      req?.files?.screenshots ?? [],
      userId,
      res,
      next
    );
  } catch (e) {
    next(e);
  }
};

const Update = async (req: any, res: Response, next: NextFunction) => {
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
      oldScreenshot,
      appId,
      oldIcon,
      countries,
      linkPlayStore,
      linkAppStore,
      linkWebsite,
      packageName,
    } = req.body;
    const reqAny: any = req;
    const userId = reqAny.user.userId;
    const oldScreenshotArr = JSON.parse(oldScreenshot);

    await AppUsecase.Update(
      appId,
      {
        name,
        category,
        subcategory,
        platform,
        iconUrl,
        description,
        downloads,
        rating: rating ? Number(rating) : 0,
        tags: JSON.parse(tags),
        countries: JSON.parse(countries),
        color,
        company,
        oldIcon,
        oldScreenshot: oldScreenshotArr,
        linkPlayStore,
        linkAppStore,
        linkWebsite,
        packageName: packageName || null,
      },
      req?.files?.icon ?? [],
      req?.files?.screenshots ?? [],
      userId,
      res,
      next
    );
  } catch (e) {
    next(e);
  }
};

const Delete = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const appId = req.params.appId;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    if (!appId) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.APP)
      );
    }

    await AppUsecase.Delete(appId, userId, res, next);
  } catch (e) {
    next(e);
  }
};

const GetById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const appId = req.params.appId;

    if (!appId) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.APP)
      );
    }

    await AppUsecase.GetById(appId, res, next);
  } catch (e) {
    next(e);
  }
};

const GetList = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await AppUsecase.GetList(res, next);
  } catch (e) {
    next(e);
  }
};

const GetListTable = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await AppUsecase.GetListTable(res, next);
  } catch (e) {
    next(e);
  }
};

const CompareApp = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { appId } = req.params;
    if (!appId) {
      return sendResponse(res, 400, false, null, ERR_NOT_FOUND(MODULE_NAME.APP));
    }
    await AppUsecase.CompareApp(appId, res, next);
  } catch (e) {
    next(e);
  }
};

const UpdateOrder = async (req: any, res: Response, next: NextFunction) => {
  try {
    const { apps } = req.body;
    const userId = req.user.userId;
    await AppUsecase.UpdateOrder({ apps }, userId, res, next);
  } catch (e) {
    next(e);
  }
};

const AppController = {
  Create,
  Update,
  Delete,
  GetById,
  GetList,
  GetListTable,
  CompareApp,
  UpdateOrder,
};

export default AppController;
