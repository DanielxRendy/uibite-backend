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
import Subscription from "../../models/subscription";
import { sendResponse } from "../../utils/express";
import { ObjectId } from "../../utils/mongoose";
import { hashingPassword } from "../../utils/password";
import { sendWelcomeEmail, sendNewUserAdminNotification } from "../../services/email";

const Add = async (
  data: {
    username: string;
    email: string;
    password: string;
    userType: string;
    role: string;
  },
  res: Response,
  next: NextFunction
) => {
  try {
    const { username, email, password, userType, role } = data;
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
      role,
      userType,
      createdAt: new Date(),
    });

    // Fire-and-forget welcome email — only for regular user self-registration
    if (userType !== "administrator") {
      sendWelcomeEmail({ username, email }).catch((err) =>
        console.error("[Email] Failed to send welcome email:", err?.message)
      );
    }

    // Fire-and-forget admin notification on every new registration
    User.countDocuments({ deletedAt: { $eq: null } }).then((totalUsers) => {
      sendNewUserAdminNotification({
        username,
        email,
        totalUsers,
        registeredAt: user.createdAt,
      }).catch((err) =>
        console.error("[Email] Failed to send admin notification:", err?.message)
      );
    }).catch((err) =>
      console.error("[Email] Failed to count users for admin notification:", err?.message)
    );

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
    role: string;
  },
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const { username, email, password, role } = data;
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
      role: role || existinguser.role,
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
  pagination: { search: string; page?: number; limit?: number },
  res: Response,
  next: NextFunction
) => {
  try {
    const page = pagination.page && pagination.page > 0 ? pagination.page : 1;
    const limit = pagination.limit && pagination.limit > 0 ? pagination.limit : 20;

    const searchQuery = pagination.search
      ? {
          $or: [
            { username: { $regex: pagination.search, $options: "i" } },
            { email: { $regex: pagination.search, $options: "i" } },
          ],
        }
      : {};

    const filter: Record<string, any> = { ...searchQuery, deletedAt: { $eq: null } };

    const [users, total] = await Promise.all([
      User.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      User.countDocuments(filter),
    ]);

    const subscriptions = await Subscription.find({
      userId: { $in: users.map((u) => u._id) },
      status: { $in: ["active", "trialing"] },
      deletedAt: null,
    }).populate("planId");

    const subscriptionByUserId = new Map(
      subscriptions.map((s) => [s.userId.toString(), s])
    );

    const data = users.map((user) => {
      const subscription: any = subscriptionByUserId.get(user._id.toString());
      const plan: any = subscription?.planId;

      return {
        ...user.toJSON(),
        isPremium: !!subscription,
        subscription: subscription
          ? {
              planName: plan?.name,
              planSlug: plan?.slug,
              status: subscription.status,
              currentPeriodEnd: subscription.currentPeriodEnd,
              interval: plan?.interval,
              isLifetime: !!subscription.isLifetime,
            }
          : undefined,
      };
    });

    return res.status(200).send({
      success: true,
      data,
      total,
      page,
      limit,
      message: SUCCESS_GET_LIST("User"),
    });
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
