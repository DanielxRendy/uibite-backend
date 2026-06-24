import { NextFunction, Request, Response } from "express";
import SearchUsecase from "../../../usecase/User/Search";

const SmartSearch = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await SearchUsecase.SmartSearch(req, res, next);
  } catch (e) {
    next(e);
  }
};

const SearchController = { SmartSearch };
export default SearchController;
