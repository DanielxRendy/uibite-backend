import express from "express";
import AppRouter from "./app";
import AuthRouter from "./auth";
import CategoryRouter from "./category";
import ModulRouter from "./modul";
import ScreenRouter from "./screen";
import SubcategoryRouter from "./subcategory";
import ScreenCategoryRouter from "./screenCategory";
import ComponentRouter from "./component";
import PlansRouter from "./plans";
import GlobalComponentRouter from "./globalComponent";
import CategoryGlobalComponentRouter from "./categoryGlobalComponent";
import Top10ConfigRouter from "./top10Config";
import AiUsageRouter from "./aiUsage";
import UsersRouter from "./users";

const RouterV1Amin = express.Router();

RouterV1Amin.use("/screen", ScreenRouter);
RouterV1Amin.use("/auth", AuthRouter);
RouterV1Amin.use("/app", AppRouter);
RouterV1Amin.use("/modul", ModulRouter);
RouterV1Amin.use("/category", CategoryRouter);
RouterV1Amin.use("/subcategory", SubcategoryRouter);
RouterV1Amin.use("/screen-category", ScreenCategoryRouter);
RouterV1Amin.use("/component", ComponentRouter);
RouterV1Amin.use("/plans", PlansRouter);
RouterV1Amin.use("/global-component", GlobalComponentRouter);
RouterV1Amin.use("/category-global-component", CategoryGlobalComponentRouter);
RouterV1Amin.use("/top10-config", Top10ConfigRouter);
RouterV1Amin.use("/ai-usage", AiUsageRouter);
RouterV1Amin.use("/users", UsersRouter);

export default RouterV1Amin;
