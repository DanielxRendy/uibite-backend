import { NextFunction, Request, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import { ERR_NOT_FOUND } from "../../../constant/message";
import ScreenUsecase from "../../../usecase/User/Screen";
import { sendResponse } from "../../../utils/express";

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

const Download = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // Disable caching for download endpoint
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");

    await ScreenUsecase.Download(req, res, next);
  } catch (e) {
    console.error("Download controller error:", e);
    next(e);
  }
};

const GetAiAnalysis = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { screenId } = req.params;
    if (!screenId) {
      return sendResponse(res, 400, false, null, ERR_NOT_FOUND(MODULE_NAME.SCREEN));
    }
    await ScreenUsecase.GetAiAnalysis(screenId, res, next);
  } catch (e) {
    next(e);
  }
};

const ScreenController = {
  GetById,
  GetList,
  Download,
  GetAiAnalysis,
};

export default ScreenController;
