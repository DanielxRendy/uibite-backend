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
AppRouter.get(
  "/get-list-figma",
  asyncErrorHandler(AppController.GetListFigmaPlugin)
);
AppRouter.post("/track-view/:appId", asyncErrorHandler(AppController.TrackView));
AppRouter.get("/top10-month", asyncErrorHandler(AppController.GetTop10Month));
AppRouter.get("/countries", asyncErrorHandler(AppController.GetCountries));

export default AppRouter;
