import express from "express";
import ScreenCategoryController from "../../../controller/Admin/ScreenCategory";
import { asyncErrorHandler } from "../../../middleware";
import { isAuth } from "../../../middleware/userAuth";

const ScreenCategoryRouter = express.Router();

ScreenCategoryRouter.post(
  "/create",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(ScreenCategoryController.Create)
);

ScreenCategoryRouter.put(
  "/update",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(ScreenCategoryController.Update)
);

ScreenCategoryRouter.delete(
  "/delete/:categoryId",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(ScreenCategoryController.Delete)
);

ScreenCategoryRouter.get(
  "/detail/:categoryId",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(ScreenCategoryController.GetById)
);

ScreenCategoryRouter.get(
  "/get-list",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(ScreenCategoryController.GetList)
);

export default ScreenCategoryRouter;
