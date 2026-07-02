import express from "express";
import Top10ConfigController from "../../../controller/Admin/Top10Config";
import { asyncErrorHandler } from "../../../middleware";
import { isAuth } from "../../../middleware/userAuth";

const Top10ConfigRouter = express.Router();

Top10ConfigRouter.get(
  "/detail",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(Top10ConfigController.GetConfig)
);

Top10ConfigRouter.put(
  "/update-mode",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(Top10ConfigController.UpdateMode)
);

Top10ConfigRouter.put(
  "/update-apps",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(Top10ConfigController.UpdateManualApps)
);

export default Top10ConfigRouter;
