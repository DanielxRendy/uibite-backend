import { NextFunction, Response } from "express";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import bcrypt from "bcrypt";
import { JWT_SECRET } from "../../config/jwt";
import { ALREADY_EXIST } from "../../constant/message";
import { sendEmail } from "../../config/email";
import { forgotPasswordEmailTemplate } from "../../templates/forgotPasswordEmail";
import admin from "../../lib/firebaseAdmin";
import Subscription from "../../models/subscription";
import PasswordResetToken from "../../models/passwordResetToken";
import User from "../../models/user";
import { sendResponse } from "../../utils/express";
import { createJWTToken } from "../../utils/jwt";
import { Types } from "mongoose";
import sanitizedConfig from "../../config";
import { isUserPro } from "../../utils/subscriptionHelper";

const withPremiumStatus = async (user: any) => {
  const isPremium = await isUserPro(user._id);
  return { ...user.toJSON(), isPremium };
};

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
      data: await withPremiumStatus(user),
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
      data: await withPremiumStatus(user),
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
    const { uid, email, picture } = decoded;

    if (!email)
      return res.status(400).send({
        success: false,
        data: null,
        message: "Email not found in token",
      });

    // Step 1: cari user yang sudah ter-link dengan Google (exact match)
    let user = await User.findOne({ firebaseUid: uid, email, deletedAt: null });

    // Step 2: kalau tidak ketemu, cek apakah ada akun dengan email yang sama (email/password user)
    if (!user) {
      const existingByEmail = await User.findOne({ email, deletedAt: null });

      if (existingByEmail) {
        // Link Firebase UID ke akun yang sudah ada, lalu login
        existingByEmail.firebaseUid = uid;
        if (!existingByEmail.avatarUrl && picture) {
          existingByEmail.avatarUrl = picture;
        }
        const token = createJWTToken({
          id: String(existingByEmail._id),
          email: existingByEmail.email,
          userType: existingByEmail.userType,
        });
        existingByEmail.token = token;
        existingByEmail.lastActiveAt = new Date();
        await existingByEmail.save();

        return res.send({
          success: true,
          data: await withPremiumStatus(existingByEmail),
          message: "Success login",
        });
      }

      // Step 3: tidak ada akun sama sekali → auto signup
      return userAutGoogleSignupUsecase({ idToken }, res, next);
    }

    // User sudah ter-link → login langsung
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
      data: await withPremiumStatus(user),
      message: "Success login",
    });
  } catch (err: any) {
    next(err);
  }
};

export const forgotPasswordUsecase = async (
  email: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const user = await User.findOne({ email, deletedAt: null });

    if (!user) {
      return res.status(400).send({
        success: false,
        data: null,
        message: "Email is not registered.",
      });
    }

    if (!user.password) {
      return res.status(400).send({
        success: false,
        data: null,
        message: "This account uses Google Sign-In. Please sign in with Google.",
      });
    }

    // Check 5-minute cooldown
    const existing = await PasswordResetToken.findOne({ email });
    if (existing) {
      const cooldownMs = 5 * 60 * 1000;
      const elapsed = Date.now() - existing.requestedAt.getTime();
      if (elapsed < cooldownMs) {
        const waitSeconds = Math.ceil((cooldownMs - elapsed) / 1000);
        return res.status(429).send({
          success: false,
          data: null,
          message: `Please wait ${waitSeconds} seconds before requesting again.`,
        });
      }
      await PasswordResetToken.deleteOne({ email });
    }

    const otp = crypto.randomBytes(32).toString("hex");
    const now = new Date();

    await PasswordResetToken.create({
      email,
      otp,
      expiredAt: new Date(now.getTime() + 15 * 60 * 1000),
      requestedAt: now,
    });

    const resetLink = `${sanitizedConfig.FRONTEND_URL}/reset-password?otp=${otp}`;
    await sendEmail(
      email,
      "Reset Your Password - UIBite",
      forgotPasswordEmailTemplate(resetLink, user.username)
    );

    return res.send({
      success: true,
      data: null,
      message: "If this email is registered, a reset link has been sent.",
    });
  } catch (e) {
    next(e);
  }
};

export const resetPasswordUsecase = async (
  data: { otp: string; newPassword: string },
  res: Response,
  next: NextFunction
) => {
  try {
    const { otp, newPassword } = data;

    const tokenDoc = await PasswordResetToken.findOne({ otp });
    if (!tokenDoc) {
      return res.status(400).send({
        success: false,
        data: null,
        message: "Invalid or expired reset link.",
      });
    }

    if (tokenDoc.expiredAt < new Date()) {
      await PasswordResetToken.deleteOne({ otp });
      return res.status(400).send({
        success: false,
        data: null,
        message: "Reset link has expired. Please request a new one.",
      });
    }

    const user = await User.findOne({ email: tokenDoc.email });
    if (!user) {
      return res.status(400).send({
        success: false,
        data: null,
        message: "User not found.",
      });
    }

    const hashedPassword = await bcrypt.hash(newPassword, sanitizedConfig.ROUNDED_SALT_BCRYPT);
    user.password = hashedPassword;
    user.token = "";
    await user.save();

    await PasswordResetToken.deleteOne({ otp });

    return res.send({
      success: true,
      data: null,
      message: "Password has been reset successfully. Please sign in.",
    });
  } catch (e) {
    next(e);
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
      data: await withPremiumStatus(user),
      message: "Signup successful",
    });
  } catch (err: any) {
    next(err);
  }
};
