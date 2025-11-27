import express from "express";
import GlobalComponentController from "../../../controller/Admin/GlobalComponent";
import { asyncErrorHandler } from "../../../middleware";
import { isAuth } from "../../../middleware/userAuth";
import { uploadGlobalComponent } from "../../../config/multer";

const GlobalComponentRouter = express.Router();

GlobalComponentRouter.post(
  "/create",
  asyncErrorHandler(isAuth()),
  uploadGlobalComponent.fields([
    {
      name: "screenshots",
      maxCount: 10,
    },
  ]),
  asyncErrorHandler(GlobalComponentController.Create)
);

GlobalComponentRouter.put(
  "/update",
  asyncErrorHandler(isAuth()),
  uploadGlobalComponent.fields([
    {
      name: "screenshots",
      maxCount: 10,
    },
  ]),
  asyncErrorHandler(GlobalComponentController.Update)
);

GlobalComponentRouter.delete(
  "/delete/:globalComponentId",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(GlobalComponentController.Delete)
);

GlobalComponentRouter.get(
  "/detail/:globalComponentId",
  asyncErrorHandler(GlobalComponentController.GetById)
);

GlobalComponentRouter.get(
  "/get-list",
  asyncErrorHandler(GlobalComponentController.GetList)
);

export default GlobalComponentRouter;
