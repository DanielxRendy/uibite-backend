import express from "express";
import ModulController from "../../../controller/User/Modul";
import { asyncErrorHandler } from "../../../middleware";

const ModulRouter = express.Router();

ModulRouter.get("/get-list", asyncErrorHandler(ModulController.GetList));

export default ModulRouter;
