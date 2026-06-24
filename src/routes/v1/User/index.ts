import express from "express";
import AppRouter from "./app";
import AppLikeRouter from "./appLike";
import AuthRouter from "./auth";
import BookmarkRouter from "./bookmark";
import CategoryRouter from "./category";
import CompareRouter from "./compare";
import GlobalComponentRouter from "./globalComponent";
import ModulRouter from "./modul";
import ScreenRouter from "./screen";
import SearchRouter from "./search";
import SubcategoryRouter from "./subcategory";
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
RouterV1User.use("/global-component", GlobalComponentRouter);
RouterV1User.use("/bookmarks", BookmarkRouter);
RouterV1User.use("/compare", CompareRouter);
RouterV1User.use("/search", SearchRouter);
export default RouterV1User;
