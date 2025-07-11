import express from "express";
import { uplodaScreen } from "../../../config/multer";
import ScreenController from "../../../controller/Admin/Screen";
import { asyncErrorHandler } from "../../../middleware";
import { isAuth } from "../../../middleware/userAuth";

const ScreenRouter = express.Router();

ScreenRouter.post(
  "/create",
  asyncErrorHandler(isAuth()),
  uplodaScreen.single("image"),
  asyncErrorHandler(ScreenController.Create)
);

ScreenRouter.put(
  "/update",
  asyncErrorHandler(isAuth()),
  uplodaScreen.single("image"),
  asyncErrorHandler(ScreenController.Update)
);

ScreenRouter.delete(
  "/delete/:screenId",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(ScreenController.Delete)
);

ScreenRouter.get(
  "/detail/:screenId",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(ScreenController.GetById)
);

ScreenRouter.get("/get-list", asyncErrorHandler(ScreenController.GetList));

export default ScreenRouter;
