import express from "express";
import ScreenController from "../../../controller/User/Screen";
import { asyncErrorHandler } from "../../../middleware";

const ScreenRouter = express.Router();

ScreenRouter.get(
  "/detail/:screenId",
  asyncErrorHandler(ScreenController.GetById)
);
ScreenRouter.get("/get-list", asyncErrorHandler(ScreenController.GetList));
ScreenRouter.get("/download", asyncErrorHandler(ScreenController.Download));
ScreenRouter.get(
  "/ai-analysis/:screenId",
  asyncErrorHandler(ScreenController.GetAiAnalysis)
);

export default ScreenRouter;
