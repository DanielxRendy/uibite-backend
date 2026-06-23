import { NextFunction, Request, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import {
  ERR_NOT_FOUND,
  SUCCESS_GET_DETAIL,
  SUCCESS_GET_LIST,
} from "../../../constant/message";
import Screen from "../../../models/screen";
import { sendResponse } from "../../../utils/express";
import archiver from "archiver";
import path from "path";
import fs from "fs";
import User from "../../../models/user";
import { isUserPro } from "../../../utils/subscriptionHelper";

const GetById = async (id: string, res: Response, next: NextFunction) => {
  try {
    const existingData = await Screen.findOne({
      _id: id,
      deletedAt: { $eq: null },
    })
      .populate("modul", "_id name")
      .populate("app", "_id name");

    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.SCREEN)
      );
    }

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_GET_DETAIL(MODULE_NAME.SCREEN)
    );
  } catch (e) {
    next(e);
  }
};

const GetList = async (
  filters: {
    appId: String;
  },
  res: Response,
  next: NextFunction
) => {
  try {
    const searchQuery = filters.appId
      ? {
          app: filters.appId,
        }
      : {};

    const detailData = await Screen.find({
      ...searchQuery,
      deletedAt: { $eq: null },
    })
      .populate("modul", "_id name")
      .populate("app", "_id name");

    return sendResponse(
      res,
      200,
      true,
      detailData,
      SUCCESS_GET_LIST(MODULE_NAME.SCREEN)
    );
  } catch (e) {
    next(e);
  }
};

const Download = async (req: Request | any, res: Response, next: NextFunction) => {
  try {
    const { category, app } = req.query;
    console.log(" req.query", req.query);
    let isUserAuthenticated = false;
    let userId: any = null;
    const token = req.headers["screenboard-token"] || req.headers.authorization;
    const user = await User.findOne({ token: token });
    if (user) {
      isUserAuthenticated = true;
      userId = user._id;
    }

    // Plugin requests already passed isPluginAuth (active subscription
    // required); admins aren't customers, so neither is gated here.
    const isPluginRequest = Boolean(req.user?.id);
    const isAdmin = user?.userType === "administrator";

    if (!isPluginRequest && !isAdmin) {
      const isPro = await isUserPro(userId);
      if (!isPro) {
        return sendResponse(
          res,
          403,
          false,
          { blocked: true },
          "DOWNLOAD_REQUIRES_PRO"
        );
      }
    }

    if (!app && !category) {
      return sendResponse(
        res,
        400,
        false,
        null,
        "Please select App or Category"
      );
    }

    const filter: Record<string, any> = {
      deletedAt: { $eq: null },
    };
    if (category) filter.category = category;
    if (app) filter.app = app;

    console.log("Download filter:", filter);

    const screens = await Screen.find(filter)
      .limit(isUserAuthenticated ? 0 : 12)
      .lean();

    if (!screens.length) {
      return sendResponse(res, 400, false, null, "No images found.");
    }

    console.log(`Found ${screens.length} screens to download`);

    // Set headers before creating archive
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", "attachment; filename=screens.zip");
    res.setHeader("Transfer-Encoding", "chunked");

    const archive = archiver("zip", {
      zlib: { level: 9 },
    });

    // Track errors
    let archiveError = false;

    // Handle archive warnings
    archive.on("warning", (err) => {
      if (err.code === "ENOENT") {
        console.warn("Archive warning:", err);
      } else {
        console.error("Archive warning (critical):", err);
        archiveError = true;
      }
    });

    // Handle archive errors
    archive.on("error", (err) => {
      console.error("Archiver error:", err);
      archiveError = true;
      if (!res.headersSent) {
        res.status(500).json({ message: "Failed to create zip file" });
      }
    });

    // Pipe archive to response
    archive.pipe(res);

    // Add files to archive
    let addedFiles = 0;
    for (const screen of screens) {
      const imagePath = path.join(__dirname, "../../../../", screen.image);
      console.log("imagePath", imagePath);
      if (fs.existsSync(imagePath)) {
        const fileName = screen.originalName || path.basename(imagePath);
        console.log(`Adding file: ${fileName}`);

        archive.file(imagePath, {
          name: fileName,
        });
        addedFiles++;
      } else {
        console.warn(`File not found: ${imagePath}`);
      }
    }

    console.log(`Added ${addedFiles} files to archive`);

    if (addedFiles === 0) {
      archive.abort();
      if (!res.headersSent) {
        return sendResponse(
          res,
          400,
          false,
          null,
          "No valid image files found."
        );
      }
      return;
    }

    // Finalize archive (this is important!)
    await archive.finalize();

    console.log("Archive finalized successfully");
  } catch (e) {
    console.error("Download error:", e);
    next(e);
  }
};

const GetAiAnalysis = async (id: string, res: Response, next: NextFunction) => {
  try {
    const screen = await Screen.findOne({ _id: id, deletedAt: null })
      .select("aiAnalysis")
      .lean();

    if (!screen) {
      return sendResponse(res, 404, false, null, ERR_NOT_FOUND(MODULE_NAME.SCREEN));
    }

    return sendResponse(res, 200, true, screen.aiAnalysis ?? null, "AI analysis fetched");
  } catch (e) {
    next(e);
  }
};

const ScreenUsecase = {
  GetById,
  GetList,
  Download,
  GetAiAnalysis,
};
export default ScreenUsecase;
