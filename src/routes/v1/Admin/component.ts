import express from "express";
import ComponentController from "../../../controller/Admin/Component";
import { asyncErrorHandler } from "../../../middleware";
import { isAuth } from "../../../middleware/userAuth";
import { uploadComponent } from "../../../config/multer";

const ComponentRouter = express.Router();

ComponentRouter.post(
  "/create",
  asyncErrorHandler(isAuth()),
  uploadComponent.fields([
    {
      name: "screens",
      maxCount: 20,
    },
  ]),
  asyncErrorHandler(ComponentController.Create)
);

ComponentRouter.put(
  "/update",
  asyncErrorHandler(isAuth()),
  uploadComponent.fields([
    {
      name: "screens",
      maxCount: 20,
    },
  ]),
  asyncErrorHandler(ComponentController.Update)
);

ComponentRouter.delete(
  "/delete/:componentId",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(ComponentController.Delete)
);

ComponentRouter.get(
  "/detail/:componentId",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(ComponentController.GetById)
);

ComponentRouter.get(
  "/get-list",
  asyncErrorHandler(ComponentController.GetList)
);

export default ComponentRouter;
