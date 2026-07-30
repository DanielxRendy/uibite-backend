/**
 * Batch AI Analysis Script
 *
 * Proses semua screen yang belum punya aiAnalysis (generatedAt = null)
 * dalam batch kecil dengan delay aman antar batch.
 *
 * Cara jalankan di server:
 *   npx ts-node src/scripts/batchAnalyzeScreens.ts
 *
 * Optional env vars:
 *   BATCH_SIZE=50        (default: 50)
 *   BATCH_DELAY_MS=3000  (default: 3000ms delay antar batch)
 *   START_FROM=0         (skip N screen pertama — untuk resume)
 *   DRY_RUN=true         (preview tanpa update DB)
 *   PRICE_INPUT=0.075    (harga input per 1M token, default: 0.075)
 *   PRICE_OUTPUT=0.30    (harga output per 1M token, default: 0.30)
 */

import mongoose from "mongoose";
import config from "../config";
import Screen from "../models/screen";
import App from "../models/app";
import Modul from "../models/modul";
import ScreenCategory from "../models/screenCategory";
import { analyzeScreenWithAI } from "../lib/geminiScreen";

const BATCH_SIZE = parseInt(process.env.BATCH_SIZE ?? "50", 10);
const BATCH_DELAY_MS = parseInt(process.env.BATCH_DELAY_MS ?? "3000", 10);
const START_FROM = parseInt(process.env.START_FROM ?? "0", 10);
const DRY_RUN = process.env.DRY_RUN === "true";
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
  console.log("[Batch] Connected to MongoDB");

  // Pre-load semua nama app, modul, dan category ke Map
  // Lebih efisien: 3 query sekali di awal, bukan populate per-screen
  const [apps, moduls, categories] = await Promise.all([
    App.find({}).select("_id name").lean(),
    Modul.find({}).select("_id name").lean(),
    ScreenCategory.find({}).select("_id name").lean(),
  ]);

  const appMap = new Map((apps as any[]).map((a) => [a._id.toString(), a.name as string]));
  const modulMap = new Map((moduls as any[]).map((m) => [m._id.toString(), m.name as string]));
  const categoryMap = new Map((categories as any[]).map((c) => [c._id.toString(), c.name as string]));

  console.log(`[Batch] Loaded: ${appMap.size} apps | ${modulMap.size} moduls | ${categoryMap.size} categories`);

  const pendingQuery = {
    deletedAt: { $eq: null },
    $or: [
      { aiAnalysis: { $exists: false } },
      { aiAnalysis: null },
      { "aiAnalysis.generatedAt": { $exists: false } },
      { "aiAnalysis.generatedAt": null },
      { "aiAnalysis.generatedAt": "" },
    ],
  };

  const totalPending = await Screen.countDocuments(pendingQuery);

  console.log(`[Batch] Total screens to analyze: ${totalPending}`);
  console.log(`[Batch] Batch size: ${BATCH_SIZE} | Delay: ${BATCH_DELAY_MS}ms | Start from: ${START_FROM} | Dry run: ${DRY_RUN}`);

  if (totalPending === 0) {
    console.log("[Batch] Nothing to process. All screens already analyzed.");
    await mongoose.disconnect();
    process.exit(0);
  }

  let processed = 0;
  let succeeded = 0;
  let failed = 0;
  let skipped = 0;
  let offset = START_FROM;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  const startTime = Date.now();

  while (true) {
    // Ambil batch tanpa populate — gunakan Map untuk resolve nama
    const batch = await Screen.find(pendingQuery)
      .select("_id name description tags image app modul category")
      .skip(offset)
      .limit(BATCH_SIZE)
      .lean();

    if (batch.length === 0) break;

    console.log(`\n[Batch] Processing batch offset=${offset}, count=${batch.length}`);

    let batchInputTokens = 0;
    let batchOutputTokens = 0;

    for (const screen of batch) {
      processed++;
      const screenId = screen._id.toString();

      const appName = appMap.get((screen.app as any)?.toString() ?? "") ?? "";
      const modulName = modulMap.get((screen.modul as any)?.toString() ?? "") ?? "";
      const categoryName = categoryMap.get((screen.category as any)?.toString() ?? "") ?? "";

      if (!screen.image) {
        console.warn(`  [${processed}] SKIP ${screenId} — no image`);
        skipped++;
        continue;
      }

      if (DRY_RUN) {
        console.log(`  [${processed}] DRY RUN — ${screenId} | app=${appName || "-"} | category=${categoryName || "-"}`);
        succeeded++;
        continue;
      }

      try {
        const { data: result, inputTokens, outputTokens } = await analyzeScreenWithAI({
          name: screen.name ?? "",
          description: screen.description ?? "",
          tags: (screen.tags as string[]) ?? [],
          imagePath: screen.image,
          appName,
          modulName,
          categoryName,
        });

        batchInputTokens += inputTokens;
        batchOutputTokens += outputTokens;
        totalInputTokens += inputTokens;
        totalOutputTokens += outputTokens;

        if (!result) {
          console.warn(`  [${processed}] FAIL ${screenId} — AI returned null`);
          failed++;
          continue;
        }

        await Screen.updateOne(
          { _id: screen._id },
          {
            $set: {
              "aiAnalysis.uxGoal": result.ux_goal,
              "aiAnalysis.funnelStage": result.funnel_stage,
              "aiAnalysis.designPatterns": result.design_patterns,
              "aiAnalysis.weaknesses": result.weaknesses,
              "aiAnalysis.psychologyPrinciples": result.psychology_principles,
              "aiAnalysis.conversionRisk": result.conversion_risk,
              "aiAnalysis.accessibilityIssues": result.accessibility_issues,
              "aiAnalysis.screenType": result.screen_type ?? null,
              "aiAnalysis.uiElements": result.ui_elements ?? [],
              "aiAnalysis.visualStyle": result.visual_style ?? null,
              "aiAnalysis.generatedAt": new Date(),
            },
          }
        );

        console.log(`  [${processed}] OK  ${screenId} — screenType=${result.screen_type ?? "-"} visualStyle=${result.visual_style ?? "-"}`);
        succeeded++;
      } catch (err: any) {
        console.error(`  [${processed}] ERROR ${screenId}:`, err?.message ?? err);
        failed++;
      }
    }

    offset += batch.length;

    const elapsed = Math.round((Date.now() - startTime) / 1000);
    const rate = elapsed > 0 ? Math.round(processed / (elapsed / 60)) : 0;
    console.log(`\n[Batch] Progress : ${succeeded} OK | ${failed} failed | ${skipped} skipped | ${processed} total | ~${rate}/min`);
    console.log(`[Batch] Tokens   : batch in=${batchInputTokens.toLocaleString()} out=${batchOutputTokens.toLocaleString()} cost≈${formatCost(batchInputTokens, batchOutputTokens)} | total in=${totalInputTokens.toLocaleString()} out=${totalOutputTokens.toLocaleString()} cost≈${formatCost(totalInputTokens, totalOutputTokens)}`);

    const remaining = totalPending - START_FROM - processed;
    if (remaining > 0 && rate > 0) {
      console.log(`[Batch] Remaining: ~${remaining} screens | ETA: ~${Math.ceil(remaining / rate)} min`);
    }

    if (batch.length < BATCH_SIZE) break;

    console.log(`[Batch] Waiting ${BATCH_DELAY_MS}ms...`);
    await sleep(BATCH_DELAY_MS);
  }

  console.log("\n══════════════════════════════════════");
  console.log(`[Batch] DONE`);
  console.log(`  Succeeded     : ${succeeded}`);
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
  console.error("[Batch] Fatal error:", err);
  process.exit(1);
});
