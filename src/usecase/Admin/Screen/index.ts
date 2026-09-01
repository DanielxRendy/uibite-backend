import { NextFunction, Response } from "express";
import path from "path";
import { MODULE_NAME } from "../../../constant/app";
import {
  ERR_NOT_FOUND,
  SUCCESS_CREATE,
  SUCCESS_DELETE,
  SUCCESS_GET_DETAIL,
  SUCCESS_GET_LIST,
  SUCCESS_UPDATE,
} from "../../../constant/message";
import Modul from "../../../models/modul";
import Screen from "../../../models/screen";
import ScreenCategory from "../../../models/screenCategory";
import App from "../../../models/app";
import { sendResponse } from "../../../utils/express";
import { convertToWebp } from "../../../utils/imageConverter";
import { ObjectId } from "../../../utils/mongoose";
import { analyzeScreenWithAI } from "../../../lib/geminiScreen";
import { extractOcrText } from "../../../lib/ocrScreen";
import { ImportAppium } from "./importAppium";

const SCREEN_ANALYZE_DELAY_MS = 500;

async function autoAnalyzeScreen(screenId: string): Promise<void> {
  try {
    const screen = await Screen.findById(screenId)
      .populate("modul", "name")
      .populate("category", "name")
      .populate("app", "name");

    if (!screen || !screen.image) return;

    const result = await analyzeScreenWithAI({
      name: screen.name,
      description: screen.description,
      tags: screen.tags,
      imagePath: screen.image,
      appName: (screen.app as any)?.name ?? "",
      modulName: (screen.modul as any)?.name ?? "",
      categoryName: (screen.category as any)?.name ?? "",
    });

    if (!result.data) return;

    const d = result.data;
    await Screen.findByIdAndUpdate(screenId, {
      $set: {
        aiAnalysis: {
          uxGoal: d.ux_goal,
          funnelStage: d.funnel_stage,
          designPatterns: d.design_patterns,
          weaknesses: d.weaknesses,
          psychologyPrinciples: d.psychology_principles,
          conversionRisk: d.conversion_risk,
          accessibilityIssues: d.accessibility_issues,
          screenType: d.screen_type ?? null,
          uiElements: d.ui_elements ?? [],
          visualStyle: d.visual_style ?? null,
          generatedAt: new Date(),
        },
      },
    });

    console.log(`[ScreenEnrich] AI analysis done: ${screenId} (${screen.name})`);
  } catch (err: any) {
    console.error(`[ScreenEnrich] autoAnalyzeScreen failed ${screenId}:`, err?.message);
  }
}

export const Create = async (
  data: {
    app: string;
    name: string;
    category: string;
    description: string;
    modul: string;
    tags: string[];
    uiPatterns: string[];
  },
  image: any,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const { app, name, category, description, modul, tags, uiPatterns } = data;
    let imagePath = "";
    if (image) {
      const originalPath = path.join(process.cwd(), image.path);
      const webpPath = await convertToWebp(originalPath);
      imagePath = webpPath.replace(process.cwd(), "");
    }

    const existingData = await Screen.create({
      app,
      name: name ?? image?.originalname ?? image?.filename ?? "",
      category,
      description,
      modul,
      tags,
      uiPatterns: uiPatterns ?? [],
      originalName: image?.originalname ?? image?.filename ?? "",
      image: imagePath,
      createdAt: new Date(),
      createdBy: userId,
    });

    // OCR + AI analysis — fire-and-forget, tidak block response
    if (imagePath) {
      const screenId = existingData._id.toString();

      extractOcrText(imagePath).then((ocrText) => {
        if (ocrText) {
          Screen.updateOne({ _id: screenId }, { $set: { ocrText } }).catch(() => {});
        }
      }).catch(() => {});

      setImmediate(() => autoAnalyzeScreen(screenId));
    }

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_CREATE(MODULE_NAME.SCREEN)
    );
  } catch (e) {
    next(e);
  }
};

const Update = async (
  screenId: string,
  data: {
    app: string;
    name: string;
    category: string;
    description: string;
    modul: string;
    isImageChange: boolean;
    tags: string[];
    uiPatterns: string[];
  },
  image: any,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const { app, name, category, description, modul, isImageChange, tags, uiPatterns } =
      data;

    const existingData = await Screen.findById(screenId);
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.SCREEN)
      );
    }

    let imagePath = existingData.image;
    if (image) {
      const originalPath = path.join(process.cwd(), image.path);
      const webpPath = await convertToWebp(originalPath);
      imagePath = webpPath.replace(process.cwd(), "");
    } else {
      if (isImageChange) {
        imagePath = "";
      }
    }

    existingData.app = app as any;
    existingData.modul = modul as any;
    existingData.tags = tags;
    existingData.uiPatterns = uiPatterns ?? [];
    existingData.name =
      name ?? image?.originalname ?? image?.filename ?? existingData.name ?? "";
    existingData.category = category as any;
    existingData.image = imagePath;
    existingData.originalName =
      image?.originalname ?? image?.filename ?? existingData.originalName ?? "";
    // image?.originalname
    //   ? sanitizeFilename(image.originalname)
    //   : existingData.originalName;
    existingData.description = description;
    existingData.updatedAt = new Date();
    existingData.updatedBy = ObjectId(userId);

    await existingData.save();

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_UPDATE(MODULE_NAME.SCREEN)
    );
  } catch (e) {
    next(e);
  }
};

const Delete = async (
  screenId: string,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const existingData = await Screen.findOne({
      _id: screenId,
      deletedAt: { $eq: null },
    });
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.SCREEN)
      );
    }

    existingData.deletedAt = new Date();
    existingData.deletedBy = ObjectId(userId);
    await existingData.save();
    return sendResponse(
      res,
      200,
      true,
      null,
      SUCCESS_DELETE(MODULE_NAME.SCREEN)
    );
  } catch (e) {
    next(e);
  }
};

const GetById = async (id: string, res: Response, next: NextFunction) => {
  try {
    const existingData = await Screen.findOne({
      _id: id,
      deletedAt: { $eq: null },
    });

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
    });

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

export const BulkUpload = async (
  data: {
    app: string;
    category: string;
    modul: string;
    filesName: string[];
    tags: string[];
    description: string;
    uiPatterns: string[];
  },
  screens: any,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const { app, category, modul, filesName, tags, description, uiPatterns } = data;

    const existingModul = await Modul.findById(modul);
    if (!existingModul) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.MODUL)
      );
    }
    // const categoryData = await ScreenCategory.findOne({
    //   _id: category,
    //   deletedAt: { $eq: null },
    // });

    const createdScreenIds: string[] = [];
    let i = 0;

    for (const image of screens) {
      if (image) {
        let filename = "";
        if (filesName[i]) {
          filename = filesName[i];
        }

        const originalPath = path.join(process.cwd(), image.path);
        const webpPath = await convertToWebp(originalPath);
        const imagePath = webpPath.replace(process.cwd(), "");

        const created = await Screen.create({
          app,
          category,
          modul,
          tags,
          uiPatterns: uiPatterns ?? [],
          description,
          originalName: image?.originalname ?? image?.filename ?? "",
          name: filename ?? image?.originalname ?? image?.filename ?? "",
          image: imagePath,
          createdAt: new Date(),
          createdBy: userId,
        });

        // OCR async — tidak block bulk upload loop
        if (imagePath) {
          extractOcrText(imagePath).then((ocrText) => {
            if (ocrText) {
              Screen.updateOne({ _id: created._id }, { $set: { ocrText } }).catch(() => {});
            }
          }).catch(() => {});
        }

        createdScreenIds.push(created._id.toString());
        i++;
      }
    }

    // AI analysis — sequential dengan delay agar tidak kena rate limit Gemini
    if (createdScreenIds.length > 0) {
      setImmediate(async () => {
        for (let idx = 0; idx < createdScreenIds.length; idx++) {
          await autoAnalyzeScreen(createdScreenIds[idx]);
          if (idx < createdScreenIds.length - 1) {
            await new Promise((r) => setTimeout(r, SCREEN_ANALYZE_DELAY_MS));
          }
        }
      });
    }

    return sendResponse(res, 200, true, null, SUCCESS_CREATE(MODULE_NAME.APP));
  } catch (e) {
    next(e);
  }
};

const UpdateOrder = async (
  data: {
    screens: {
      id: string;
      order: number;
    }[];
  },
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const { screens } = data;
    // Validasi input
    if (!screens || screens.length === 0) {
      return sendResponse(res, 400, false, null, "No screens to update");
    }

    // Validasi order numbers (harus non-negative)
    const orders = screens.map((s) => s.order);
    if (orders.some((o) => o < 0)) {
      return sendResponse(
        res,
        400,
        false,
        null,
        "Order number cannot be negative"
      );
    }

    // Extract screen IDs
    const screenIds = screens.map((s) => s.id);

    // Bulk find semua screens sekaligus (lebih efisien)
    const existingScreens = await Screen.find({
      _id: { $in: screenIds },
      deletedAt: { $eq: null },
    });

    // Cek apakah ada ID yang tidak ditemukan
    if (existingScreens.length !== screenIds.length) {
      const foundIds = existingScreens.map((s) => s._id.toString());
      const notFoundIds = screenIds.filter((id) => !foundIds.includes(id));
      return sendResponse(
        res,
        400,
        false,
        { notFoundIds },
        `Screens not found: ${notFoundIds.join(", ")}`
      );
    }

    // // Buat map untuk quick lookup
    // const orderMap = new Map(
    //   screens.map(s => [s.id, s.order])
    // );

    // // Update semua screens menggunakan bulkWrite (lebih efisien)
    // const bulkOps = existingScreens.map(screen => ({
    //   updateOne: {
    //     filter: { _id: screen._id },
    //     update: {
    //       $set: {
    //         order: orderMap.get(screen._id.toString()),
    //         updatedAt: new Date(),
    //         updatedBy: ObjectId(userId)
    //       }
    //     }
    //   }
    // }));

    // await Screen.bulkWrite(bulkOps);

    for (const screen of screens) {
      const existing = await Screen.findById(screen.id);
      if (existing) {
        existing.order = screen.order;

        existing.updatedAt = new Date();
        existing.updatedBy = ObjectId(userId);
        existing.save();
      }
    }

    return sendResponse(
      res,
      200,
      true,
      { updatedCount: existingScreens.length },
      SUCCESS_UPDATE(MODULE_NAME.SCREEN)
    );
  } catch (e) {
    next(e);
  }
};

const AnalyzeScreen = async (
  screenId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const screen = await Screen.findOne({ _id: screenId, deletedAt: null })
      .populate("modul", "name")
      .populate("category", "name")
      .populate("app", "name");

    if (!screen) {
      return sendResponse(res, 404, false, null, ERR_NOT_FOUND(MODULE_NAME.SCREEN));
    }

    const appName = (screen.app as any)?.name ?? "";
    const modulName = (screen.modul as any)?.name ?? "";
    const categoryName = (screen.category as any)?.name ?? "";

    const result = await analyzeScreenWithAI({
      name: screen.name,
      description: screen.description,
      tags: screen.tags,
      imagePath: screen.image,
      appName,
      modulName,
      categoryName,
    });

    if (!result.data) {
      return sendResponse(res, 500, false, null, "AI analysis failed. Please try again.");
    }

    // Run AI analysis + OCR in parallel for speed
    const [, ocrText] = await Promise.all([
      Promise.resolve(), // placeholder — result already resolved above
      extractOcrText(screen.image),
    ]);

    const analysisData = result.data;
    screen.aiAnalysis = {
      uxGoal: analysisData.ux_goal,
      funnelStage: analysisData.funnel_stage,
      designPatterns: analysisData.design_patterns,
      weaknesses: analysisData.weaknesses,
      psychologyPrinciples: analysisData.psychology_principles,
      conversionRisk: analysisData.conversion_risk,
      accessibilityIssues: analysisData.accessibility_issues,
      generatedAt: new Date(),
      screenType: analysisData.screen_type ?? null,
      uiElements: analysisData.ui_elements ?? [],
      visualStyle: analysisData.visual_style ?? null,
    } as any;

    if (ocrText) (screen as any).ocrText = ocrText;

    await screen.save();

    return sendResponse(res, 200, true, screen.aiAnalysis, "AI analysis completed");
  } catch (e) {
    next(e);
  }
};

const ScreenUsecase = {
  Create,
  Delete,
  GetById,
  GetList,
  Update,
  BulkUpload,
  UpdateOrder,
  AnalyzeScreen,
  ImportAppium,
};
export default ScreenUsecase;
