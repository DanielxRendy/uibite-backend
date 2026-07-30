/**
 * Batch Launch Year Filler
 *
 * Menggunakan Gemini AI untuk mencari tahun launch/founding dari setiap app
 * berdasarkan nama, deskripsi, dan company — tanpa image (text-only, murah).
 *
 * Cara jalankan:
 *   npx ts-node src/scripts/batchFillLaunchYear.ts
 *
 * Optional env vars:
 *   BATCH_SIZE=50        (default: 50)
 *   BATCH_DELAY_MS=2000  (default: 2000ms)
 *   DRY_RUN=true         (preview tanpa update DB)
 *   REPROCESS=true       (proses ulang app yang sudah punya launchYear)
 *   PRICE_INPUT=0.075    ($ per 1M input tokens, default: 0.075)
 *   PRICE_OUTPUT=0.30    ($ per 1M output tokens, default: 0.30)
 */

import mongoose from "mongoose";
import { GoogleGenerativeAI } from "@google/generative-ai";
import config from "../config";
import App from "../models/app";

const BATCH_SIZE = parseInt(process.env.BATCH_SIZE ?? "50", 10);
const BATCH_DELAY_MS = parseInt(process.env.BATCH_DELAY_MS ?? "2000", 10);
const DRY_RUN = process.env.DRY_RUN === "true";
const REPROCESS = process.env.REPROCESS === "true";
const PRICE_INPUT_PER_M = parseFloat(process.env.PRICE_INPUT ?? "0.075");
const PRICE_OUTPUT_PER_M = parseFloat(process.env.PRICE_OUTPUT ?? "0.30");

const MODEL_NAME = "gemini-3.1-flash-lite";
const YEAR_MIN = 1980;
const YEAR_MAX = 2026;
const USD_TO_IDR = 16200;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function usd(amount: number) {
  return `$${amount.toFixed(4)}`;
}

function calcCost(inputTokens: number, outputTokens: number) {
  return (inputTokens / 1_000_000) * PRICE_INPUT_PER_M +
         (outputTokens / 1_000_000) * PRICE_OUTPUT_PER_M;
}

function buildPrompt(name: string, description: string, company: string, tags: string[]): string {
  return `You are a factual assistant. Your task is to find the year an app was first publicly launched or founded.

App information:
- Name: ${name || "Unknown"}
- Company: ${company || "Unknown"}
- Description: ${description?.slice(0, 500) || "none"}
- Tags: ${tags?.length ? tags.join(", ") : "none"}

RULES:
1. Return ONLY a valid JSON object: {"year": <4-digit integer>} or {"year": null}
2. Return a year ONLY if you are highly confident from your training knowledge OR the description explicitly states it.
3. The year must be between ${YEAR_MIN} and ${YEAR_MAX}.
4. If you are not sure, return {"year": null}. Do NOT guess or estimate.
5. No explanation, no text outside the JSON.`;
}

interface LookupResult {
  year: number | null;
  inputTokens: number;
  outputTokens: number;
}

async function getLaunchYear(
  genAI: GoogleGenerativeAI,
  name: string,
  description: string,
  company: string,
  tags: string[]
): Promise<LookupResult> {
  const model = genAI.getGenerativeModel({
    model: MODEL_NAME,
    generationConfig: { responseMimeType: "application/json" },
  });

  const prompt = buildPrompt(name, description, company, tags);
  const result = await model.generateContent(prompt);

  const usage = result.response.usageMetadata as any;
  const inputTokens: number = usage?.promptTokenCount ?? 0;
  const outputTokens: number = usage?.candidatesTokenCount ?? 0;

  const text = result.response.text();
  if (!text) return { year: null, inputTokens, outputTokens };

  const parsed = JSON.parse(text);
  const year = parsed?.year;

  if (
    typeof year === "number" &&
    Number.isInteger(year) &&
    year >= YEAR_MIN &&
    year <= YEAR_MAX
  ) {
    return { year, inputTokens, outputTokens };
  }

  return { year: null, inputTokens, outputTokens };
}

async function run() {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("         BATCH LAUNCH YEAR FILLER — UIBite Apps (AI)           ");
  console.log("═══════════════════════════════════════════════════════════════\n");

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("❌  GEMINI_API_KEY tidak di-set. Keluar.");
    process.exit(1);
  }

  await mongoose.connect(config.MONGO_URI);
  console.log("✅  Connected to MongoDB\n");

  const query: Record<string, any> = REPROCESS
    ? { deletedAt: null }
    : { deletedAt: null, $or: [{ launchYear: null }, { launchYear: { $exists: false } }] };

  const estimatedTotal = await App.countDocuments(query);
  console.log(`📊  Apps to process : ${estimatedTotal.toLocaleString("id-ID")}`);
  console.log(`    Model           : ${MODEL_NAME}`);
  console.log(`    Year range      : ${YEAR_MIN}–${YEAR_MAX}`);
  console.log(`    Batch size      : ${BATCH_SIZE} | Delay: ${BATCH_DELAY_MS}ms`);
  console.log(`    Dry run         : ${DRY_RUN} | Reprocess: ${REPROCESS}`);
  console.log(`    Harga input     : ${usd(PRICE_INPUT_PER_M)}/1M token`);
  console.log(`    Harga output    : ${usd(PRICE_OUTPUT_PER_M)}/1M token\n`);

  if (estimatedTotal === 0) {
    console.log("✅  Nothing to process.");
    await mongoose.disconnect();
    process.exit(0);
  }

  const genAI = new GoogleGenerativeAI(apiKey);

  // Ambil semua ID dulu sebelum proses — hindari cursor drift akibat
  // data yang diupdate hilang dari query saat pakai skip/offset
  const allIds: string[] = (await App.find(query).select("_id").lean())
    .map((a: any) => a._id.toString());

  const total = allIds.length;
  console.log(`🗂️   IDs loaded       : ${total.toLocaleString("id-ID")}\n`);

  let processed = 0;
  let found = 0;
  let notFound = 0;
  let failed = 0;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  const startTime = Date.now();

  for (let i = 0; i < allIds.length; i += BATCH_SIZE) {
    const batchIds = allIds.slice(i, i + BATCH_SIZE);
    const batch = await App.find({ _id: { $in: batchIds } })
      .select("_id name description company tags")
      .lean();

    if (batch.length === 0) break;

    console.log(`\n[Batch] ${i + 1}–${Math.min(i + BATCH_SIZE, total)} of ${total}`);

    for (const app of batch) {
      processed++;
      const appId = app._id.toString();
      const name = (app as any).name ?? "";
      const description = (app as any).description ?? "";
      const company = (app as any).company ?? "";
      const tags: string[] = (app as any).tags ?? [];

      if (DRY_RUN) {
        console.log(`  [${processed}] DRY RUN — "${name}" (${company || "-"})`);
        found++;
        continue;
      }

      try {
        const { year, inputTokens, outputTokens } = await getLaunchYear(genAI, name, description, company, tags);

        totalInputTokens += inputTokens;
        totalOutputTokens += outputTokens;

        if (year !== null) {
          await App.updateOne({ _id: app._id }, { $set: { launchYear: year } });
          console.log(`  [${processed}] FOUND  "${name}" → ${year}  [in:${inputTokens} out:${outputTokens} cost:${usd(calcCost(inputTokens, outputTokens))}]`);
          found++;
        } else {
          console.log(`  [${processed}] NULL   "${name}"  [in:${inputTokens} out:${outputTokens}]`);
          notFound++;
        }
      } catch (err: any) {
        console.error(`  [${processed}] ERROR  "${name}" (${appId}):`, err?.message ?? err);
        failed++;
      }
    }

    const elapsed = Math.round((Date.now() - startTime) / 1000);
    const rate = elapsed > 0 ? Math.round(processed / (elapsed / 60)) : 0;
    const costSoFar = calcCost(totalInputTokens, totalOutputTokens);
    console.log(`\n[Progress] ${found} found | ${notFound} null | ${failed} error | ${processed}/${total} | ~${rate}/min`);
    console.log(`[Token]    input: ${totalInputTokens.toLocaleString("id-ID")} | output: ${totalOutputTokens.toLocaleString("id-ID")} | cost so far: ${usd(costSoFar)}`);

    if (i + BATCH_SIZE < allIds.length) {
      console.log(`[Batch] Waiting ${BATCH_DELAY_MS}ms...`);
      await sleep(BATCH_DELAY_MS);
    }
  }

  const elapsed = Math.round((Date.now() - startTime) / 1000);
  const totalCost = calcCost(totalInputTokens, totalOutputTokens);
  const totalCostIdr = totalCost * USD_TO_IDR;

  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("[DONE]");
  console.log(`  Found (saved)  : ${found}`);
  console.log(`  Not found/null : ${notFound}`);
  console.log(`  Errors         : ${failed}`);
  console.log(`  Total          : ${processed}`);
  console.log(`  Duration       : ${elapsed}s`);
  console.log("───────────────────────────────────────────────────────────────");
  console.log(`  Token input    : ${totalInputTokens.toLocaleString("id-ID")}`);
  console.log(`  Token output   : ${totalOutputTokens.toLocaleString("id-ID")}`);
  console.log(`  Token total    : ${(totalInputTokens + totalOutputTokens).toLocaleString("id-ID")}`);
  console.log(`  Cost input     : ${usd((totalInputTokens / 1_000_000) * PRICE_INPUT_PER_M)}`);
  console.log(`  Cost output    : ${usd((totalOutputTokens / 1_000_000) * PRICE_OUTPUT_PER_M)}`);
  console.log(`  ✦ TOTAL COST   : ${usd(totalCost)}  (~Rp ${Math.round(totalCostIdr).toLocaleString("id-ID")})`);
  console.log("═══════════════════════════════════════════════════════════════\n");

  await mongoose.disconnect();
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error("[LaunchYear] Fatal error:", err);
  process.exit(1);
});
