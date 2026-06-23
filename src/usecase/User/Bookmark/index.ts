import { NextFunction, Request, Response } from "express";
import User from "../../../models/user";
import Bookmark from "../../../models/bookmark";
import {
  SUCCESS_CREATE,
  SUCCESS_DELETE,
  SUCCESS_GET_LIST,
  SUCCESS_UPDATE,
} from "../../../constant/message";
import { sendResponse } from "../../../utils/express";
import { isUserPro } from "../../../utils/subscriptionHelper";

const FREE_SCREENS_PER_FOLDER = 3;

const getAuthUser = async (req: Request) => {
  const token = req.headers["screenboard-token"] || req.headers.authorization;
  if (!token) return null;
  return User.findOne({ token, deletedAt: { $eq: null } });
};

// GET / — list all bookmark collections for the user
const GetBookmarks = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getAuthUser(req);
    if (!user) return sendResponse(res, 401, false, null, "Unauthorized");

    const bookmarks = await Bookmark.find({
      user: user._id,
      deletedAt: null,
    }).sort({ createdAt: -1 });

    return sendResponse(res, 200, true, bookmarks, SUCCESS_GET_LIST("Bookmark"));
  } catch (e) {
    next(e);
  }
};

// POST / — create a new bookmark collection
const CreateBookmark = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getAuthUser(req);
    if (!user) return sendResponse(res, 401, false, null, "Unauthorized");

    const { name } = req.body;
    if (!name || !String(name).trim()) {
      return sendResponse(res, 400, false, null, "name is required");
    }

    const trimmed = String(name).trim();

    const existing = await Bookmark.findOne({
      user: user._id,
      name: trimmed,
      deletedAt: null,
    });
    if (existing) {
      return sendResponse(res, 409, false, null, "A bookmark with this name already exists");
    }

    const now = new Date();
    const bookmark = new Bookmark({
      user: user._id,
      name: trimmed,
      screens: [],
      createdAt: now,
      createdBy: user._id,
    });

    await bookmark.save();
    return sendResponse(res, 201, true, bookmark, SUCCESS_CREATE("Bookmark"));
  } catch (e) {
    next(e);
  }
};

// PATCH /:bookmarkId — rename a bookmark collection
const RenameBookmark = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getAuthUser(req);
    if (!user) return sendResponse(res, 401, false, null, "Unauthorized");

    const { bookmarkId } = req.params;
    const { name } = req.body;

    if (!name || !String(name).trim()) {
      return sendResponse(res, 400, false, null, "name is required");
    }

    const trimmed = String(name).trim();

    const bookmark = await Bookmark.findOne({
      _id: bookmarkId,
      user: user._id,
      deletedAt: null,
    });
    if (!bookmark) return sendResponse(res, 404, false, null, "Bookmark not found");

    const duplicate = await Bookmark.findOne({
      user: user._id,
      name: trimmed,
      deletedAt: null,
      _id: { $ne: bookmarkId },
    });
    if (duplicate) {
      return sendResponse(res, 409, false, null, "A bookmark with this name already exists");
    }

    bookmark.name = trimmed;
    bookmark.updatedAt = new Date();
    bookmark.updatedBy = user._id;
    await bookmark.save();

    return sendResponse(res, 200, true, bookmark, SUCCESS_UPDATE("Bookmark"));
  } catch (e) {
    next(e);
  }
};

// DELETE /:bookmarkId — soft-delete a bookmark collection
const DeleteBookmark = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getAuthUser(req);
    if (!user) return sendResponse(res, 401, false, null, "Unauthorized");

    const { bookmarkId } = req.params;

    const bookmark = await Bookmark.findOne({
      _id: bookmarkId,
      user: user._id,
      deletedAt: null,
    });
    if (!bookmark) return sendResponse(res, 404, false, null, "Bookmark not found");

    bookmark.deletedAt = new Date();
    bookmark.deletedBy = user._id;
    await bookmark.save();

    return sendResponse(res, 200, true, null, SUCCESS_DELETE("Bookmark"));
  } catch (e) {
    next(e);
  }
};

// POST /:bookmarkId/screens — add a screen to a bookmark
const AddScreen = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getAuthUser(req);
    if (!user) return sendResponse(res, 401, false, null, "Unauthorized");

    const { bookmarkId } = req.params;
    const { screenId, image, name, appId, appName, moduleId, moduleName, note, tags } = req.body;

    if (!screenId || !image || !name || !appId || !appName) {
      return sendResponse(res, 400, false, null, "screenId, image, name, appId, appName are required");
    }

    const bookmark = await Bookmark.findOne({
      _id: bookmarkId,
      user: user._id,
      deletedAt: null,
    });
    if (!bookmark) return sendResponse(res, 404, false, null, "Bookmark not found");

    const alreadyExists = bookmark.screens.some((s) => s.screenId === screenId);
    if (alreadyExists) {
      return sendResponse(res, 409, false, null, "Screen already in this bookmark");
    }

    const isPro = await isUserPro(String(user._id));

    if (!isPro && bookmark.screens.length >= FREE_SCREENS_PER_FOLDER) {
      return sendResponse(
        res,
        403,
        false,
        { blocked: true, limit: FREE_SCREENS_PER_FOLDER },
        "BOOKMARK_LIMIT_REACHED"
      );
    }

    const screen = {
      screenId,
      image,
      name,
      appId,
      appName,
      moduleId: moduleId ?? null,
      moduleName: moduleName ?? null,
      note: isPro ? note ?? "" : "", // notes are a Pro feature
      tags: Array.isArray(tags) ? tags : [],
      savedAt: new Date(),
    };

    bookmark.screens.push(screen as any);
    bookmark.updatedAt = new Date();
    bookmark.updatedBy = user._id;
    await bookmark.save();

    return sendResponse(res, 201, true, bookmark, SUCCESS_CREATE("Screen"));
  } catch (e) {
    next(e);
  }
};

// DELETE /:bookmarkId/screens/:screenId — remove a screen from a bookmark
const RemoveScreen = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getAuthUser(req);
    if (!user) return sendResponse(res, 401, false, null, "Unauthorized");

    const { bookmarkId, screenId } = req.params;

    const bookmark = await Bookmark.findOne({
      _id: bookmarkId,
      user: user._id,
      deletedAt: null,
    });
    if (!bookmark) return sendResponse(res, 404, false, null, "Bookmark not found");

    const before = bookmark.screens.length;
    bookmark.screens = bookmark.screens.filter((s) => s.screenId !== screenId) as any;

    if (bookmark.screens.length === before) {
      return sendResponse(res, 404, false, null, "Screen not found in this bookmark");
    }

    bookmark.updatedAt = new Date();
    bookmark.updatedBy = user._id;
    await bookmark.save();

    return sendResponse(res, 200, true, bookmark, SUCCESS_DELETE("Screen"));
  } catch (e) {
    next(e);
  }
};

// PATCH /:bookmarkId/screens/:screenId — update note and/or tags for a screen
const UpdateScreen = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getAuthUser(req);
    if (!user) return sendResponse(res, 401, false, null, "Unauthorized");

    const { bookmarkId, screenId } = req.params;
    const { note, tags } = req.body;

    const bookmark = await Bookmark.findOne({
      _id: bookmarkId,
      user: user._id,
      deletedAt: null,
    });
    if (!bookmark) return sendResponse(res, 404, false, null, "Bookmark not found");

    const screen = bookmark.screens.find((s) => s.screenId === screenId);
    if (!screen) return sendResponse(res, 404, false, null, "Screen not found in this bookmark");

    if (note !== undefined && note !== "") {
      const isPro = await isUserPro(String(user._id));
      if (!isPro) {
        return sendResponse(res, 403, false, { blocked: true }, "NOTES_REQUIRE_PRO");
      }
      screen.note = note;
    } else if (note !== undefined) {
      screen.note = note;
    }
    if (tags !== undefined) screen.tags = Array.isArray(tags) ? tags : [];

    bookmark.updatedAt = new Date();
    bookmark.updatedBy = user._id;
    await bookmark.save();

    return sendResponse(res, 200, true, bookmark, SUCCESS_UPDATE("Screen"));
  } catch (e) {
    next(e);
  }
};

// GET /check?screenId=xxx — returns which bookmarks contain this screen
const CheckScreen = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getAuthUser(req);
    if (!user) return sendResponse(res, 401, false, null, "Unauthorized");

    const { screenId } = req.query as { screenId: string };
    if (!screenId) {
      return sendResponse(res, 400, false, null, "screenId is required");
    }

    const bookmarks = await Bookmark.find({
      user: user._id,
      deletedAt: null,
      "screens.screenId": screenId,
    }).select("_id name");

    return sendResponse(res, 200, true, bookmarks, SUCCESS_GET_LIST("Bookmark"));
  } catch (e) {
    next(e);
  }
};

const BookmarkUsecase = {
  GetBookmarks,
  CreateBookmark,
  RenameBookmark,
  DeleteBookmark,
  AddScreen,
  RemoveScreen,
  UpdateScreen,
  CheckScreen,
};

export default BookmarkUsecase;
