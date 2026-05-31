import express from "express";
import BookmarkController from "../../../controller/User/Bookmark";
import { asyncErrorHandler } from "../../../middleware";

const BookmarkRouter = express.Router();

// Static routes must come before /:screenId to avoid param collision
BookmarkRouter.get("/folders", asyncErrorHandler(BookmarkController.GetFolders));
BookmarkRouter.post("/folders/new", asyncErrorHandler(BookmarkController.CreateFolder));
BookmarkRouter.get("/tags", asyncErrorHandler(BookmarkController.GetTags));
BookmarkRouter.get("/", asyncErrorHandler(BookmarkController.GetBookmarks));
BookmarkRouter.post("/", asyncErrorHandler(BookmarkController.SaveBookmark));

// Per-screen routes
BookmarkRouter.delete("/:screenId", asyncErrorHandler(BookmarkController.RemoveBookmark));
BookmarkRouter.patch("/:screenId/folder", asyncErrorHandler(BookmarkController.UpdateFolder));
BookmarkRouter.patch("/:screenId/note", asyncErrorHandler(BookmarkController.UpdateNote));

// Folder management
BookmarkRouter.patch("/folders/:oldName", asyncErrorHandler(BookmarkController.RenameFolder));
BookmarkRouter.delete("/folders/:name", asyncErrorHandler(BookmarkController.DeleteFolder));

export default BookmarkRouter;
