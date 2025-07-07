import express from "express";
import RouterV1 from "./v1";

const AppRouter = express.Router();

AppRouter.use("/v1", RouterV1);

export default AppRouter;
