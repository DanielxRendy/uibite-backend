import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../config/jwt";
import Subscription from "../models/subscription";
import User from "../models/user";
import { Types } from "mongoose";

export const isPluginAuth = async (
  req: Request | any,
  res: Response,
  next: NextFunction
) => {
  const token =
    req.headers["screenboard-plugin-token"] || req.headers.authorization;

  if (!token) {
    return res.status(401).send({
      success: false,
      data: null,
      message: "Token plugin diperlukan untuk otentikasi",
    });
  }

  let user;
  try {
    user = await User.findOne({ pluginToken: token }).select("_id");
    if (!user) {
      return res.status(401).send({
        success: false,
        data: null,
        message: "Sesi plugin tidak valid. Silakan login ulang.",
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET);

    const activeSubscription = await Subscription.findOne({
      userId: new Types.ObjectId(String(user._id)),
      status: { $in: ["active", "trialing"] },
      deletedAt: null,
    });

    if (!activeSubscription) {
      return res.status(403).send({
        success: false,
        data: null,
        message: "Subscription tidak aktif. Silakan perbarui langganan Anda.",
      });
    }

    req.user = decoded;
  } catch (err: any) {
    if (err.message === "jwt expired") {
      return res.status(401).send({
        success: false,
        data: null,
        message: "Sesi plugin kedaluwarsa. Silakan login ulang.",
      });
    }
    return res.status(401).send({
      success: false,
      data: null,
      message: err.message,
    });
  }

  await User.updateOne({ _id: user._id }, { $set: { lastActiveAt: new Date() } });

  return next();
};
