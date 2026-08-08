/**
 * Batch Dominant Color Extractor
 *
 * Ekstrak 3 dominant color dari icon setiap app, map ke nama warna,
 * lalu simpan ke App.dominantColors.
 *
 * Cara jalankan:
 *   npx ts-node src/scripts/batchExtractColors.ts
 *
 * Optional env vars:
 *   BATCH_SIZE=50      (default: 50)
 *   DRY_RUN=true       (preview tanpa update DB)
 *   REPROCESS=true     (proses ulang app yang sudah punya dominantColors)
 */

import mongoose from "mongoose";
import sharp from "sharp";
import fs from "fs";
import path from "path";
import config from "../config";
import App from "../models/app";

const BATCH_SIZE = parseInt(process.env.BATCH_SIZE ?? "50", 10);
const DRY_RUN = process.env.DRY_RUN === "true";
const REPROCESS = process.env.REPROCESS === "true";

// ─── Color name mapping ───────────────────────────────────────────────────────
// Mapping dari hex range ke nama warna yang user-friendly

interface RGB { r: number; g: number; b: number }

function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.replace("#", ""), 16);
  return { r: (n >> 16) & 0xff, g: (n >> 8) & 0xff, b: n & 0xff };
}

function rgbToColorName(r: number, g: number, b: number): string {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2 / 255;
  const saturation = max === min ? 0 : (max - min) / (lightness < 0.5 ? max + min : 510 - max - min) / 255;

  // Achromatic
  if (lightness > 0.93) return "white";
  if (lightness < 0.12) return "black";
  if (saturation < 0.12) return lightness < 0.45 ? "dark_gray" : "gray";

  // Hue calculation
  const delta = max - min;
  let hue = 0;
  if (max === r) hue = ((g - b) / delta + (g < b ? 6 : 0)) / 6;
  else if (max === g) hue = ((b - r) / delta + 2) / 6;
  else hue = ((r - g) / delta + 4) / 6;

  const h = hue * 360;

  if (h < 15 || h >= 345) return "red";
  if (h < 40) return "orange";
  if (h < 70) return "yellow";
  if (h < 150) return "green";
  if (h < 195) return "teal";
  if (h < 255) return "blue";
  if (h < 285) return "indigo";
  if (h < 320) return "purple";
  if (h < 345) return "pink";
  return "red";
}

// ─── Extract dominant colors from an image file ───────────────────────────────

async function extractDominantColors(imagePath: string): Promise<string[]> {
  const absolutePath = path.isAbsolute(imagePath)
    ? imagePath
    : path.join(process.cwd(), imagePath);

  if (!fs.existsSync(absolutePath)) return [];

  // Resize to 50x50 untuk speed, lalu ambil raw pixel data
  const { data, info } = await sharp(absolutePath)
    .resize(50, 50, { fit: "cover" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Sample pixel tiap N pixels — lebih cepat dari process semua
  const pixels: RGB[] = [];
  const step = 3; // RGB = 3 bytes per pixel
  const sampleEvery = 3; // ambil 1 dari setiap 3 pixel

  for (let i = 0; i < data.length; i += step * sampleEvery) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    // Skip very light (near white) and very dark (near black) pixels untuk icon bg
    if (r > 240 && g > 240 && b > 240) continue;
    if (r < 15 && g < 15 && b < 15) continue;
    pixels.push({ r, g, b });
  }

  if (pixels.length === 0) return [];

  // Group pixels ke color buckets (quantize sederhana)
  const colorCounts = new Map<string, number>();
  for (const { r, g, b } of pixels) {
    // Quantize ke bucket 32 untuk reduce noise
    const qr = Math.round(r / 32) * 32;
    const qg = Math.round(g / 32) * 32;
    const qb = Math.round(b / 32) * 32;
    const key = `${qr},${qg},${qb}`;
    colorCounts.set(key, (colorCounts.get(key) ?? 0) + 1);
  }

  // Ambil top 5 buckets by frequency
  const sorted = [...colorCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  // Map ke color names, deduplicate
  const colorNames: string[] = [];
  for (const [key] of sorted) {
    const [r, g, b] = key.split(",").map(Number);
    const name = rgbToColorName(r, g, b);
    if (!colorNames.includes(name)) {
      colorNames.push(name);
    }
    if (colorNames.length >= 3) break;
  }

  return colorNames;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function run() {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("         BATCH DOMINANT COLOR EXTRACTOR — UIBite Apps          ");
  console.log("═══════════════════════════════════════════════════════════════\n");

  await mongoose.connect(config.MONGO_URI);
  console.log("✅  Connected to MongoDB\n");

  const query: Record<string, any> = REPROCESS
    ? { deletedAt: null, $or: [{ iconFile: { $ne: null } }, { iconUrl: { $ne: null } }] }
    : {
        deletedAt: null,
        $or: [{ dominantColors: { $exists: false } }, { dominantColors: { $size: 0 } }],
        $and: [{ $or: [{ iconFile: { $ne: null } }, { iconUrl: { $ne: null } }] }],
      };

  const total = await App.countDocuments(query);
  console.log(`📊  Apps to process: ${total.toLocaleString("id-ID")}`);
  console.log(`    Batch size: ${BATCH_SIZE} | Dry run: ${DRY_RUN} | Reprocess: ${REPROCESS}\n`);

  if (total === 0) {
    console.log("✅  Nothing to process.");
    await mongoose.disconnect();
    process.exit(0);
  }

  let processed = 0;
  let succeeded = 0;
  let failed = 0;
  let skipped = 0;
  let offset = 0;
  const startTime = Date.now();

  while (true) {
    const batch = await App.find(query)
      .select("_id name iconFile iconUrl dominantColors")
      .skip(offset)
      .limit(BATCH_SIZE)
      .lean();

    if (batch.length === 0) break;

    console.log(`\n[Batch] offset=${offset}, count=${batch.length}`);

    for (const app of batch) {
      processed++;
      const appId = app._id.toString();

      // Prefer local iconFile over iconUrl
      const imagePath = (app as any).iconFile || (app as any).iconUrl;

      if (!imagePath) {
        console.warn(`  [${processed}] SKIP ${appId} "${(app as any).name}" — no icon`);
        skipped++;
        continue;
      }

      // Skip remote URLs (http/https) — only process local files
      if (imagePath.startsWith("http://") || imagePath.startsWith("https://")) {
        console.warn(`  [${processed}] SKIP ${appId} "${(app as any).name}" — remote URL, only local files supported`);
        skipped++;
        continue;
      }

      if (DRY_RUN) {
        console.log(`  [${processed}] DRY RUN — ${appId} "${(app as any).name}" icon: ${imagePath}`);
        succeeded++;
        continue;
      }

      try {
        const colors = await extractDominantColors(imagePath);

        if (colors.length === 0) {
          console.warn(`  [${processed}] EMPTY ${appId} "${(app as any).name}" — no colors extracted`);
          skipped++;
          continue;
        }

        await App.updateOne({ _id: app._id }, { $set: { dominantColors: colors } });
        console.log(`  [${processed}] OK  "${(app as any).name}" → [${colors.join(", ")}]`);
        succeeded++;
      } catch (err: any) {
        console.error(`  [${processed}] ERROR ${appId}:`, err?.message ?? err);
        failed++;
      }
    }

    offset += batch.length;

    const elapsed = Math.round((Date.now() - startTime) / 1000);
    const rate = elapsed > 0 ? Math.round(processed / (elapsed / 60)) : 0;
    console.log(`\n[Progress] ${succeeded} OK | ${failed} failed | ${skipped} skipped | ${processed}/${total} | ~${rate}/min`);

    if (batch.length < BATCH_SIZE) break;
  }

  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("[DONE]");
  console.log(`  Succeeded : ${succeeded}`);
  console.log(`  Failed    : ${failed}`);
  console.log(`  Skipped   : ${skipped}`);
  console.log(`  Total     : ${processed}`);
  console.log(`  Duration  : ${Math.round((Date.now() - startTime) / 1000)}s`);
  console.log("═══════════════════════════════════════════════════════════════");

  await mongoose.disconnect();
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error("[ExtractColors] Fatal error:", err);
  process.exit(1);
});
