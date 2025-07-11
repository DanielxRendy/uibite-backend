import express from "express";
import ScreenController from "../../../controller/User/Screen";
import { asyncErrorHandler } from "../../../middleware";

const ScreenRouter = express.Router();

ScreenRouter.get(
  "/detail/:screenId",
  asyncErrorHandler(ScreenController.GetById)
);

ScreenRouter.get("/get-list", asyncErrorHandler(ScreenController.GetList));

export default ScreenRouter;
