import express from "express";
import {
  adminPlansCreateController,
  adminPlansDeleteController,
  adminPlansDetailController,
  adminPlansGetListController,
  adminPlansUpdateController,
} from "../../../controller/Admin/Plans";
import { asyncErrorHandler } from "../../../middleware";
import { isAuth } from "../../../middleware/userAuth";

const PlansRouter = express.Router();

// All routes require admin authentication
PlansRouter.use(asyncErrorHandler(isAuth()));

PlansRouter.get("/get-list", asyncErrorHandler(adminPlansGetListController));
PlansRouter.post("/create", asyncErrorHandler(adminPlansCreateController));
PlansRouter.put("/update/:id", asyncErrorHandler(adminPlansUpdateController));
PlansRouter.delete(
  "/delete/:id",
  asyncErrorHandler(adminPlansDeleteController)
);
PlansRouter.get("/detail/:id", asyncErrorHandler(adminPlansDetailController));

export default PlansRouter;
