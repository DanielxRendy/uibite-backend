import express from "express";
import { uploadScreenshot } from "../../../config/multer";
import ScreenController from "../../../controller/Admin/Screen";
import { asyncErrorHandler } from "../../../middleware";
import { isAuth } from "../../../middleware/userAuth";

const ScreenRouter = express.Router();

ScreenRouter.post(
  "/create",
  asyncErrorHandler(isAuth()),
  uploadScreenshot.single("image"),
  asyncErrorHandler(ScreenController.Create)
);

ScreenRouter.put(
  "/update",
  asyncErrorHandler(isAuth()),
  uploadScreenshot.single("image"),
  asyncErrorHandler(ScreenController.Update)
);

ScreenRouter.delete(
  "/delete/:screenId",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(ScreenController.Delete)
);

ScreenRouter.get(
  "/detail/:screenId",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(ScreenController.GetById)
);

ScreenRouter.post(
  "/bulk-upload",
  asyncErrorHandler(isAuth()),
  uploadScreenshot.fields([
    {
      name: "screens",
      maxCount: 20,
    },
  ]),
  asyncErrorHandler(ScreenController.BulkUpload)
);

ScreenRouter.put(
  "/update-order",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(ScreenController.UpdateOrder)
);

ScreenRouter.get("/get-list", asyncErrorHandler(ScreenController.GetList));

ScreenRouter.post(
  "/analyze/:screenId",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(ScreenController.AnalyzeScreen)
);

export default ScreenRouter;
