import { Request, Response, NextFunction } from "express";
import Top10ConfigUsecase from "../../../usecase/Admin/Top10Config";

const GetConfig = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await Top10ConfigUsecase.GetConfig(res, next);
  } catch (e) {
    next(e);
  }
};

const UpdateMode = async (req: any, res: Response, next: NextFunction) => {
  try {
    const { mode } = req.body;
    const userId = req.user.userId;
    await Top10ConfigUsecase.UpdateMode(mode, userId, res, next);
  } catch (e) {
    next(e);
  }
};

const UpdateManualApps = async (
  req: any,
  res: Response,
  next: NextFunction
) => {
  try {
    const { appIds } = req.body;
    const userId = req.user.userId;
    await Top10ConfigUsecase.UpdateManualApps(appIds, userId, res, next);
  } catch (e) {
    next(e);
  }
};

const Top10ConfigController = {
  GetConfig,
  UpdateMode,
  UpdateManualApps,
};

export default Top10ConfigController;
