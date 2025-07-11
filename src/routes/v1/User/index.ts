import express from "express";
import AppRouter from "./app";
import ScreenRouter from "./screen";

const RouterV1User = express.Router();

RouterV1User.use("/screen", ScreenRouter);
RouterV1User.use("/app", AppRouter);

export default RouterV1User;
