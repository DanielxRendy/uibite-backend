/**
 * Batch script: generate AI insights (profile + competitors) for all apps
 * that don't have aiInsights yet.
 *
 * Usage:
 *   ts-node scripts/generateAppInsights.ts
 *
 * Rate limit: Gemini free tier allows ~15 req/min, so we delay 4s between calls.
 */

import path from "path";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(__dirname, "../config.env") });

import mongoose from "mongoose";
import App from "../src/models/app";
// Register all models referenced by App (category, subcategory, createdBy, etc.)
// so Mongoose can resolve .populate() calls in a standalone script context
import "../src/models/category";
import "../src/models/Subcategory";
import "../src/models/user";
import { generateAppInsights } from "../src/lib/gemini";

const DELAY_MS = 5000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const run = async () => {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) throw new Error("MONGO_URI not set in config.env");

  const forceAll = process.argv.includes("--all");

  const beforeFlagIndex = process.argv.indexOf("--before");
  const beforeDate =
    beforeFlagIndex !== -1 ? new Date(process.argv[beforeFlagIndex + 1]) : null;

  if (beforeDate && isNaN(beforeDate.getTime())) {
    throw new Error(`Invalid date for --before flag: "${process.argv[beforeFlagIndex + 1]}"`);
  }

  await mongoose.connect(mongoUri);
  console.log("[Batch] Connected to MongoDB");

  const query: any = forceAll
    ? { deletedAt: null }
    : beforeDate
    ? {
        deletedAt: null,
        $or: [
          { "aiInsights.generatedAt": null },
          { "aiInsights.generatedAt": { $lt: beforeDate } },
        ],
      }
    : { deletedAt: null, "aiInsights.generatedAt": null };

  const apps = await App.find(query)
    .populate("category", "_id name")
    .select("_id name category aiInsights");

  const modeLabel = forceAll
    ? " (--all mode)"
    : beforeDate
    ? ` (--before ${beforeDate.toISOString().slice(0, 10)})`
    : "";
  console.log(`[Batch] Found ${apps.length} apps to process${modeLabel}`);

;

  let success = 0;
  let failed = 0;

  for (let i = 0; i < apps.length; i++) {
    const app = apps[i] as any;
    const categoryName = app.category?.name ?? "Uncategorized";

    console.log(`[Batch] (${i + 1}/${apps.length}) Processing: ${app.name}`);

    try {
      const insights = await generateAppInsights(app.name, categoryName);

      if (!insights) {
        console.warn(`[Batch] No insights returned for: ${app.name}`);
        failed++;
      } else {
        const competitorDocs = await App.find({
          name: {
            $in: insights.competitors.map((n) => new RegExp(`^${n}$`, "i")),
          },
          deletedAt: { $eq: null },
          _id: { $ne: app._id },
        }).select("_id");

        const competitorIds = competitorDocs.map((d) => d._id);

        // Save competitors for this app
        await App.findByIdAndUpdate(app._id, {
          competitors: competitorIds,
          aiInsights: {
            coreStrength: insights.core_strength,
            coreWeakness: insights.core_weakness,
            positioning: insights.positioning,
            strategicInsight: insights.strategic_insight,
            finalSummary: insights.final_summary,
            keyMarkets: insights.key_markets,
            uxPrinciples: insights.ux_principles,
            monetizationModel: insights.monetization_model,
            strategicTakeaways: insights.strategic_takeaways,
            marketReality: {
              metrics: insights.market_reality.metrics,
              behavioralInsight: insights.market_reality.behavioral_insight,
              insight: insights.market_reality.insight,
            },
            marketingSystem: {
              branding: insights.marketing_system.branding,
              growth: insights.marketing_system.growth,
              monetizationApproach: insights.marketing_system.monetization_approach,
              distribution: insights.marketing_system.distribution,
            },
            uxProblems: insights.ux_problems,
            marketSpecificInsight: insights.market_specific_insight,
            generatedAt: new Date(),
          },
        });

        // Bidirectional sync: add this app to each competitor's list
        if (competitorIds.length > 0) {
          await App.updateMany(
            { _id: { $in: competitorIds } },
            { $addToSet: { competitors: app._id } }
          );
        }

        console.log(
          `[Batch] ✓ ${app.name} — ${competitorIds.length} competitor(s) matched (bidirectional synced)`
        );
        success++;
      }
    } catch (err) {
      console.error(`[Batch] ✗ Error for ${app.name}:`, err);
      failed++;
    }

    if (i < apps.length - 1) await sleep(DELAY_MS);
  }

  console.log(`\n[Batch] Done. Success: ${success}, Failed: ${failed}`);
  await mongoose.disconnect();
};

run().catch((err) => {
  console.error("[Batch] Fatal error:", err);
  process.exit(1);
});
