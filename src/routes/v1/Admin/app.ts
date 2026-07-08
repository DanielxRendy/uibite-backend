import express from "express";
import { uplodScreen } from "../../../config/multer";
import AppController from "../../../controller/Admin/App";
import { asyncErrorHandler } from "../../../middleware";
import { isAuth } from "../../../middleware/userAuth";

const AppRouter = express.Router();

AppRouter.post(
  "/create",
  asyncErrorHandler(isAuth()),
  uplodScreen.fields([
    {
      name: "screenshots",
      maxCount: 1,
    },
    {
      name: "icon",
      maxCount: 1,
    },
  ]),
  asyncErrorHandler(AppController.Create)
);

AppRouter.put(
  "/update",
  asyncErrorHandler(isAuth()),
  uplodScreen.fields([
    {
      name: "screenshots",
      maxCount: 1,
    },
    {
      name: "icon",
      maxCount: 1,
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

AppRouter.get(
  "/get-list-table",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(AppController.GetListTable)
);

AppRouter.post(
  "/ai-compare/:appId",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(AppController.CompareApp)
);

AppRouter.put(
  "/update-order",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(AppController.UpdateOrder)
);

export default AppRouter;
