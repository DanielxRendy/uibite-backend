import { NextFunction, Request, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import { ERR_NOT_FOUND } from "../../../constant/message";
import ScreenUsecase from "../../../usecase/Admin/Screen";
import { sendResponse } from "../../../utils/express";

const Create = async (req: any, res: Response, next: NextFunction) => {
  try {
    const { app, name, category, description, modul, tags, uiPatterns } = req.body;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    await ScreenUsecase.Create(
      {
        app,
        name,
        category,
        description,
        modul,
        tags: JSON.parse(tags),
        uiPatterns: uiPatterns ? JSON.parse(uiPatterns) : [],
      },
      req.file,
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
      app,
      name,
      category,
      isImageChange,
      description,
      screenId,
      modul,
      tags,
      uiPatterns,
    } = req.body;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    await ScreenUsecase.Update(
      screenId,
      {
        app,
        name,
        category,
        description,
        modul,
        isImageChange: isImageChange === "true" ? true : false,
        tags: JSON.parse(tags),
        uiPatterns: uiPatterns ? JSON.parse(uiPatterns) : [],
      },
      req.file,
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
    const screenId = req.params.screenId;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    if (!screenId) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.SCREEN)
      );
    }

    await ScreenUsecase.Delete(screenId, userId, res, next);
  } catch (e) {
    next(e);
  }
};

const GetById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const screenId = req.params.screenId;

    if (!screenId) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.SCREEN)
      );
    }

    await ScreenUsecase.GetById(screenId, res, next);
  } catch (e) {
    next(e);
  }
};

const GetList = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { app } = req.query;

    await ScreenUsecase.GetList({ appId: app as string }, res, next);
  } catch (e) {
    next(e);
  }
};

const BulkUpload = async (req: any, res: Response, next: NextFunction) => {
  try {
    const { app, category, modul, filesName, tags, description, uiPatterns } = req.body;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    await ScreenUsecase.BulkUpload(
      {
        app,
        category,
        modul,
        filesName: JSON.parse(filesName),
        tags: JSON.parse(tags),
        description,
        uiPatterns: uiPatterns ? JSON.parse(uiPatterns) : [],
      },
      req?.files?.screens ?? [],
      userId,
      res,
      next
    );
  } catch (e) {
    next(e);
  }
};

const UpdateOrder = async (req: any, res: Response, next: NextFunction) => {
  try {
    const { screens } = req.body;
    const reqAny: any = req;
    const userId = reqAny.user.userId;
    await ScreenUsecase.UpdateOrder({ screens }, userId, res, next);
  } catch (e) {
    next(e);
  }
};
const AnalyzeScreen = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { screenId } = req.params;
    if (!screenId) {
      return sendResponse(res, 400, false, null, ERR_NOT_FOUND(MODULE_NAME.SCREEN));
    }
    await ScreenUsecase.AnalyzeScreen(screenId, res, next);
  } catch (e) {
    next(e);
  }
};

const ImportAppium = async (req: any, res: Response, next: NextFunction) => {
  try {
    const { manifest } = req.body;
    const userId = req.user.userId;
    const imageFiles: Express.Multer.File[] = req?.files?.images ?? [];

    if (!manifest) {
      return sendResponse(res, 400, false, null, "Field manifest wajib diisi");
    }

    await ScreenUsecase.ImportAppium(manifest, imageFiles, userId, res, next);
  } catch (e) {
    next(e);
  }
};

const ScreenController = {
  Create,
  Update,
  Delete,
  GetById,
  GetList,
  BulkUpload,
  UpdateOrder,
  AnalyzeScreen,
  ImportAppium,
};

export default ScreenController;
