import express from "express";
import CompareController from "../../../controller/User/Compare";
import { asyncErrorHandler } from "../../../middleware";

const CompareRouter = express.Router();

CompareRouter.get("/", asyncErrorHandler(CompareController.GetCompare));
CompareRouter.post("/", asyncErrorHandler(CompareController.AddToCompare));
// DELETE /compare (no params) = clear all — must be before /:appId
CompareRouter.delete("/", asyncErrorHandler(CompareController.ClearCompare));
CompareRouter.delete("/:appId", asyncErrorHandler(CompareController.RemoveFromCompare));

export default CompareRouter;
