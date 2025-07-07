import express from "express";
import { uplodaScreen } from "../../../config/multer";
import AppController from "../../../controller/Admin/App";
import { asyncErrorHandler } from "../../../middleware";
import { isAuth } from "../../../middleware/userAuth";

const AppRouter = express.Router();

AppRouter.post(
  "/create",
  asyncErrorHandler(isAuth()),
  uplodaScreen.fields([
    {
      name: "screenshots",
      maxCount: 5,
    },
  ]),
  asyncErrorHandler(AppController.Create)
);

AppRouter.put(
  "/update",
  asyncErrorHandler(isAuth()),
  uplodaScreen.fields([
    {
      name: "screenshots",
      maxCount: 5,
    },
  ]),
  asyncErrorHandler(AppController.Update)
);

AppRouter.delete(
  "/delete/:appId",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(AppController.Delete)
);

AppRouter.get(
  "/detail/:appId",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(AppController.GetById)
);

AppRouter.get(
  "/get-list",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(AppController.GetList)
);

export default AppRouter;
