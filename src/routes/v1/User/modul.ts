import express from "express";
import ModulController from "../../../controller/User/Modul";
import { asyncErrorHandler } from "../../../middleware";

const ModulRouter = express.Router();

ModulRouter.get("/get-list", asyncErrorHandler(ModulController.GetList));
ModulRouter.get("/detail/:modulId", asyncErrorHandler(ModulController.GetById));

export default ModulRouter;
