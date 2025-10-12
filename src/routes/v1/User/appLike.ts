import express from "express";
import AppLikeController from "../../../controller/User/AppLike";
import { asyncErrorHandler } from "../../../middleware";

const AppLikeRouter = express.Router();

AppLikeRouter.post("/like", asyncErrorHandler(AppLikeController.LikeApp));
AppLikeRouter.post("/dislike", asyncErrorHandler(AppLikeController.DislikeApp));

export default AppLikeRouter;
