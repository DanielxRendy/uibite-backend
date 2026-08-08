import { NextFunction, Request, Response } from "express";
import AiUsageUsecase from "../../../usecase/Admin/AiUsage";

const GetStats = async (req: Request, res: Response, next: NextFunction) => {
  return AiUsageUsecase.GetStats(req, res, next);
};

const AiUsageController = { GetStats };
export default AiUsageController;
