import { NextFunction, Response } from "express";
import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../../config/jwt";
import { ALREADY_EXIST } from "../../constant/message";
import admin from "../../lib/firebaseAdmin";
import Subscription from "../../models/subscription";
import User from "../../models/user";
import { sendResponse } from "../../utils/express";
import { createJWTToken } from "../../utils/jwt";
import { Types } from "mongoose";

export const userAuthLoginusecase = async (
  data: {
    email: string;
    password: string;
    // role: string
  },
  res: Response,
  next: NextFunction
) => {
  try {
    const { email, password } = data;
    const user = await User.findOne({
      email: email,
    });
    if (!user) {
      return res.status(400).send({
        success: false,
        data: null,
        message: "Incorrect email or password",
      });
    }
    // if (user.userType !== role) {
    //   return res.status(400).send({
    //     success: false,
    //     data: null,
    //     message: "Incorrect role",
    //   });
    // }

    const validate: boolean = await user.isValidPassword(password);

    if (!validate) {
      return res.status(400).send({
        success: false,
        data: null,
        message: "Incorrect email or password",
      });
    }

    const token = createJWTToken({
      id: String(user._id),
      email: user.email,
      userType: user.userType,
    });

    user.token = token;
    user.lastActiveAt = new Date();
    user.save(); // save after add user token, running on

    return res.send({
      success: true,
      data: user,
      message: "Success login",
    });
  } catch (e) {
    next(e);
  }
};

export const userAuthChekUserLoginUsecase = async (
  token: string,
  res: Response,
  next: NextFunction
) => {
  const user = await User.findOne({ token: token });

  if (!user) {
    return res.status(401).send({
      success: false,
      data: null,
      message: "Token tidak valid",
    });
  }
  try {
    jwt.verify(token, JWT_SECRET);
    return res.status(200).send({
      success: true,
      data: user,
      message: "Login success",
    });
  } catch (err: any) {
    if (err.message === "jwt expired") {
      return res.status(401).send({
        success: false,
        data: null,
        message: "Token expired",
      });
    }
    next(err);
  }
};

export const pluginLoginUsecase = async (
  data: { email: string; password: string; serialKey: string },
  res: Response,
  next: NextFunction
) => {
  try {
    const { email, password, serialKey } = data;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).send({
        success: false,
        data: null,
        message: "Incorrect email or password",
      });
    }

    const valid = await user.isValidPassword(password);
    if (!valid) {
      return res.status(400).send({
        success: false,
        data: null,
        message: "Incorrect email or password",
      });
    }

    if (!user.serialKey || user.serialKey !== serialKey) {
      return res.status(403).send({
        success: false,
        data: null,
        message: "Serial key tidak valid",
      });
    }

    const activeSubscription = await Subscription.findOne({
      userId: new Types.ObjectId(String(user._id)),
      status: { $in: ["active", "trialing"] },
      deletedAt: null,
    });

    if (!activeSubscription) {
      return res.status(403).send({
        success: false,
        data: null,
        message: "Subscription tidak aktif. Silakan berlangganan untuk mengakses plugin.",
      });
    }

    const token = createJWTToken({
      id: String(user._id),
      email: user.email,
      userType: user.userType,
    });

    user.pluginToken = token;
    user.lastActiveAt = new Date();
    await user.save();

    return res.send({
      success: true,
      data: user,
      message: "Success login",
    });
  } catch (e) {
    next(e);
  }
};

export const userAuthLogoutUserusecase = async (
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    // check if user already exist
    const user = await User.findById(userId);
    if (user) {
      user.token = "";
      await user.save();
      return res.send({
        success: true,
        data: null,
        message: "Success logout",
      });
    } else {
      return res.status(400).send({
        success: true,
        data: null,
        message: "Error logout",
      });
    }
  } catch (e) {
    next(e);
  }
};

export const userAutGoogleLoginUsecase = async (
  data: { idToken: string },
  res: Response,
  next: NextFunction
) => {
  try {
    const { idToken } = data;
    if (!idToken)
      return res.status(400).json({ ok: false, message: "idToken required" });

    const decoded = await admin.auth().verifyIdToken(idToken);
    const { uid, email } = decoded;

    if (!email)
      return res.status(400).send({
        success: false,
        data: null,
        message: "Email not found in token",
      });
    // const user = await User.findOne({ $or: [{ firebaseUid: uid }, { email }] });
    // Hanya match jika firebaseUid sama DAN email sama
    const user = await User.findOne({
      firebaseUid: uid,
      email,
    });
    if (!user) return userAutGoogleSignupUsecase({ idToken }, res, next);
    // return res.status(404).json({
    //   ok: false,
    //   message: "User not registered. Please sign up first.",
    // });

    // generate backend JWT
    const token = createJWTToken({
      id: String(user._id),
      email: user.email,
      userType: user.userType,
    });

    user.token = token;
    user.lastActiveAt = new Date();
    await user.save();

    return res.send({
      success: true,
      data: user,
      message: "Success login",
    });
  } catch (err: any) {
    next(err);
  }
};

export const userAutGoogleSignupUsecase = async (
  data: { idToken: string },
  res: Response,
  next: NextFunction
) => {
  try {
    const { idToken } = data;
    if (!idToken)
      return res.status(400).json({ ok: false, message: "idToken required" });

    const decoded = await admin.auth().verifyIdToken(idToken);
    const { uid, email, name, picture } = decoded;

    if (!email)
      return res.status(400).send({
        success: false,
        data: null,
        message: "Email not found in token",
      });

    const existinguser = await User.findOne({
      email: email,
      deletedAt: { $eq: null },
    });
    if (existinguser) {
      return sendResponse(res, 400, false, null, ALREADY_EXIST("Email"));
    }

    // create new user
    const user = await User.create({
      username: name || email.split("@")[0],
      email,
      password: null,
      userType: "customer",
      role: "",
      firebaseUid: uid,
      avatarUrl: picture || null,
      createdBy: null,
      appLikes: [],
      token: null,
      createdAt: new Date(),
    });

    // generate backend JWT
    const token = createJWTToken({
      id: String(user._id),
      email: user.email,
      userType: user.userType,
    });

    user.token = token;
    user.lastActiveAt = new Date();
    await user.save();

    return res.send({
      success: true,
      data: user,
      message: "Signup successful",
    });
  } catch (err: any) {
    next(err);
  }
};
