import express from "express";
import AppController from "../../../controller/User/App";
import { asyncErrorHandler } from "../../../middleware";

const AppRouter = express.Router();

AppRouter.get("/detail/:appId", asyncErrorHandler(AppController.GetById));

AppRouter.get("/get-list", asyncErrorHandler(AppController.GetList));

export default AppRouter;
