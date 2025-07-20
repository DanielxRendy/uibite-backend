import express from "express";
import CategoryController from "../../../controller/Admin/Category";
import { asyncErrorHandler } from "../../../middleware";
import { isAuth } from "../../../middleware/userAuth";

const CategoryRouter = express.Router();

CategoryRouter.post(
  "/create",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(CategoryController.Create)
);

CategoryRouter.put(
  "/update",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(CategoryController.Update)
);

CategoryRouter.delete(
  "/delete/:categoryId",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(CategoryController.Delete)
);

CategoryRouter.get(
  "/detail/:categoryId",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(CategoryController.GetById)
);

CategoryRouter.get(
  "/get-list",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(CategoryController.GetList)
);

export default CategoryRouter;
