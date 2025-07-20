import express from "express";
import SubcategoryController from "../../../controller/User/Subcategory";
import { asyncErrorHandler } from "../../../middleware";

const SubcategoryRouter = express.Router();

SubcategoryRouter.get(
  "/get-list",
  asyncErrorHandler(SubcategoryController.GetList)
);

export default SubcategoryRouter;
