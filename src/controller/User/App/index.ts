import { NextFunction, Request, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import { ERR_NOT_FOUND } from "../../../constant/message";
import AppUsecase from "../../../usecase/User/App";
import { sendResponse } from "../../../utils/express";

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

    await AppUsecase.GetById(req, appId, res, next);
  } catch (e) {
    next(e);
  }
};

const GetList = async (req: Request, res: Response, next: NextFunction) => {
  const { category, subcategory, market, sort, sortBy, pageSize, page } =
    req.query;
  const token = req.headers["screenboard-token"] || req.headers.authorization;
  try {
    await AppUsecase.GetList(token, res, next);
  } catch (e) {
    next(e);
  }
};

const GetListFavorite = async (req: any, res: Response, next: NextFunction) => {
  try {
    const userId = req.user.userId;

    await AppUsecase.GetListFavorite(userId, res, next);
  } catch (e) {
    next(e);
  }
};

const GetListFigmaPlugin = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const token = req.headers["screenboard-token"] || req.headers.authorization;
  try {
    await AppUsecase.GetList(token, res, next, true);
  } catch (e) {
    next(e);
  }
};

const TrackView = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { appId } = req.params;
    await AppUsecase.TrackView(appId, res, next);
  } catch (e) {
    next(e);
  }
};

const GetTop10Month = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await AppUsecase.GetTop10Month(res, next);
  } catch (e) {
    next(e);
  }
};

const AppController = {
  GetById,
  GetList,
  GetListFavorite,
  GetListFigmaPlugin,
  TrackView,
  GetTop10Month,
};

export default AppController;
