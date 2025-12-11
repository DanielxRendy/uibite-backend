import express from "express";
import GlobalComponentController from "../../../controller/User/GlobalComponent";
import { asyncErrorHandler } from "../../../middleware";

const GlobalComponentRouter = express.Router();

GlobalComponentRouter.get(
  "/detail/:globalComponentId",
  asyncErrorHandler(GlobalComponentController.GetById)
);

GlobalComponentRouter.get(
  "/get-list",
  asyncErrorHandler(GlobalComponentController.GetList)
);

export default GlobalComponentRouter;
