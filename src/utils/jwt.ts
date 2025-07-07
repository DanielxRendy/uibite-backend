import jwt from "jsonwebtoken";
import { JWT_EXPIRES_IN, JWT_SECRET } from "../config/jwt";

export const createJWTToken = (user: {
  id: string;
  email: string;
  userType: string;
}) =>
  jwt.sign(
    {
      userId: user.id,
      email: user.email,
      userType: user.userType,
    },
    JWT_SECRET,
    {
      expiresIn: JWT_EXPIRES_IN,
    }
  );
