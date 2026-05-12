import express from "express";
import { asyncErrorHandler } from "../../../middleware";
import { isPluginAuth } from "../../../middleware/pluginAuth";
import AppController from "../../../controller/User/App";
import ScreenController from "../../../controller/User/Screen";
import CategoryController from "../../../controller/User/Category";
import SubcategoryController from "../../../controller/User/Subcategory";
import ModulController from "../../../controller/User/Modul";

const PluginRouter = express.Router();

// Apply pluginAuth to all plugin routes
PluginRouter.use(asyncErrorHandler(isPluginAuth));

// Screen
PluginRouter.get("/screen/get-list", asyncErrorHandler(ScreenController.GetList));
PluginRouter.get("/screen/detail/:screenId", asyncErrorHandler(ScreenController.GetById));
PluginRouter.get("/screen/download", asyncErrorHandler(ScreenController.Download));

// App
PluginRouter.get("/app/get-list", asyncErrorHandler(AppController.GetList));
PluginRouter.get("/app/detail/:appId", asyncErrorHandler(AppController.GetById));

// Category
PluginRouter.get("/category/get-list", asyncErrorHandler(CategoryController.GetList));

// Subcategory
PluginRouter.get("/subcategory/get-list", asyncErrorHandler(SubcategoryController.GetList));

// Modul
PluginRouter.get("/modul/get-list", asyncErrorHandler(ModulController.GetList));
PluginRouter.get("/modul/detail/:modulId", asyncErrorHandler(ModulController.GetById));

export default PluginRouter;
