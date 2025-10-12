import { NextFunction, Request, Response } from "express";
import User from "../../../models/user";
import { MODULE_NAME } from "../../../constant/app";
import {
  ERR_NOT_FOUND,
  SUCCESS_GET_DETAIL,
  SUCCESS_GET_LIST,
} from "../../../constant/message";
import App from "../../../models/app";
import Screen from "../../../models/screen";
import AppLike from "../../../models/appLike";
import { sendResponse } from "../../../utils/express";

const GetById = async (
  req: Request,
  id: string,
  res: Response,
  next: NextFunction
) => {
  try {
    let userId: any = null;
    const token = req.headers["screenboard-token"] || req.headers.authorization;
    const user = await User.findOne({ token: token });
    if (user) {
      userId = user._id;
    }

    const existingData: any = await App.findOne({
      _id: id,
      deletedAt: { $eq: null },
    })
      .populate("category", "_id name")
      .populate("subcategory", "_id name");
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.APP)
      );
    }

    const listScreensByApp = await Screen.find({
      app: existingData._id,
      deletedAt: { $eq: null },
    })
      .populate("modul", "_id name")
      .populate("app", "_id name")
      .populate("category", "_id name");

    // Check if user has liked this app
    let isLiked = false;
    if (userId) {
      const appLike = await AppLike.findOne({
        user: userId,
        app: existingData._id,
        deletedAt: { $eq: null },
      });
      isLiked = !!appLike;
    }

    const result = {
      ...(existingData.toObject?.() ?? existingData),
      screens: listScreensByApp,
      isLiked,
    };

    return sendResponse(
      res,
      200,
      true,
      result,
      SUCCESS_GET_DETAIL(MODULE_NAME.APP)
    );
  } catch (e) {
    next(e);
  }
};

const GetList = async (req: Request, res: Response, next: NextFunction) => {
  try {
    let isUserAuthenticated = false;
    let userId: any = null;
    const token = req.headers["screenboard-token"] || req.headers.authorization;
    const user = await User.findOne({ token: token });
    if (user) {
      isUserAuthenticated = true;
      userId = user._id;
    }

    let listData: any = await App.find({
      deletedAt: { $eq: null },
    })
      .limit(isUserAuthenticated ? 0 : 12)
      .populate("category", "_id name")
      .populate("subcategory", "_id name");

    const result = await Promise.all(
      listData.map(async (d: any) => {
        const listScreensByApp = await Screen.find({
          app: d._id,
          deletedAt: { $eq: null },
        })
          .populate("modul", "_id name")
          .populate("app", "_id name")
          .populate("category", "_id name");

        // Check if user has liked this app
        let isLiked = false;
        if (userId) {
          const appLike = await AppLike.findOne({
            user: userId,
            app: d._id,
            deletedAt: { $eq: null },
          });
          isLiked = !!appLike;
        }

        return {
          ...(d.toObject?.() ?? d),
          screens: listScreensByApp,
          isLiked,
        };
      })
    );

    // );
    return sendResponse(
      res,
      200,
      true,
      result,
      SUCCESS_GET_LIST(MODULE_NAME.APP)
    );
  } catch (e) {
    next(e);
  }
};

const AppUsecase = {
  GetById,
  GetList,
};
export default AppUsecase;
