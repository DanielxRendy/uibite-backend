import express from "express";
import AiUsageController from "../../../controller/Admin/AiUsage";
import { asyncErrorHandler } from "../../../middleware";
import { isAuth } from "../../../middleware/userAuth";

const AiUsageRouter = express.Router();

// GET /admin/ai-usage?days=30
AiUsageRouter.get("/", asyncErrorHandler(isAuth()), asyncErrorHandler(AiUsageController.GetStats));

export default AiUsageRouter;
