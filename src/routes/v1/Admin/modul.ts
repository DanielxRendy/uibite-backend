import express from "express";
import ModulController from "../../../controller/Admin/Modul";
import { asyncErrorHandler } from "../../../middleware";
import { isAuth } from "../../../middleware/userAuth";

const ModulRouter = express.Router();

ModulRouter.post(
  "/create",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(ModulController.Create)
);

ModulRouter.put(
  "/update",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(ModulController.Update)
);

ModulRouter.delete(
  "/delete/:modulId",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(ModulController.Delete)
);

ModulRouter.get(
  "/detail/:modulId",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(ModulController.GetById)
);

ModulRouter.get(
  "/get-list",
  asyncErrorHandler(isAuth()),
  asyncErrorHandler(ModulController.GetList)
);

export default ModulRouter;
