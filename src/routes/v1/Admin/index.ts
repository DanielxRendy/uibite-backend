import express from "express";
import ScreenRouter from "./screen";
import AuthRouter from "./auth";
import ModulRouter from "./modul";
import AppRouter from "./app";

const RouterV1Amin = express.Router();

RouterV1Amin.use("/screen", ScreenRouter);
RouterV1Amin.use("/auth", AuthRouter);
RouterV1Amin.use("/app", AppRouter);
RouterV1Amin.use("/modul", ModulRouter);

export default RouterV1Amin;
