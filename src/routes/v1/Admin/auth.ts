import express from "express";
// import UserController from "../../../controller/User";
import {
  userAuthCheckUserLoginController,
  userAuthLoginController,
  userAuthLogoutController,
} from "../../../controller/Admin/User/Auth";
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
// UserRouter.post(
//   "/create",
//   asyncErrorHandler(isAuth()),
//   asyncErrorHandler(UserController.Add)
// );
// UserRouter.put(
//   "/update",
//   asyncErrorHandler(isAuth()),
//   asyncErrorHandler(UserController.Update)
// );
// UserRouter.delete(
//   "/delete/:id",
//   asyncErrorHandler(isAuth()),
//   asyncErrorHandler(UserController.Delete)
// );
// UserRouter.get(
//   "/detail/:id",
//   asyncErrorHandler(isAuth()),
//   asyncErrorHandler(UserController.GetById)
// );
// UserRouter.get(
//   "/get-list",
//   asyncErrorHandler(isAuth()),
//   asyncErrorHandler(UserController.GetList)
// );
export default AuthRouter;
