import express from "express";
import { asyncErrorHandler } from "../../../middleware";
import { isAuth } from "../../../middleware/userAuth";
import CategoryGlobalComponentController from "../../../controller/Admin/CategoryGlobalComponent";

const CategoryGlobalComponentRouter = express.Router();

CategoryGlobalComponentRouter.post(
  "/create",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(CategoryGlobalComponentController.Create)
);

CategoryGlobalComponentRouter.put(
  "/update",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(CategoryGlobalComponentController.Update)
);

CategoryGlobalComponentRouter.delete(
  "/delete/:categoryId",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(CategoryGlobalComponentController.Delete)
);

CategoryGlobalComponentRouter.get(
  "/detail/:categoryId",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(CategoryGlobalComponentController.GetById)
);

CategoryGlobalComponentRouter.get(
  "/get-list",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(CategoryGlobalComponentController.GetList)
);

export default CategoryGlobalComponentRouter;
