import express from "express";
import CategoryController from "../../../controller/User/Category";
import { asyncErrorHandler } from "../../../middleware";

const CategoryRouter = express.Router();

CategoryRouter.get("/get-list", asyncErrorHandler(CategoryController.GetList));

export default CategoryRouter;
