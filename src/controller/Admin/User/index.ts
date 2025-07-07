import { NextFunction, Request, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import { ERR_NOT_FOUND } from "../../../constant/message";
import UserUsecase from "../../../usecase/User/index";
import { sendResponse } from "../../../utils/express";

const Add = async (req: any, res: Response, next: NextFunction) => {
  try {
    const { username, email, password, userType } = req.body;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    await UserUsecase.Add(
      {
        username,
        email,
        password,
        userType,
      },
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
    const { username, email, password, userType, id } = req.body;

    const reqAny: any = req;
    const userId = reqAny.user.userId;

    await UserUsecase.Update(
      id,
      {
        username,
        email,
        password,
        userType,
      },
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
    const id = req.params.id;
    const reqAny: any = req;
    const userId = reqAny.user.userId;

    if (!id) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.USER)
      );
    }

    await UserUsecase.Delete(id, userId, res, next);
  } catch (e) {
    next(e);
  }
};

const GetById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id;

    if (!id) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.USER)
      );
    }

    await UserUsecase.GetById(id, res, next);
  } catch (e) {
    next(e);
  }
};

const GetList = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { search } = req.query;

    await UserUsecase.GetList(
      {
        search: search as string,
      },
      res,
      next
    );
  } catch (e) {
    next(e);
  }
};

const UserController = {
  Add,
  Update,
  Delete,
  GetById,
  GetList,
};

export default UserController;
