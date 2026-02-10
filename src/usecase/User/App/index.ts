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

const GetList = async (
  token: string | string[],
  res: Response,
  next: NextFunction,
  isFigmaPlugin?: boolean
) => {
  try {
    let isUserAuthenticated = false;
    let userId: any = null;
    const user = await User.findOne({ token: token });
    if (user) {
      isUserAuthenticated = true;
      userId = user._id;
    }
    if (isFigmaPlugin) {
      isUserAuthenticated = true;
    }

    let listData: any = await App.find({
      deletedAt: { $eq: null },
    })
      .limit(isUserAuthenticated ? 0 : 12)
      .populate("category", "_id name")
      .populate("subcategory", "_id name");

    // Extract all app IDs for batch queries
    const appIds = listData.map((d: any) => d._id);

    // Batch query: Get all screens for all apps in one query
    // Get 5 screens per app
    const allScreens = await Screen.aggregate([
      {
        $match: {
          app: { $in: appIds },
          deletedAt: { $eq: null },
        },
      },
      {
        $sort: { createdAt: -1 }, // Urutkan sesuai kebutuhan (misal: yang terbaru dulu)
      },
      {
        $group: {
          _id: "$app",
          screens: { $push: "$$ROOT" },
        },
      },
      {
        $project: {
          screens: { $slice: ["$screens", 7] }, // Ambil 5 screen pertama per app
        },
      },
      {
        $unwind: "$screens", // Kembalikan ke format flat
      },
      {
        $replaceRoot: { newRoot: "$screens" }, // Jadikan screens sebagai root document
      },
      {
        $lookup: {
          from: "moduls", // Nama collection untuk modul
          localField: "modul",
          foreignField: "_id",
          as: "modul",
        },
      },
      {
        $lookup: {
          from: "screencategories", // Nama collection untuk category
          localField: "category",
          foreignField: "_id",
          as: "category",
        },
      },
      {
        $unwind: { path: "$modul", preserveNullAndEmptyArrays: true },
      },
      {
        $unwind: { path: "$category", preserveNullAndEmptyArrays: true },
      },
      {
        $project: {
          // Project hanya field yang dibutuhkan
          "modul._id": 1,
          "modul.name": 1,
          "category._id": 1,
          "category.name": 1,
          // Tambahkan field lain dari Screen yang Anda butuhkan
          app: 1,
          name: 1,
          order: 1,
          image: 1,
          description: 1,
          originalName: 1,
        },
      },
    ]);

    console.log("allScreens", JSON.stringify(allScreens[0]));
    // Group screens by app ID for O(1) lookup
    const screensByAppId = allScreens.reduce((acc: any, screen: any) => {
      const appId = screen.app.toString();
      if (!acc[appId]) {
        acc[appId] = [];
      }
      acc[appId].push(screen);
      return acc;
    }, {});

    // Batch query: Get all likes for this user in one query
    let likedAppIds = new Set<string>();
    if (userId) {
      const appLikes = await AppLike.find({
        user: userId,
        app: { $in: appIds },
        deletedAt: { $eq: null },
      }).select("app");

      likedAppIds = new Set(appLikes.map((like: any) => like.app.toString()));
    }

    // Map the results without additional queries
    const result = listData.map((d: any) => {
      const appId = d._id.toString();
      return {
        ...(d.toObject?.() ?? d),
        screens: screensByAppId[appId] || [],
        isLiked: likedAppIds.has(appId),
      };
    });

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

const GetListFavorite = async (
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    // Get all apps that user has liked
    const likedApps = await AppLike.find({
      user: userId,
      deletedAt: { $eq: null },
    }).select("app");

    // Extract app IDs
    const appIds = likedApps.map((like: any) => like.app);

    // If user has no favorites, return empty array
    if (appIds.length === 0) {
      return sendResponse(
        res,
        200,
        true,
        [],
        SUCCESS_GET_LIST(MODULE_NAME.APP)
      );
    }

    // Get the apps details
    let listData: any = await App.find({
      _id: { $in: appIds },
      deletedAt: { $eq: null },
    })
      .populate("category", "_id name")
      .populate("subcategory", "_id name");

    // Batch query: Get all screens for all apps in one query
    // Get 5 screens per app
    const allScreens = await Screen.aggregate([
      {
        $match: {
          app: { $in: appIds },
          deletedAt: { $eq: null },
        },
      },
      {
        $sort: { createdAt: -1 }, // Urutkan sesuai kebutuhan (misal: yang terbaru dulu)
      },
      {
        $group: {
          _id: "$app",
          screens: { $push: "$$ROOT" },
        },
      },
      {
        $project: {
          screens: { $slice: ["$screens", 7] }, // Ambil 5 screen pertama per app
        },
      },
      {
        $unwind: "$screens", // Kembalikan ke format flat
      },
      {
        $replaceRoot: { newRoot: "$screens" }, // Jadikan screens sebagai root document
      },
      {
        $lookup: {
          from: "moduls", // Nama collection untuk modul
          localField: "modul",
          foreignField: "_id",
          as: "modul",
        },
      },
      {
        $lookup: {
          from: "categories", // Nama collection untuk category
          localField: "category",
          foreignField: "_id",
          as: "category",
        },
      },
      {
        $unwind: { path: "$modul", preserveNullAndEmptyArrays: true },
      },
      {
        $unwind: { path: "$category", preserveNullAndEmptyArrays: true },
      },
      {
        $project: {
          // Project hanya field yang dibutuhkan
          "modul._id": 1,
          "modul.name": 1,
          "category._id": 1,
          "category.name": 1,
          // Tambahkan field lain dari Screen yang Anda butuhkan
          app: 1,
          name: 1,
          order: 1,
          image: 1,
          description: 1,
          originalName: 1,
        },
      },
    ]);

    // Group screens by app ID for O(1) lookup
    const screensByAppId = allScreens.reduce((acc: any, screen: any) => {
      const appId = screen.app.toString();
      if (!acc[appId]) {
        acc[appId] = [];
      }
      acc[appId].push(screen);
      return acc;
    }, {});

    // Map the results without additional queries
    const result = listData.map((d: any) => {
      const appId = d._id.toString();
      return {
        ...(d.toObject?.() ?? d),
        screens: screensByAppId[appId] || [],
        isLiked: true, // All apps in this list are liked by the user
      };
    });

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
  GetListFavorite,
};
export default AppUsecase;
