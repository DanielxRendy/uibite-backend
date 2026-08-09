/**
 * Apply Countries to Apps
 *
 * Update field `countries` di setiap App berdasarkan file hasil enrichAppCountries.
 * Pencarian app menggunakan `name` (case-insensitive).
 * Entry dengan `countries: []` di-skip — data lama dipertahankan.
 *
 * Cara jalankan:
 *   npx ts-node src/scripts/applyCountriesToApps.ts
 *
 * Optional env vars:
 *   INPUT_FILE=src/scripts/output/enrichCountries-2026-08-09.json  (default: file di bawah)
 *   DRY_RUN=true  (preview tanpa update DB)
 */

import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import config from "../config";
import App from "../models/app";

const DRY_RUN = process.env.DRY_RUN === "true";
const INPUT_FILE = process.env.INPUT_FILE
  ?? path.join(__dirname, "output", "enrichCountries-2026-08-09.json");

interface EnrichEntry {
  _id: string;
  app_name: string;
  countries: string[];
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
  console.log('config.MONGO_URI',config.MONGO_URI)

  let updated = 0;
  let skipped = 0;
  let notFound = 0;

  for (const entry of entries) {
    if (!entry.countries || entry.countries.length === 0) {
      console.log(`[SKIP]     "${entry.app_name}" — countries kosong`);
      skipped++;
      continue;
    }

    const app = await App.findOne({
      name: { $regex: `^${entry.app_name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
      deletedAt: { $eq: null },
    }).select("_id name countries");

    if (!app) {
      console.log(`[NOT FOUND] "${entry.app_name}"`);
      notFound++;
      continue;
    }

    if (DRY_RUN) {
      console.log(`[DRY] "${app.name}" → ${entry.countries.join(", ")}`);
    } else {
      app.countries = entry.countries;
      await app.save();
      console.log(`[UPDATED]  "${app.name}" → ${entry.countries.join(", ")}`);
    }

    updated++;
  }

  console.log(`\n[Done] Updated: ${updated} | Skipped (kosong): ${skipped} | Not found: ${notFound}`);

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error("[Fatal]", err);
  process.exit(1);
});
