import express from "express";
import AppRouter from "./app";
import AuthRouter from "./auth";
import CategoryRouter from "./category";
import ModulRouter from "./modul";
import ScreenRouter from "./screen";
import SubcategoryRouter from "./subcategory";
import ScreenCategoryRouter from "./screenCategory";

const RouterV1Amin = express.Router();

RouterV1Amin.use("/screen", ScreenRouter);
RouterV1Amin.use("/auth", AuthRouter);
RouterV1Amin.use("/app", AppRouter);
RouterV1Amin.use("/modul", ModulRouter);
RouterV1Amin.use("/category", CategoryRouter);
RouterV1Amin.use("/subcategory", SubcategoryRouter);
RouterV1Amin.use("/screen-category", ScreenCategoryRouter);

export default RouterV1Amin;
