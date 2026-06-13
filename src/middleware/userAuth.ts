import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../config/jwt";
import User from "../models/user";

// handle verify token
export const isAuth =
  (type?: string) =>
  async (req: Request | any, res: Response, next: NextFunction) => {
    let user;
    const token = req.headers["screenboard-token"] || req.headers.authorization;
    if (!token) {
      return res.status(401).send({
        success: false,
        data: null,
        message: "Token diperlukan untuk otentikasi",
      });
    }
    try {
      user = await User.findOne({ token: token }).select("_id userType token");
      if (!user) {
        return res.status(401).send({
          success: false,
          data: null,
          message: "Pengguna tidak login",
        });
      }
      const decoded = jwt.verify(token, JWT_SECRET);
      if (type) {
        if (user.userType !== type) {
          return res.status(401).send({
            success: false,
            data: null,
            message: "Akses ditolak",
          });
        }
      }
      req.user = decoded;
    } catch (err: any) {
      if (err.message === "jwt expired") {
        return res.status(401).send({
          success: false,
          data: null,
          message: "Token kedaluwarsa",
        });
      }
      return res.status(401).send({
        success: false,
        data: null,
        message: err.message,
      });
    }
    if (user) {
      await User.updateOne({ _id: user._id }, { $set: { lastActiveAt: new Date() } });
    }
    return next();
  };
