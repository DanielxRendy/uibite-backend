import express from "express";
import ScreenController from "../../../controller/Admin/Screen";
import { asyncErrorHandler } from "../../../middleware";
import { isAuth } from "../../../middleware/userAuth";

const ScreenRouter = express.Router();

ScreenRouter.post(
  "/create",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(ScreenController.Create)
);

ScreenRouter.put(
  "/update",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(ScreenController.Update)
);

ScreenRouter.delete(
  "/delete/:screenId",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(ScreenController.Delete)
);

ScreenRouter.get(
  "/detail/:screenId",
  asyncErrorHandler(ScreenController.GetById)
);

ScreenRouter.get("/get-list", asyncErrorHandler(ScreenController.GetList));

export default ScreenRouter;
