import { NextFunction, Request, Response } from "express";
import AppLikeUsecase from "../../../usecase/User/AppLike";

const LikeApp = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await AppLikeUsecase.LikeApp(req, res, next);
  } catch (e) {
    next(e);
  }
};

const DislikeApp = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await AppLikeUsecase.DislikeApp(req, res, next);
  } catch (e) {
    next(e);
  }
};

const AppLikeController = {
  LikeApp,
  DislikeApp,
};

export default AppLikeController;
