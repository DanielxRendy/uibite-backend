import express from "express";
import SubcategoryController from "../../../controller/Admin/Subcategory";
import { asyncErrorHandler } from "../../../middleware";
import { isAuth } from "../../../middleware/userAuth";

const SubcategoryRouter = express.Router();

SubcategoryRouter.post(
  "/create",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(SubcategoryController.Create)
);

SubcategoryRouter.put(
  "/update",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(SubcategoryController.Update)
);

SubcategoryRouter.delete(
  "/delete/:subcategoryId",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(SubcategoryController.Delete)
);

SubcategoryRouter.get(
  "/detail/:subcategoryId",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(SubcategoryController.GetById)
);

SubcategoryRouter.get(
  "/get-list",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(SubcategoryController.GetList)
);

export default SubcategoryRouter;
