import { NextFunction, Request, Response } from "express";
import BookmarkUsecase from "../../../usecase/User/Bookmark";

const GetBookmarks = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await BookmarkUsecase.GetBookmarks(req, res, next);
  } catch (e) {
    next(e);
  }
};

const CreateBookmark = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await BookmarkUsecase.CreateBookmark(req, res, next);
  } catch (e) {
    next(e);
  }
};

const RenameBookmark = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await BookmarkUsecase.RenameBookmark(req, res, next);
  } catch (e) {
    next(e);
  }
};

const DeleteBookmark = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await BookmarkUsecase.DeleteBookmark(req, res, next);
  } catch (e) {
    next(e);
  }
};

const AddScreen = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await BookmarkUsecase.AddScreen(req, res, next);
  } catch (e) {
    next(e);
  }
};

const RemoveScreen = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await BookmarkUsecase.RemoveScreen(req, res, next);
  } catch (e) {
    next(e);
  }
};

const UpdateScreen = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await BookmarkUsecase.UpdateScreen(req, res, next);
  } catch (e) {
    next(e);
  }
};

const CheckScreen = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await BookmarkUsecase.CheckScreen(req, res, next);
  } catch (e) {
    next(e);
  }
};

const BookmarkController = {
  GetBookmarks,
  CreateBookmark,
  RenameBookmark,
  DeleteBookmark,
  AddScreen,
  RemoveScreen,
  UpdateScreen,
  CheckScreen,
};

export default BookmarkController;
