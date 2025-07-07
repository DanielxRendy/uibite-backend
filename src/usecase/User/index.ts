import { NextFunction, Response } from "express";
import {
  ALREADY_EXIST,
  ERR_NOT_FOUND,
  SUCCESS_CREATE,
  SUCCESS_DELETE,
  SUCCESS_GET_DETAIL,
  SUCCESS_GET_LIST,
  SUCCESS_UPDATE,
} from "../../constant/message";
import User from "../../models/user";
import { sendResponse } from "../../utils/express";
import { ObjectId } from "../../utils/mongoose";
import { hashingPassword } from "../../utils/password";

const Add = async (
  data: {
    username: string;
    email: string;
    password: string;
    userType: string;
  },
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const { username, email, password, userType } = data;
    const existinguser = await User.findOne({
      email: email,
      deletedAt: { $eq: null },
    });
    if (existinguser) {
      return sendResponse(res, 400, false, null, ALREADY_EXIST("Email"));
    }

    const passwordHashed: any = await hashingPassword(password);
    const user = await User.create({
      username,
      password: passwordHashed,
      email,
      userType,
      createdAt: new Date(),
      createdBy: userId,
    });

    return sendResponse(res, 200, true, user, SUCCESS_CREATE("User"));
  } catch (e) {
    next(e);
  }
};

const Update = async (
  userIdData: string,
  data: {
    username: string;
    email: string;
    password: string;
    userType: string;
  },
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const { username, email, password, userType } = data;
    let existinguser = await User.findById(userIdData);
    if (!existinguser) {
      return sendResponse(res, 400, false, null, ERR_NOT_FOUND("User"));
    }
    existinguser = await await User.findOne({
      _id: { $ne: userIdData },
      email: email,
      deletedAt: { $eq: null },
    });
    if (existinguser) {
      return sendResponse(res, 400, false, null, ALREADY_EXIST("Email"));
    }

    let passwordHashed;
    let dataUpdated: any = {
      namaLengkap: username || existinguser.username,
      email: email || existinguser.email,
      userType: userType || existinguser.userType,
      updatedAt: new Date(),
      updatedBy: userId,
    };
    if (password) {
      passwordHashed = await hashingPassword(password);
      dataUpdated = {
        ...dataUpdated,
        password: passwordHashed,
      };
    }

    const userUpdated = await User.findByIdAndUpdate(
      userIdData,
      dataUpdated,
      { new: true } // Return the updated document
    );

    return sendResponse(res, 200, true, userUpdated, SUCCESS_UPDATE("User"));
  } catch (e) {
    next(e);
  }
};

const Delete = async (
  userIdData: string,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const user = await User.findOne({
      _id: userIdData,
      deletedAt: { $eq: null },
    });
    if (!user) {
      return sendResponse(res, 400, false, null, ERR_NOT_FOUND("User"));
    }

    user.deletedAt = new Date();
    user.deletedBy = ObjectId(userId);
    await user.save();
    return sendResponse(res, 200, true, null, SUCCESS_DELETE("User"));
  } catch (e) {
    next(e);
  }
};

const GetById = async (
  userIdData: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const user: any = await User.findOne({
      _id: userIdData,
      deletedAt: { $eq: null },
      userType: "admin_store",
    });
    if (!user) {
      return sendResponse(res, 400, false, null, ERR_NOT_FOUND("User"));
    }

    return sendResponse(res, 200, true, user, SUCCESS_GET_DETAIL("User"));
  } catch (e) {
    next(e);
  }
};

const GetList = async (
  pagination: { search: string },
  res: Response,
  next: NextFunction
) => {
  try {
    // Build the search query
    const searchQuery = pagination.search
      ? {
          username: { $regex: pagination.search, $options: "i" }, // Case-insensitive regex search
        }
      : {};

    const users = await User.find({
      ...searchQuery,
      deletedAt: { $eq: null },
    });

    return sendResponse(res, 200, true, users, SUCCESS_GET_LIST("User"));
  } catch (e) {
    next(e);
  }
};

const UserUsecase = {
  Add,
  Delete,
  GetById,
  GetList,
  Update,
};
export default UserUsecase;
