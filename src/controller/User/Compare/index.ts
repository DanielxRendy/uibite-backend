import { NextFunction, Request, Response } from "express";
import CompareUsecase from "../../../usecase/User/Compare";

const GetCompare = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await CompareUsecase.GetCompare(req, res, next);
  } catch (e) {
    next(e);
  }
};

const AddToCompare = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await CompareUsecase.AddToCompare(req, res, next);
  } catch (e) {
    next(e);
  }
};

const RemoveFromCompare = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await CompareUsecase.RemoveFromCompare(req, res, next);
  } catch (e) {
    next(e);
  }
};

const ClearCompare = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await CompareUsecase.ClearCompare(req, res, next);
  } catch (e) {
    next(e);
  }
};

const CompareController = {
  GetCompare,
  AddToCompare,
  RemoveFromCompare,
  ClearCompare,
};

export default CompareController;
