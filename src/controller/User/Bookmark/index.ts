import { NextFunction, Request, Response } from "express";
import BookmarkUsecase from "../../../usecase/User/Bookmark";

const GetBookmarks = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await BookmarkUsecase.GetBookmarks(req, res, next);
  } catch (e) {
    next(e);
  }
};

const GetFolders = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await BookmarkUsecase.GetFolders(req, res, next);
  } catch (e) {
    next(e);
  }
};

const GetTags = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await BookmarkUsecase.GetTags(req, res, next);
  } catch (e) {
    next(e);
  }
};

const SaveBookmark = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await BookmarkUsecase.SaveBookmark(req, res, next);
  } catch (e) {
    next(e);
  }
};

const RemoveBookmark = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await BookmarkUsecase.RemoveBookmark(req, res, next);
  } catch (e) {
    next(e);
  }
};

const UpdateFolder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await BookmarkUsecase.UpdateFolder(req, res, next);
  } catch (e) {
    next(e);
  }
};

const UpdateNote = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await BookmarkUsecase.UpdateNote(req, res, next);
  } catch (e) {
    next(e);
  }
};

const CreateFolder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await BookmarkUsecase.CreateFolder(req, res, next);
  } catch (e) {
    next(e);
  }
};

const RenameFolder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await BookmarkUsecase.RenameFolder(req, res, next);
  } catch (e) {
    next(e);
  }
};

const DeleteFolder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await BookmarkUsecase.DeleteFolder(req, res, next);
  } catch (e) {
    next(e);
  }
};

const BookmarkController = {
  GetBookmarks,
  GetFolders,
  GetTags,
  CreateFolder,
  SaveBookmark,
  RemoveBookmark,
  UpdateFolder,
  UpdateNote,
  RenameFolder,
  DeleteFolder,
};

export default BookmarkController;
