import express from "express";
import AppController from "../../../controller/User/App";
import { asyncErrorHandler } from "../../../middleware";
import { isAuth } from "../../../middleware/userAuth";

const AppRouter = express.Router();

AppRouter.get("/detail/:appId", asyncErrorHandler(AppController.GetById));

AppRouter.get("/get-list", asyncErrorHandler(AppController.GetList));
AppRouter.get(
  "/get-list-favorites",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(AppController.GetListFavorite)
);

export default AppRouter;
