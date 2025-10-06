import { NextFunction, Request, Response } from "express";
import {
  userAutGoogleLoginUsecase,
  userAutGoogleSignupUsecase,
  userAuthChekUserLoginUsecase,
  userAuthLoginusecase,
  userAuthLogoutUserusecase,
} from "../../../usecase/User/Auth";

export const userAuthLoginController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { email, password } = req.body;
    if (!(email && password)) {
      return res.status(400).send({
        success: false,
        data: null,
        message: "All data is required",
      });
    }
    await userAuthLoginusecase({ email, password }, res, next);
  } catch (err) {
    next(err);
  }
};

export const userAuthCheckUserLoginController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { token } = req.body;
    if (!token) {
      return res.status(400).send({
        success: false,
        data: null,
        message: "All data is required",
      });
    }
    await userAuthChekUserLoginUsecase(token, res, next);
  } catch (err) {
    next(err);
  }
};

export const userAuthLogoutController = async (
  req: Request | any,
  res: Response,
  next: NextFunction
) => {
  try {
    await userAuthLogoutUserusecase(req.user.userId, res, next);
  } catch (err) {
    next(err);
  }
};

export const userAutGoogleLoginController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { idToken } = req.body;
    if (!idToken) {
      return res.status(400).send({
        success: false,
        data: null,
        message: "All data is required",
      });
    }
    await userAutGoogleLoginUsecase({ idToken }, res, next);
  } catch (err) {
    next(err);
  }
};

export const userAutGoogleSignupController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { idToken } = req.body;
    if (!idToken) {
      return res.status(400).send({
        success: false,
        data: null,
        message: "All data is required",
      });
    }
    await userAutGoogleSignupUsecase({ idToken }, res, next);
  } catch (err) {
    next(err);
  }
};
