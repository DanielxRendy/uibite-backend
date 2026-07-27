/**
 * Batch OCR Script
 *
 * Ekstrak teks dari semua screen yang belum punya ocrText (ocrText = null).
 * Jalankan SETELAH batchAnalyzeScreens selesai, atau bisa dijalankan paralel.
 *
 * Cara jalankan di server:
 *   npx ts-node src/scripts/batchOcrScreens.ts
 *
 * Optional env vars:
 *   BATCH_SIZE=10        (default: 10 — lebih kecil dari analyze karena OCR lebih ringan)
 *   BATCH_DELAY_MS=5000  (default: 5000ms)
 *   START_FROM=0         (untuk resume jika putus)
 *   DRY_RUN=true         (preview tanpa update DB)
 *   REPROCESS=true       (proses ulang screen yang sudah punya ocrText)
 */

import mongoose from "mongoose";
import config from "../config";
import Screen from "../models/screen";
import { extractOcrText } from "../lib/ocrScreen";

const BATCH_SIZE = parseInt(process.env.BATCH_SIZE ?? "10", 10);
const BATCH_DELAY_MS = parseInt(process.env.BATCH_DELAY_MS ?? "5000", 10);
const START_FROM = parseInt(process.env.START_FROM ?? "0", 10);
const DRY_RUN = process.env.DRY_RUN === "true";
const REPROCESS = process.env.REPROCESS === "true";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function run() {
  await mongoose.connect(config.MONGO_URI);
  console.log("[OCR Batch] Connected to MongoDB");

  const query: Record<string, any> = REPROCESS
    ? { deletedAt: null, image: { $ne: null } }
    : { deletedAt: null, image: { $ne: null }, ocrText: null };

  const totalPending = await Screen.countDocuments(query);

  console.log(`[OCR Batch] Screens to process: ${totalPending}`);
  console.log(`[OCR Batch] Batch size: ${BATCH_SIZE} | Delay: ${BATCH_DELAY_MS}ms | Start from: ${START_FROM} | Dry run: ${DRY_RUN} | Reprocess: ${REPROCESS}`);

  if (totalPending === 0) {
    console.log("[OCR Batch] Nothing to process.");
    await mongoose.disconnect();
    process.exit(0);
  }

  let processed = 0;
  let succeeded = 0;
  let failed = 0;
  let skipped = 0;
  let empty = 0;
  let offset = START_FROM;
  const startTime = Date.now();

  while (true) {
    const batch = await Screen.find(query)
      .select("_id name image ocrText")
      .skip(offset)
      .limit(BATCH_SIZE)
      .lean();

    if (batch.length === 0) break;

    console.log(`\n[OCR Batch] Processing batch offset=${offset}, count=${batch.length}`);

    for (const screen of batch) {
      processed++;
      const screenId = screen._id.toString();

      if (!screen.image) {
        console.warn(`  [${processed}] SKIP ${screenId} — no image`);
        skipped++;
        continue;
      }

      if (DRY_RUN) {
        console.log(`  [${processed}] DRY RUN — ${screenId} (${screen.name || "unnamed"})`);
        succeeded++;
        continue;
      }

      try {
        const ocrText = await extractOcrText(screen.image);

        if (!ocrText) {
          console.log(`  [${processed}] EMPTY ${screenId} — no text found in image`);
          // Mark with empty string so we don't reprocess it
          await Screen.updateOne({ _id: screen._id }, { $set: { ocrText: "" } });
          empty++;
          continue;
        }

        await Screen.updateOne({ _id: screen._id }, { $set: { ocrText } });

        const preview = ocrText.slice(0, 60).replace(/\n/g, " ");
        console.log(`  [${processed}] OK  ${screenId} — "${preview}${ocrText.length > 60 ? "..." : ""}"`);
        succeeded++;
      } catch (err: any) {
        console.error(`  [${processed}] ERROR ${screenId}:`, err?.message ?? err);
        failed++;
      }
    }

    offset += batch.length;

    const elapsed = Math.round((Date.now() - startTime) / 1000);
    const rate = elapsed > 0 ? Math.round(processed / (elapsed / 60)) : 0;
    console.log(`\n[OCR Batch] Progress: ${succeeded} OK | ${empty} empty | ${failed} failed | ${skipped} skipped | ${processed} total | ~${rate}/min`);

    const remaining = totalPending - START_FROM - processed;
    if (remaining > 0 && rate > 0) {
      console.log(`[OCR Batch] Remaining: ~${remaining} screens | ETA: ~${Math.ceil(remaining / rate)} min`);
    }

    if (batch.length < BATCH_SIZE) break;

    console.log(`[OCR Batch] Waiting ${BATCH_DELAY_MS}ms...`);
    await sleep(BATCH_DELAY_MS);
  }

  console.log("\n══════════════════════════════════════");
  console.log(`[OCR Batch] DONE`);
  console.log(`  Succeeded : ${succeeded}`);
  console.log(`  Empty     : ${empty} (no text in image)`);
  console.log(`  Failed    : ${failed}`);
  console.log(`  Skipped   : ${skipped}`);
  console.log(`  Total     : ${processed}`);
  console.log(`  Duration  : ${Math.round((Date.now() - startTime) / 1000)}s`);
  console.log("══════════════════════════════════════");

  await mongoose.disconnect();
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error("[OCR Batch] Fatal error:", err);
  process.exit(1);
});
