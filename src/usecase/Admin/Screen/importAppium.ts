import { NextFunction, Response } from "express";
import path from "path";
import { SCREEN_TYPE_CANONICAL } from "../../../lib/geminiScreen";
import { generateScreenMetadata } from "../../../lib/geminiMetadata";
import { extractOcrText } from "../../../lib/ocrScreen";
import App from "../../../models/app";
import Modul from "../../../models/modul";
import Screen from "../../../models/screen";
import ScreenCategory from "../../../models/screenCategory";
import { ScreenType } from "../../../interface/IScreen";
import { sendResponse } from "../../../utils/express";
import { convertToWebp } from "../../../utils/imageConverter";
import { ObjectId } from "../../../utils/mongoose";

interface AppiumManifestApp {
  packageName: string;
  apkVersion?: string;
  versionCode?: number;
  sourceRun: string;
  exportedAt?: string;
}

interface AppiumManifestScreenProvenance {
  sourceRaw: string;
  screenHash?: string;
  activity?: string;
  parentHint?: string;
  isOverlay?: boolean;
}

interface AppiumManifestScreen {
  imageFile: string;
  category: string;
  description?: string;
  order?: number;
  provenance: AppiumManifestScreenProvenance;
}

interface AppiumManifest {
  formatVersion: number;
  app: AppiumManifestApp;
  screens: AppiumManifestScreen[];
}

export const ImportAppium = async (
  manifestRaw: string,
  imageFiles: Express.Multer.File[],
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    // Parse manifest JSON
    let manifest: AppiumManifest;
    try {
      manifest = JSON.parse(manifestRaw);
    } catch {
      return sendResponse(res, 400, false, null, "Manifest JSON tidak valid");
    }

    if (!manifest?.app?.packageName) {
      return sendResponse(res, 400, false, null, "manifest.app.packageName wajib diisi");
    }
    if (!manifest?.app?.sourceRun) {
      return sendResponse(res, 400, false, null, "manifest.app.sourceRun wajib diisi");
    }
    if (!Array.isArray(manifest.screens) || manifest.screens.length === 0) {
      return sendResponse(res, 400, false, null, "manifest.screens tidak boleh kosong");
    }

    // 1. Cek App berdasarkan packageName — tidak boleh membuat App baru
    const app = await App.findOne({ packageName: manifest.app.packageName, deletedAt: null });
    if (!app) {
      return sendResponse(
        res,
        400,
        false,
        null,
        `App dengan packageName "${manifest.app.packageName}" tidak ditemukan. Buat App beserta icon dan package name secara manual terlebih dahulu.`
      );
    }

    // 2. Resolve modul "Unsorted - <nama app>", buat jika belum ada
    const modulName = `Unsorted - ${app.name}`;
    let modul = await Modul.findOne({ name: modulName, deletedAt: null });
    if (!modul) {
      modul = await Modul.create({
        name: modulName,
        flowType: null,
        createdAt: new Date(),
        createdBy: ObjectId(userId),
      });
    }

    // 3. Validasi semua kategori terhadap 38 canonical values, resolve/create ScreenCategory
    const uniqueCategories = [...new Set(manifest.screens.map((s) => s.category))];

    const invalidCategories = uniqueCategories.filter(
      (c) => !SCREEN_TYPE_CANONICAL.includes(c as ScreenType)
    );
    if (invalidCategories.length > 0) {
      return sendResponse(
        res,
        400,
        false,
        null,
        `Kategori tidak valid: ${invalidCategories.join(", ")}. Harus salah satu dari 38 canonical screen types.`
      );
    }

    const categoryMap = new Map<string, string>();
    const categoriesCreated: Array<{ id: string; name: string; screenType: string }> = [];

    for (const catName of uniqueCategories) {
      let cat = await ScreenCategory.findOne({ name: catName });
      if (!cat) {
        cat = await ScreenCategory.create({
          name: catName,
          createdAt: new Date(),
          createdBy: ObjectId(userId),
        });
        categoriesCreated.push({ id: cat._id.toString(), name: catName, screenType: catName });
      }
      categoryMap.set(catName, cat._id.toString());
    }

    // 4. Warning jika app sudah punya screen dari sourceRun yang sama
    const warnings: string[] = [];
    const existingFromRun = await Screen.findOne({
      "provenance.packageName": manifest.app.packageName,
      "provenance.sourceRun": manifest.app.sourceRun,
      deletedAt: null,
    });
    if (existingFromRun) {
      warnings.push(
        `App sudah memiliki screen dari sourceRun ${manifest.app.sourceRun}`
      );
    }

    // 5. Build lookup map: original filename -> uploaded file
    const imageMap = new Map<string, Express.Multer.File>();
    for (const file of imageFiles) {
      imageMap.set(file.originalname, file);
    }

    // 6. Proses insert per screen — idempoten, skip duplikat
    let created = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (const screenData of manifest.screens) {
      try {
        const duplicate = await Screen.findOne({
          "provenance.packageName": manifest.app.packageName,
          "provenance.sourceRun": manifest.app.sourceRun,
          "provenance.sourceRaw": screenData.provenance.sourceRaw,
        });

        if (duplicate) {
          skipped++;
          continue;
        }

        const imageFile = imageMap.get(screenData.imageFile);
        if (!imageFile) {
          errors.push(`File gambar tidak ditemukan: ${screenData.imageFile}`);
          continue;
        }

        const originalPath = path.join(process.cwd(), imageFile.path);
        const webpPath = await convertToWebp(originalPath);
        const imagePath = webpPath.replace(process.cwd(), "");

        const categoryId = categoryMap.get(screenData.category)!;

        const screen = await Screen.create({
          app: app._id,
          modul: modul._id,
          name: screenData.imageFile,
          category: categoryId,
          image: imagePath,
          description: screenData.description ?? "",
          originalName: screenData.imageFile,
          order: screenData.order,
          aiAnalysis: {
            screenType: screenData.category as ScreenType,
          },
          provenance: {
            packageName: manifest.app.packageName,
            apkVersion: manifest.app.apkVersion ?? null,
            sourceRun: manifest.app.sourceRun,
            sourceRaw: screenData.provenance.sourceRaw,
            screenHash: screenData.provenance.screenHash ?? null,
            activity: screenData.provenance.activity ?? null,
            parentHint: screenData.provenance.parentHint ?? null,
            isOverlay: screenData.provenance.isOverlay ?? false,
            crawledAt: manifest.app.exportedAt ? new Date(manifest.app.exportedAt) : null,
          },
          createdAt: new Date(),
          createdBy: ObjectId(userId),
        } as any);

        // OCR fire-and-forget — identik dengan pattern BulkUpload
        extractOcrText(imagePath).then((ocrText) => {
          if (ocrText) {
            Screen.updateOne({ _id: screen._id }, { $set: { ocrText } }).catch(() => {});
          }
        }).catch(() => {});

        // Tags + UI Patterns fire-and-forget
        generateScreenMetadata({
          description: screenData.description ?? "",
          imagePath,
          appName: app.name,
          categoryName: screenData.category,
        }).then(({ data }) => {
          if (data && (data.tags.length > 0 || data.uiPatterns.length > 0)) {
            Screen.updateOne(
              { _id: screen._id },
              { $set: { tags: data.tags, uiPatterns: data.uiPatterns } }
            ).catch(() => {});
          }
        }).catch(() => {});

        created++;
      } catch (err: any) {
        errors.push(`Gagal import ${screenData.imageFile}: ${err.message}`);
      }
    }

    return sendResponse(res, 200, true, {
      created,
      skipped,
      categoriesCreated,
      warnings,
      errors,
    }, "Import Appium selesai");
  } catch (e) {
    next(e);
  }
};
