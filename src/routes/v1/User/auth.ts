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
} from "../../../controller/User/User/Auth";
import { asyncErrorHandler } from "../../../middleware";
import { isAuth } from "../../../middleware/userAuth";

const AuthRouter = express.Router();

AuthRouter.post("/login", asyncErrorHandler(userAuthLoginController));
AuthRouter.post(
  "/check-login",
  asyncErrorHandler(userAuthCheckUserLoginController)
);
AuthRouter.get(
  "/logout",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(userAuthLogoutController)
);
AuthRouter.post("/register", asyncErrorHandler(UserController.Add));
// POST /auth/google-login
AuthRouter.post("/google-login", userAutGoogleLoginController);

// POST /auth/google-signup
AuthRouter.post("/google-signup", userAutGoogleSignupController);

// POST /auth/plugin-login — login khusus Figma plugin (email + password + serial key)
AuthRouter.post("/plugin-login", asyncErrorHandler(pluginLoginController));

export default AuthRouter;
