/**
 * Batch Fill Screen Metadata
 *
 * Mengisi field yang kosong per screen:
 *   - tags          : [] → generate via Gemini AI
 *   - uiPatterns    : [] → generate via Gemini AI
 *   - modul         : null → find or create "Unsorted - {app_name}"
 *
 * Cara jalankan:
 *   GEMINI_API_KEY=xxx npx ts-node src/scripts/batchFillScreenMetadata.ts
 *
 * Optional env vars:
 *   BATCH_SIZE=50         (default: 50)
 *   BATCH_DELAY_MS=3000   (default: 3000ms)
 *   DRY_RUN=true          (preview tanpa update DB)
 *   SKIP_AI=true          (hanya fix modul, skip AI tags/uiPatterns)
 *   PRICE_INPUT=0.075     (per 1M token, default gemini-2.0-flash-lite)
 *   PRICE_OUTPUT=0.30
 */

import mongoose, { Types } from "mongoose";
import config from "../config";
import Screen from "../models/screen";
import App from "../models/app";
import Modul from "../models/modul";
import ScreenCategory from "../models/screenCategory";
import { generateScreenMetadata } from "../lib/geminiMetadata";

const BATCH_SIZE = parseInt(process.env.BATCH_SIZE ?? "50", 10);
const BATCH_DELAY_MS = parseInt(process.env.BATCH_DELAY_MS ?? "3000", 10);
const DRY_RUN = process.env.DRY_RUN === "true";
const SKIP_AI = process.env.SKIP_AI === "true";
const PRICE_INPUT_PER_M = parseFloat(process.env.PRICE_INPUT ?? "0.075");
const PRICE_OUTPUT_PER_M = parseFloat(process.env.PRICE_OUTPUT ?? "0.30");

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatCost(inputTokens: number, outputTokens: number): string {
  const cost = (inputTokens / 1_000_000) * PRICE_INPUT_PER_M + (outputTokens / 1_000_000) * PRICE_OUTPUT_PER_M;
  return `$${cost.toFixed(5)}`;
}

async function findOrCreateUnsortedModul(
  appName: string,
  unsortedModulCache: Map<string, Types.ObjectId>
): Promise<Types.ObjectId | null> {
  if (!appName) return null;

  const modulName = `Unsorted - ${appName}`;

  if (unsortedModulCache.has(modulName)) {
    return unsortedModulCache.get(modulName)!;
  }

  // Try find existing first
  const existing = await Modul.findOne({ name: modulName, deletedAt: null }).select("_id").lean();
  if (existing) {
    const id = (existing as any)._id as Types.ObjectId;
    unsortedModulCache.set(modulName, id);
    return id;
  }

  // Create new
  const created = await Modul.create({ name: modulName, description: null, flowType: null });
  const id = created._id as Types.ObjectId;
  unsortedModulCache.set(modulName, id);
  console.log(`  [Modul] Created "${modulName}"`);
  return id;
}

async function run() {
  await mongoose.connect(config.MONGO_URI);
  console.log("[Batch] Connected to MongoDB");

  const [apps, categories] = await Promise.all([
    App.find({}).select("_id name").lean(),
    ScreenCategory.find({}).select("_id name").lean(),
  ]);

  const appMap = new Map((apps as any[]).map((a) => [a._id.toString(), a.name as string]));
  const categoryMap = new Map((categories as any[]).map((c) => [c._id.toString(), c.name as string]));

  // Cache untuk "Unsorted - {app_name}" moduls agar tidak hit DB berulang
  const unsortedModulCache = new Map<string, Types.ObjectId>();

  console.log(`[Batch] Loaded: ${appMap.size} apps | ${categoryMap.size} categories`);
  console.log(`[Batch] Mode: DRY_RUN=${DRY_RUN} | SKIP_AI=${SKIP_AI}`);

  const orConditions: Record<string, any>[] = [{ modul: null }];
  if (!SKIP_AI) {
    orConditions.push(
      { tags: { $exists: false } },
      { tags: { $size: 0 } },
      { uiPatterns: { $exists: false } },
      { uiPatterns: { $size: 0 } }
    );
  }

  const baseQuery: Record<string, any> = {
    deletedAt: null,
    image: { $ne: null },
    $or: orConditions,
  };

  const totalPending = await Screen.countDocuments(baseQuery);

  console.log(`[Batch] Total screens to process: ${totalPending}`);
  console.log(`[Batch] Batch size: ${BATCH_SIZE} | Delay: ${BATCH_DELAY_MS}ms`);

  if (totalPending === 0) {
    console.log("[Batch] Nothing to process. All screens already have metadata.");
    await mongoose.disconnect();
    process.exit(0);
  }

  let processed = 0;
  let modulFixed = 0;
  let aiSucceeded = 0;
  let aiFailed = 0;
  let aiSkipped = 0;
  let lastId: any = null;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  const startTime = Date.now();

  while (true) {
    const query = lastId ? { ...baseQuery, _id: { $gt: lastId } } : baseQuery;

    const batch = await Screen.find(query)
      .select("_id name description tags uiPatterns image app modul category")
      .sort({ _id: 1 })
      .limit(BATCH_SIZE)
      .lean();

    if (batch.length === 0) break;

    lastId = batch[batch.length - 1]._id;

    console.log(`\n[Batch] Processing batch lastId=${lastId}, count=${batch.length}`);

    let batchInputTokens = 0;
    let batchOutputTokens = 0;

    for (const screen of batch) {
      processed++;
      const screenId = screen._id.toString();
      const appName = appMap.get((screen.app as any)?.toString() ?? "") ?? "";
      const categoryName = categoryMap.get((screen.category as any)?.toString() ?? "") ?? "";

      const needsModul = !screen.modul;
      const needsTags = !screen.tags || (screen.tags as string[]).length === 0;
      const needsUiPatterns = !screen.uiPatterns || (screen.uiPatterns as string[]).length === 0;
      const needsAI = (needsTags || needsUiPatterns) && !SKIP_AI;

      if (DRY_RUN) {
        const flags = [needsModul && "modul", needsTags && "tags", needsUiPatterns && "uiPatterns"]
          .filter(Boolean)
          .join(", ");
        console.log(`  [${processed}] DRY RUN — ${screenId} | app=${appName || "-"} | needs: ${flags}`);
        continue;
      }

      const updateFields: Record<string, any> = {};

      // Fix modul → "Unsorted - {app_name}"
      if (needsModul) {
        const modulId = await findOrCreateUnsortedModul(appName, unsortedModulCache);
        if (modulId) {
          updateFields.modul = modulId;
          modulFixed++;
        }
      }

      // Generate tags + uiPatterns via AI
      if (needsAI) {
        if (!screen.image) {
          console.warn(`  [${processed}] SKIP AI ${screenId} — no image`);
          aiSkipped++;
        } else {
          try {
            const { data, inputTokens, outputTokens } = await generateScreenMetadata({
              description: screen.description ?? "",
              imagePath: screen.image,
              appName,
              categoryName,
            });

            batchInputTokens += inputTokens;
            batchOutputTokens += outputTokens;
            totalInputTokens += inputTokens;
            totalOutputTokens += outputTokens;

            if (!data) {
              console.warn(`  [${processed}] FAIL AI ${screenId} — returned null`);
              aiFailed++;
            } else {
              let aiWroteAnything = false;
              if (needsTags && data.tags.length > 0) { updateFields.tags = data.tags; aiWroteAnything = true; }
              if (needsUiPatterns && data.uiPatterns.length > 0) { updateFields.uiPatterns = data.uiPatterns; aiWroteAnything = true; }

              const preview = `tags=[${data.tags.join(", ")}] patterns=[${data.uiPatterns.join(", ")}]`;
              if (aiWroteAnything) {
                console.log(`  [${processed}] OK  ${screenId} — ${preview}`);
                aiSucceeded++;
              } else {
                console.warn(`  [${processed}] EMPTY AI ${screenId} — AI returned empty arrays`);
                aiFailed++;
              }
            }
          } catch (err: any) {
            console.error(`  [${processed}] ERROR AI ${screenId}:`, err?.message ?? err);
            aiFailed++;
          }
        }
      } else if (!needsAI && !needsModul) {
        // Nothing to do for this screen (shouldn't happen given baseQuery, but guard anyway)
        continue;
      }

      if (Object.keys(updateFields).length > 0) {
        await Screen.updateOne({ _id: screen._id }, { $set: updateFields });
      }
    }

    const elapsed = Math.round((Date.now() - startTime) / 1000);
    const rate = elapsed > 0 ? Math.round(processed / (elapsed / 60)) : 0;
    const remaining = totalPending - processed;

    console.log(`\n[Batch] Progress : modul=${modulFixed} fixed | ai=${aiSucceeded} OK / ${aiFailed} fail / ${aiSkipped} skip | ${processed}/${totalPending} | ~${rate}/min`);
    if (!SKIP_AI) {
      console.log(`[Batch] Tokens   : batch in=${batchInputTokens.toLocaleString()} out=${batchOutputTokens.toLocaleString()} cost≈${formatCost(batchInputTokens, batchOutputTokens)} | total cost≈${formatCost(totalInputTokens, totalOutputTokens)}`);
    }
    if (remaining > 0 && rate > 0) {
      console.log(`[Batch] Remaining: ~${remaining} screens | ETA: ~${Math.ceil(remaining / rate)} min`);
    }

    if (batch.length < BATCH_SIZE) break;

    console.log(`[Batch] Waiting ${BATCH_DELAY_MS}ms...`);
    await sleep(BATCH_DELAY_MS);
  }

  console.log("\n══════════════════════════════════════");
  console.log("[Batch] DONE");
  console.log(`  Modul fixed   : ${modulFixed}`);
  console.log(`  AI succeeded  : ${aiSucceeded}`);
  console.log(`  AI failed     : ${aiFailed}`);
  console.log(`  AI skipped    : ${aiSkipped}`);
  console.log(`  Total         : ${processed}`);
  console.log(`  Duration      : ${Math.round((Date.now() - startTime) / 1000)}s`);
  if (!SKIP_AI) {
    console.log(`  Input tokens  : ${totalInputTokens.toLocaleString()}`);
    console.log(`  Output tokens : ${totalOutputTokens.toLocaleString()}`);
    console.log(`  Total cost    : ${formatCost(totalInputTokens, totalOutputTokens)}`);
  }
  console.log("══════════════════════════════════════");

  await mongoose.disconnect();
  process.exit(aiFailed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error("[Batch] Fatal error:", err);
  process.exit(1);
});
