import { NextFunction, Response } from "express";
import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../../config/jwt";
import User from "../../models/user";
import { createJWTToken } from "../../utils/jwt";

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
