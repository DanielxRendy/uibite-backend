import express from "express";
import RouterV1Amin from "./Admin";
import RouterV1User from "./User";

const RouterV1 = express.Router();

RouterV1.use("/admin", RouterV1Amin);
RouterV1.use("/user", RouterV1User);

export default RouterV1;
