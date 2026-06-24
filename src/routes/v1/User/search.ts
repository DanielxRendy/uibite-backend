import express from "express";
import SearchController from "../../../controller/User/Search";
import { asyncErrorHandler } from "../../../middleware";
import { smartSearchLimiter } from "../../../middleware/searchRateLimit";

const SearchRouter = express.Router();

// Public — available to Free, Pro, and anonymous users alike.
SearchRouter.post("/smart", smartSearchLimiter, asyncErrorHandler(SearchController.SmartSearch));

export default SearchRouter;
