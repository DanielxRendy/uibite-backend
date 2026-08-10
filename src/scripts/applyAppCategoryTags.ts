/**
 * Apply Category & Tags to Apps
 *
 * Update field `category` dan `tags` di setiap App berdasarkan output enrichAppCategoryTags.
 * - Category : hanya update kalau berbeda dari sekarang
 * - Tags      : merge dengan existing, lowercase, deduplicate (tidak ada yang hilang)
 *
 * Pencarian app menggunakan `app_name` (case-insensitive).
 *
 * Cara jalankan:
 *   npx ts-node src/scripts/applyAppCategoryTags.ts
 *
 * Optional env vars:
 *   INPUT_FILE=src/scripts/output/enrichCategoryTags-2026-08-10.json
 *   DRY_RUN=true  (preview tanpa update DB)
 */

import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import config from "../config";
import App from "../models/app";
import Category from "../models/category";

const DRY_RUN = process.env.DRY_RUN === "true";
const INPUT_FILE =
  process.env.INPUT_FILE ??
  path.join(
    __dirname,
    "output",
    `enrichCategoryTags-${new Date().toISOString().slice(0, 10)}.json`
  );

interface EnrichEntry {
  _id: string;
  app_name: string;
  category: string;
  category_matched: string;
  category_match_method: string;
  tags: string[];
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function run() {
  if (!fs.existsSync(INPUT_FILE)) {
    console.error(`[Error] File tidak ditemukan: ${INPUT_FILE}`);
    process.exit(1);
  }

  const entries: EnrichEntry[] = JSON.parse(fs.readFileSync(INPUT_FILE, "utf-8"));
  console.log(`[Info] Total entry di file: ${entries.length}`);
  if (DRY_RUN) console.log("[Info] DRY_RUN aktif — tidak ada perubahan ke DB\n");

  await mongoose.connect(config.MONGO_URI);
  console.log("[DB] Connected to MongoDB\n");

  // Load semua categories sekali untuk lookup efisien
  const categoriesFromDB = await Category.find({ deletedAt: { $eq: null } })
    .select("_id name")
    .lean();
  const categoryMap = new Map<string, any>(
    (categoriesFromDB as any[]).map((c) => [c.name.toLowerCase(), c])
  );

  let updatedCat = 0;
  let updatedTags = 0;
  let skippedCatSame = 0;
  let skippedCatNotFound = 0;
  let notFound = 0;
  let skippedEmpty = 0;

  for (const entry of entries) {
    const hasCat = !!entry.category_matched;
    const hasTags = Array.isArray(entry.tags) && entry.tags.length > 0;

    if (!hasCat && !hasTags) {
      console.log(`[SKIP-EMPTY]   "${entry.app_name}" — category dan tags kosong`);
      skippedEmpty++;
      continue;
    }

    // Lookup app by name (case-insensitive)
    const app = await App.findOne({
      name: { $regex: `^${escapeRegex(entry.app_name)}$`, $options: "i" },
      deletedAt: { $eq: null },
    })
      .populate("category", "name")
      .select("_id name category tags");

    if (!app) {
      console.log(`[NOT FOUND]    "${entry.app_name}"`);
      notFound++;
      continue;
    }

    let catChanged = false;
    let tagsChanged = false;
    const logParts: string[] = [];

    // ── Category ─────────────────────────────────────────────────────────────
    if (hasCat) {
      const currentCatName = ((app.category as any)?.name ?? "").toLowerCase();
      const newCatName = entry.category_matched.toLowerCase();

      if (currentCatName === newCatName) {
        logParts.push(`cat: sama (${entry.category_matched})`);
        skippedCatSame++;
      } else {
        const catDoc = categoryMap.get(newCatName);
        if (catDoc) {
          if (!DRY_RUN) (app as any).category = catDoc._id;
          catChanged = true;
          updatedCat++;
          const methodTag =
            entry.category_match_method !== "exact"
              ? ` [${entry.category_match_method}]`
              : "";
          const oldName = (app.category as any)?.name ?? "null";
          logParts.push(`cat: ${oldName}→${entry.category_matched}${methodTag}`);
        } else {
          logParts.push(`cat: "${entry.category_matched}" tidak ada di DB — skip`);
          skippedCatNotFound++;
        }
      }
    }

    // ── Tags ──────────────────────────────────────────────────────────────────
    if (hasTags) {
      const existing = ((app as any).tags ?? []).map((t: string) =>
        t.toLowerCase().trim()
      );
      const incoming = entry.tags.map((t) => t.toLowerCase().trim());
      const newOnes = incoming.filter((t) => !existing.includes(t));

      if (newOnes.length > 0) {
        const merged = [...existing, ...newOnes];
        if (!DRY_RUN) (app as any).tags = merged;
        tagsChanged = true;
        updatedTags++;
        logParts.push(`tags +${newOnes.length}: ${newOnes.join(", ")}`);
      } else {
        logParts.push(`tags: tidak ada yang baru`);
      }
    }

    if (catChanged || tagsChanged) {
      if (!DRY_RUN) await (app as any).save();
      const prefix = DRY_RUN ? "[DRY]" : "[UPDATED]";
      console.log(`${prefix.padEnd(15)}"${app.name}" — ${logParts.join(" | ")}`);
    } else {
      console.log(`[NO-CHANGE]    "${app.name}" — ${logParts.join(" | ")}`);
    }
  }

  console.log(`
[Done]
  Category updated   : ${updatedCat}
  Tags merged        : ${updatedTags}
  Cat same (skip)    : ${skippedCatSame}
  Cat not in DB      : ${skippedCatNotFound}
  App not found      : ${notFound}
  Empty entry (skip) : ${skippedEmpty}
`);

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error("[Fatal]", err);
  process.exit(1);
});
