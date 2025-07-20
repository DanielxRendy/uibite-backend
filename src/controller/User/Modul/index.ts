import { NextFunction, Request, Response } from "express";
import ModulUsecase from "../../../usecase/User/Modul";

const GetList = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await ModulUsecase.GetList(res, next);
  } catch (e) {
    next(e);
  }
};

const ModulController = {
  GetList,
};

export default ModulController;
