import express from "express";
// import UserController from "../../../controller/User";
import UserController from "../../../controller/User/User";
import {
  userAutGoogleSignupController,
  userAuthCheckUserLoginController,
  userAuthLoginController,
  userAuthLogoutController,
  userAutGoogleLoginController,
  pluginLoginController,
  forgotPasswordController,
  resetPasswordController,
} from "../../../controller/User/User/Auth";
import { asyncErrorHandler } from "../../../middleware";
import { isAuth } from "../../../middleware/userAuth";
import { loginLimiter } from "../../../middleware/loginRateLimit";

const AuthRouter = express.Router();

AuthRouter.post("/login", loginLimiter, asyncErrorHandler(userAuthLoginController));
AuthRouter.post(
  "/check-login",
  asyncErrorHandler(userAuthCheckUserLoginController)
);
AuthRouter.get(
  "/logout",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(userAuthLogoutController)
);
AuthRouter.post("/register", loginLimiter, asyncErrorHandler(UserController.Add));
// POST /auth/google-login
AuthRouter.post("/google-login", loginLimiter, userAutGoogleLoginController);

// POST /auth/google-signup
AuthRouter.post("/google-signup", loginLimiter, userAutGoogleSignupController);

// POST /auth/plugin-login — login khusus Figma plugin (email + password + serial key)
AuthRouter.post("/plugin-login", loginLimiter, asyncErrorHandler(pluginLoginController));

// POST /auth/forgot-password — request reset link via email
AuthRouter.post("/forgot-password", asyncErrorHandler(forgotPasswordController));

// POST /auth/reset-password — reset password with OTP
AuthRouter.post("/reset-password", asyncErrorHandler(resetPasswordController));

export default AuthRouter;
