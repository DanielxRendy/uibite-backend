import express from "express";
import BookmarkController from "../../../controller/User/Bookmark";
import { asyncErrorHandler } from "../../../middleware";

const BookmarkRouter = express.Router();

// Collection-level routes
BookmarkRouter.get("/check", asyncErrorHandler(BookmarkController.CheckScreen));
BookmarkRouter.get("/", asyncErrorHandler(BookmarkController.GetBookmarks));
BookmarkRouter.post("/", asyncErrorHandler(BookmarkController.CreateBookmark));
BookmarkRouter.patch("/:bookmarkId", asyncErrorHandler(BookmarkController.RenameBookmark));
BookmarkRouter.delete("/:bookmarkId", asyncErrorHandler(BookmarkController.DeleteBookmark));

// Screen-level routes within a bookmark
BookmarkRouter.post("/:bookmarkId/screens", asyncErrorHandler(BookmarkController.AddScreen));
BookmarkRouter.delete("/:bookmarkId/screens/:screenId", asyncErrorHandler(BookmarkController.RemoveScreen));
BookmarkRouter.patch("/:bookmarkId/screens/:screenId", asyncErrorHandler(BookmarkController.UpdateScreen));

export default BookmarkRouter;
