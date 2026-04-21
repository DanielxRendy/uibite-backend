import { NextFunction, Response } from "express";
import { Types } from "mongoose";
import { MODULE_NAME } from "../../../constant/app";
import {
  ERR_NOT_FOUND,
  SUCCESS_GET_DETAIL,
  SUCCESS_GET_LIST,
} from "../../../constant/message";
import Modul from "../../../models/modul";
import Screen from "../../../models/screen";
import { sendResponse } from "../../../utils/express";

const GUEST_LIMIT = 6;

const GetList = async (
  isLogin: boolean,
  res: Response,
  next: NextFunction
) => {
  try {
    const query = Modul.find({ deletedAt: { $eq: null } });
    if (!isLogin) {
      query.limit(GUEST_LIMIT);
    }
    const detailData = await query.exec();

    return sendResponse(
      res,
      200,
      true,
      detailData,
      SUCCESS_GET_LIST(MODULE_NAME.MODUL)
    );
  } catch (e) {
    next(e);
  }
};

const GetById = async (
  modulId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const modulObjId = new Types.ObjectId(modulId);

    // Fetch modul info and screens in parallel
    const [modul, apps] = await Promise.all([
      Modul.findOne({ _id: modulObjId, deletedAt: null })
        .select("_id name description")
        .lean(),

      Screen.aggregate([
        // 1. Match only screens for this module that are not deleted
        {
          $match: {
            modul: modulObjId,
            deletedAt: null,
          },
        },
        { $sort: { order: 1 } },

        // 2. Join app data — single lookup replaces nested populate
        {
          $lookup: {
            from: "apps",
            localField: "app",
            foreignField: "_id",
            as: "appData",
          },
        },
        { $unwind: { path: "$appData", preserveNullAndEmptyArrays: false } },
        { $match: { "appData.deletedAt": null } },

        // 3. Join app category and subcategory
        {
          $lookup: {
            from: "categories",
            localField: "appData.category",
            foreignField: "_id",
            as: "appCategory",
          },
        },
        {
          $lookup: {
            from: "subcategories",
            localField: "appData.subcategory",
            foreignField: "_id",
            as: "appSubcategory",
          },
        },

        // 4. Join screen category
        {
          $lookup: {
            from: "screencategories",
            localField: "category",
            foreignField: "_id",
            as: "screenCategory",
          },
        },

        // 5. Group screens by app — replaces in-memory JS grouping
        {
          $group: {
            _id: "$appData._id",
            name: { $first: "$appData.name" },
            iconUrl: { $first: "$appData.iconUrl" },
            company: { $first: "$appData.company" },
            category: {
              $first: { $arrayElemAt: ["$appCategory", 0] },
            },
            subcategory: {
              $first: { $arrayElemAt: ["$appSubcategory", 0] },
            },
            screens: {
              $push: {
                _id: "$_id",
                name: "$name",
                image: "$image",
                description: "$description",
                order: "$order",
                category: { $arrayElemAt: ["$screenCategory", 0] },
              },
            },
          },
        },

        // 6. Return only fields needed by frontend
        {
          $project: {
            _id: 1,
            name: 1,
            iconUrl: 1,
            company: 1,
            "category._id": 1,
            "category.name": 1,
            "subcategory._id": 1,
            "subcategory.name": 1,
            screens: {
              $map: {
                input: "$screens",
                as: "s",
                in: {
                  _id: "$$s._id",
                  name: "$$s.name",
                  image: "$$s.image",
                  description: "$$s.description",
                  order: "$$s.order",
                  category: {
                    _id: "$$s.category._id",
                    name: "$$s.category.name",
                  },
                },
              },
            },
          },
        },
      ]),
    ]);

    if (!modul) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.MODUL)
      );
    }

    const totalScreens = apps.reduce(
      (sum: number, app: any) => sum + app.screens.length,
      0
    );

    return sendResponse(
      res,
      200,
      true,
      { modul, apps, totalScreens },
      SUCCESS_GET_DETAIL(MODULE_NAME.MODUL)
    );
  } catch (e) {
    next(e);
  }
};

const ModulUsecase = {
  GetList,
  GetById,
};
export default ModulUsecase;
