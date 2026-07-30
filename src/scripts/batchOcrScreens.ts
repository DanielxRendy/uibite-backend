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
 *   PRICE_INPUT=0.075    (harga input per 1M token, default: 0.075)
 *   PRICE_OUTPUT=0.30    (harga output per 1M token, default: 0.30)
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
const PRICE_INPUT_PER_M = parseFloat(process.env.PRICE_INPUT ?? "0.075");
const PRICE_OUTPUT_PER_M = parseFloat(process.env.PRICE_OUTPUT ?? "0.30");

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatCost(inputTokens: number, outputTokens: number): string {
  const cost = (inputTokens / 1_000_000) * PRICE_INPUT_PER_M + (outputTokens / 1_000_000) * PRICE_OUTPUT_PER_M;
  return `$${cost.toFixed(5)}`;
}

async function run() {
  await mongoose.connect(config.MONGO_URI);
  console.log("[OCR Batch] Connected to MongoDB");

  const query: Record<string, any> = REPROCESS
    ? { deletedAt: null, image: { $ne: null } }
    : { deletedAt: null, image: { $ne: null }, ocrText: { $in: [null, ""] } };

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
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  const startTime = Date.now();

  while (true) {
    const batch = await Screen.find(query)
      .select("_id name image ocrText")
      .skip(offset)
      .limit(BATCH_SIZE)
      .lean();

    if (batch.length === 0) break;

    console.log(`\n[OCR Batch] Processing batch offset=${offset}, count=${batch.length}`);

    let batchInputTokens = 0;
    let batchOutputTokens = 0;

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
        const { text: ocrText, inputTokens, outputTokens } = await extractOcrText(screen.image);

        batchInputTokens += inputTokens;
        batchOutputTokens += outputTokens;
        totalInputTokens += inputTokens;
        totalOutputTokens += outputTokens;

        if (!ocrText) {
          console.log(`  [${processed}] EMPTY ${screenId} — no text found in image`);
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
    console.log(`\n[OCR Batch] Progress : ${succeeded} OK | ${empty} empty | ${failed} failed | ${skipped} skipped | ${processed} total | ~${rate}/min`);
    console.log(`[OCR Batch] Tokens   : batch in=${batchInputTokens.toLocaleString()} out=${batchOutputTokens.toLocaleString()} cost≈${formatCost(batchInputTokens, batchOutputTokens)} | total in=${totalInputTokens.toLocaleString()} out=${totalOutputTokens.toLocaleString()} cost≈${formatCost(totalInputTokens, totalOutputTokens)}`);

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
  console.log(`  Succeeded     : ${succeeded}`);
  console.log(`  Empty         : ${empty} (no text in image)`);
  console.log(`  Failed        : ${failed}`);
  console.log(`  Skipped       : ${skipped}`);
  console.log(`  Total         : ${processed}`);
  console.log(`  Duration      : ${Math.round((Date.now() - startTime) / 1000)}s`);
  console.log(`  Input tokens  : ${totalInputTokens.toLocaleString()}`);
  console.log(`  Output tokens : ${totalOutputTokens.toLocaleString()}`);
  console.log(`  Total cost    : ${formatCost(totalInputTokens, totalOutputTokens)}`);
  console.log("══════════════════════════════════════");

  await mongoose.disconnect();
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error("[OCR Batch] Fatal error:", err);
  process.exit(1);
});
