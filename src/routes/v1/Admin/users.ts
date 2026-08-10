import express from "express";
import UserController from "../../../controller/Admin/User";
import { asyncErrorHandler } from "../../../middleware";
import { isAuth } from "../../../middleware/userAuth";

const UsersRouter = express.Router();

UsersRouter.get(
  "/get-list",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(UserController.GetList)
);

export default UsersRouter;
