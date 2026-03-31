import { NextFunction, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import {
  ALREADY_EXIST,
  ERR_NOT_FOUND,
  SUCCESS_CREATE,
  SUCCESS_DELETE,
  SUCCESS_GET_DETAIL,
  SUCCESS_GET_LIST,
  SUCCESS_UPDATE,
} from "../../../constant/message";
import Modul from "../../../models/modul";
import { sendResponse } from "../../../utils/express";
import { ObjectId } from "../../../utils/mongoose";

export const Create = async (
  data: {
    name: string;
    description?: string | null;
  },
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const { name, description } = data;
    const existingName = await Modul.findOne({
      name: name,
      deletedAt: { $eq: null },
    });
    if (existingName) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ALREADY_EXIST(MODULE_NAME.MODUL)
      );
    }
    const existingData = await Modul.create({
      name,
      description: description ?? null,
      createdAt: new Date(),
      createdBy: userId,
    });

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_CREATE(MODULE_NAME.MODUL)
    );
  } catch (e) {
    next(e);
  }
};

const Update = async (
  modulId: string,
  data: {
    name: string;
    description?: string | null;
  },
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const { name, description } = data;

    const existingData = await Modul.findById(modulId);
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.MODUL)
      );
    }

    const existingName = await Modul.findOne({
      _id: { $ne: modulId },
      name: name,
      deletedAt: { $eq: null },
    });

    if (existingName) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ALREADY_EXIST(MODULE_NAME.MODUL)
      );
    }

    existingData.name = name;
    existingData.description = description ?? null;
    existingData.updatedAt = new Date();
    existingData.updatedBy = ObjectId(userId);

    await existingData.save();

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_UPDATE(MODULE_NAME.MODUL)
    );
  } catch (e) {
    next(e);
  }
};

const Delete = async (
  modulId: string,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const existingData = await Modul.findOne({
      _id: modulId,
      deletedAt: { $eq: null },
    });
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.MODUL)
      );
    }

    existingData.deletedAt = new Date();
    existingData.deletedBy = ObjectId(userId);
    await existingData.save();
    return sendResponse(
      res,
      200,
      true,
      null,
      SUCCESS_DELETE(MODULE_NAME.MODUL)
    );
  } catch (e) {
    next(e);
  }
};

const GetById = async (id: string, res: Response, next: NextFunction) => {
  try {
    const existingData = await Modul.findOne({
      _id: id,
      deletedAt: { $eq: null },
    });

    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.MODUL)
      );
    }

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_GET_DETAIL(MODULE_NAME.MODUL)
    );
  } catch (e) {
    next(e);
  }
};

const GetList = async (res: Response, next: NextFunction) => {
  try {
    const detailData = await Modul.find({
      deletedAt: { $eq: null },
    });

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

const ModulUsecase = {
  Create,
  Delete,
  GetById,
  GetList,
  Update,
};
export default ModulUsecase;
