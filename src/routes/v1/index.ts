import express from "express";
import RouterV1Amin from "./Admin";
import RouterV1User from "./User";
import PluginRouter from "./Plugin";

const RouterV1 = express.Router();

RouterV1.use("/admin", RouterV1Amin);
RouterV1.use("/user", RouterV1User);
RouterV1.use("/plugin", PluginRouter);

export default RouterV1;
