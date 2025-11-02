import express from "express";
import AppRouter from "./app";
import CategoryRouter from "./category";
import ModulRouter from "./modul";
import ScreenRouter from "./screen";
import SubcategoryRouter from "./subcategory";
import AuthRouter from "./auth";
import AppLikeRouter from "./appLike";
import SubscriptionRouter from "./subscription";

const RouterV1User = express.Router();

RouterV1User.use("/screen", ScreenRouter);
RouterV1User.use("/app", AppRouter);
RouterV1User.use("/modul", ModulRouter);
RouterV1User.use("/category", CategoryRouter);
RouterV1User.use("/subcategory", SubcategoryRouter);
RouterV1User.use("/auth", AuthRouter);
RouterV1User.use("/app-like", AppLikeRouter);
RouterV1User.use("/subscription", SubscriptionRouter);

export default RouterV1User;
