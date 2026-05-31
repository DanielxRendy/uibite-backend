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

const getAuthUser = async (req: Request, res: Response) => {
  const token = req.headers["screenboard-token"] || req.headers.authorization;
  if (!token) return null;
  return User.findOne({ token, deletedAt: { $eq: null } });
};

const GetBookmarks = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getAuthUser(req, res);
    if (!user) {
      return sendResponse(res, 401, false, null, "Unauthorized: User not authenticated");
    }

    const { folder, tag, q, page = "1", limit = "20" } = req.query as Record<string, string>;

    const filter: Record<string, any> = {
      user: user._id,
      deletedAt: { $eq: null },
    };

    if (folder) filter.folder = folder;
    if (tag) filter.tags = tag;
    if (q) {
      filter.$or = [
        { name: { $regex: q, $options: "i" } },
        { appName: { $regex: q, $options: "i" } },
        { note: { $regex: q, $options: "i" } },
      ];
    }

    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
    const skip = (pageNum - 1) * limitNum;

    const [bookmarks, total] = await Promise.all([
      Bookmark.find(filter).sort({ savedAt: -1 }).skip(skip).limit(limitNum),
      Bookmark.countDocuments(filter),
    ]);

    return sendResponse(res, 200, true, {
      bookmarks,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    }, SUCCESS_GET_LIST("Bookmark"));
  } catch (e) {
    next(e);
  }
};

const GetFolders = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getAuthUser(req, res);
    if (!user) {
      return sendResponse(res, 401, false, null, "Unauthorized: User not authenticated");
    }

    // Folders derived from bookmarks (with real screen counts)
    const bookmarkFolders: { name: string; count: number }[] = await Bookmark.aggregate([
      { $match: { user: user._id, deletedAt: null } },
      { $group: { _id: "$folder", count: { $sum: 1 } } },
      { $project: { _id: 0, name: "$_id", count: 1 } },
    ]);

    // Merge with user-defined empty folders (count: 0 for those with no bookmarks yet)
    const bookmarkFolderNames = new Set(bookmarkFolders.map((f) => f.name));
    const emptyFolders = (user.customFolders ?? [])
      .filter((name: string) => !bookmarkFolderNames.has(name))
      .map((name: string) => ({ name, count: 0 }));

    const merged = [...bookmarkFolders, ...emptyFolders].sort((a, b) =>
      a.name.localeCompare(b.name)
    );

    return sendResponse(res, 200, true, merged, SUCCESS_GET_LIST("Folder"));
  } catch (e) {
    next(e);
  }
};

const CreateFolder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getAuthUser(req, res);
    if (!user) {
      return sendResponse(res, 401, false, null, "Unauthorized: User not authenticated");
    }

    const { name } = req.body;
    if (!name || !name.trim()) {
      return sendResponse(res, 400, false, null, "name is required");
    }

    const trimmed = name.trim();
    const existing = (user.customFolders ?? []).includes(trimmed);
    if (!existing) {
      user.customFolders = [...(user.customFolders ?? []), trimmed];
      await user.save();
    }

    return sendResponse(res, 201, true, { name: trimmed, count: 0 }, SUCCESS_CREATE("Folder"));
  } catch (e) {
    next(e);
  }
};

const GetTags = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getAuthUser(req, res);
    if (!user) {
      return sendResponse(res, 401, false, null, "Unauthorized: User not authenticated");
    }

    const result = await Bookmark.aggregate([
      { $match: { user: user._id, deletedAt: null } },
      { $unwind: "$tags" },
      { $group: { _id: "$tags" } },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, tag: "$_id" } },
    ]);

    const tags = result.map((r) => r.tag);

    return sendResponse(res, 200, true, tags, SUCCESS_GET_LIST("Tag"));
  } catch (e) {
    next(e);
  }
};

const SaveBookmark = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getAuthUser(req, res);
    if (!user) {
      return sendResponse(res, 401, false, null, "Unauthorized: User not authenticated");
    }

    const { screenId, image, name, appId, appName, folder, note, tags, moduleId, moduleName } =
      req.body;

    if (!screenId || !image || !name || !appId || !appName) {
      return sendResponse(res, 400, false, null, "screenId, image, name, appId, appName are required");
    }

    const folderName = (folder ?? "").trim() || "Saved";
    const now = new Date();

    const existing = await Bookmark.findOne({
      user: user._id,
      screenId,
      deletedAt: { $eq: null },
    });

    if (existing) {
      existing.image = image;
      existing.name = name;
      existing.appId = appId;
      existing.appName = appName;
      existing.folder = folderName;
      existing.note = note ?? "";
      existing.tags = Array.isArray(tags) ? tags : [];
      existing.moduleId = moduleId ?? null;
      existing.moduleName = moduleName ?? null;
      existing.savedAt = now;
      existing.updatedAt = now;
      existing.updatedBy = user._id;
      await existing.save();
      return sendResponse(res, 200, true, existing, SUCCESS_UPDATE("Bookmark"));
    }

    const bookmark = new Bookmark({
      user: user._id,
      screenId,
      image,
      name,
      appId,
      appName,
      folder: folderName,
      note: note ?? "",
      tags: Array.isArray(tags) ? tags : [],
      moduleId: moduleId ?? null,
      moduleName: moduleName ?? null,
      savedAt: now,
      createdAt: now,
      createdBy: user._id,
    });

    await bookmark.save();
    return sendResponse(res, 201, true, bookmark, SUCCESS_CREATE("Bookmark"));
  } catch (e) {
    next(e);
  }
};

const RemoveBookmark = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getAuthUser(req, res);
    if (!user) {
      return sendResponse(res, 401, false, null, "Unauthorized: User not authenticated");
    }

    const { screenId } = req.params;

    const bookmark = await Bookmark.findOne({
      user: user._id,
      screenId,
      deletedAt: { $eq: null },
    });

    if (!bookmark) {
      return sendResponse(res, 404, false, null, "Bookmark not found");
    }

    bookmark.deletedAt = new Date();
    bookmark.deletedBy = user._id;
    await bookmark.save();

    return sendResponse(res, 200, true, null, SUCCESS_DELETE("Bookmark"));
  } catch (e) {
    next(e);
  }
};

const UpdateFolder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getAuthUser(req, res);
    if (!user) {
      return sendResponse(res, 401, false, null, "Unauthorized: User not authenticated");
    }

    const { screenId } = req.params;
    const { folder } = req.body;

    if (!folder) {
      return sendResponse(res, 400, false, null, "folder is required");
    }

    const bookmark = await Bookmark.findOne({
      user: user._id,
      screenId,
      deletedAt: { $eq: null },
    });

    if (!bookmark) {
      return sendResponse(res, 404, false, null, "Bookmark not found");
    }

    bookmark.folder = folder.trim() || "Saved";
    bookmark.updatedAt = new Date();
    bookmark.updatedBy = user._id;
    await bookmark.save();

    return sendResponse(res, 200, true, bookmark, SUCCESS_UPDATE("Bookmark"));
  } catch (e) {
    next(e);
  }
};

const UpdateNote = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getAuthUser(req, res);
    if (!user) {
      return sendResponse(res, 401, false, null, "Unauthorized: User not authenticated");
    }

    const { screenId } = req.params;
    const { note } = req.body;

    const bookmark = await Bookmark.findOne({
      user: user._id,
      screenId,
      deletedAt: { $eq: null },
    });

    if (!bookmark) {
      return sendResponse(res, 404, false, null, "Bookmark not found");
    }

    bookmark.note = note ?? "";
    bookmark.updatedAt = new Date();
    bookmark.updatedBy = user._id;
    await bookmark.save();

    return sendResponse(res, 200, true, bookmark, SUCCESS_UPDATE("Bookmark"));
  } catch (e) {
    next(e);
  }
};

const RenameFolder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getAuthUser(req, res);
    if (!user) {
      return sendResponse(res, 401, false, null, "Unauthorized: User not authenticated");
    }

    const { oldName } = req.params;
    const { newName } = req.body;

    if (!newName || !newName.trim()) {
      return sendResponse(res, 400, false, null, "newName is required");
    }

    const trimmed = newName.trim();
    if (trimmed === oldName) {
      return sendResponse(res, 400, false, null, "New folder name is the same as old name");
    }

    await Bookmark.updateMany(
      { user: user._id, folder: oldName, deletedAt: null },
      { $set: { folder: trimmed, updatedAt: new Date(), updatedBy: user._id } }
    );

    // Also rename in user's customFolders if present
    if ((user.customFolders ?? []).includes(oldName)) {
      user.customFolders = (user.customFolders ?? []).map((f: string) =>
        f === oldName ? trimmed : f
      );
      await user.save();
    }

    return sendResponse(res, 200, true, null, SUCCESS_UPDATE("Folder"));
  } catch (e) {
    next(e);
  }
};

const DeleteFolder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getAuthUser(req, res);
    if (!user) {
      return sendResponse(res, 401, false, null, "Unauthorized: User not authenticated");
    }

    const { name } = req.params;
    const deleteScreens = req.query.deleteScreens === "true";
    const now = new Date();

    if (deleteScreens) {
      await Bookmark.updateMany(
        { user: user._id, folder: name, deletedAt: null },
        { $set: { deletedAt: now, deletedBy: user._id } }
      );
    } else {
      await Bookmark.updateMany(
        { user: user._id, folder: name, deletedAt: null },
        { $set: { folder: "Saved", updatedAt: now, updatedBy: user._id } }
      );
    }

    // Also remove from user's customFolders
    if ((user.customFolders ?? []).includes(name)) {
      user.customFolders = (user.customFolders ?? []).filter((f: string) => f !== name);
      await user.save();
    }

    return sendResponse(res, 200, true, null, SUCCESS_DELETE("Folder"));
  } catch (e) {
    next(e);
  }
};

const BookmarkUsecase = {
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

export default BookmarkUsecase;
