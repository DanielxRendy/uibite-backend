import express from "express";
import RouterV1Amin from "./Admin";

const RouterV1 = express.Router();

RouterV1.use("/admin", RouterV1Amin);

export default RouterV1;
