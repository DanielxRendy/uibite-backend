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

  await mongoose.connect(mongoUri);
  console.log("[Batch] Connected to MongoDB");

  const query: any = forceAll
    ? { deletedAt: null }
    : { deletedAt: null, "aiInsights.generatedAt": null };

  const apps = await App.find(query)
    .populate("category", "_id name")
    .select("_id name category aiInsights");

  console.log(
    `[Batch] Found ${apps.length} apps to process${forceAll ? " (--all mode)" : ""}`
  );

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
            companyDescription: insights.companyDescription,
            industry: insights.industry,
            businessModel: insights.businessModel,
            founded: insights.founded,
            headquarters: insights.headquarters,
            targetAudience: insights.targetAudience,
            keyFeatures: insights.keyFeatures,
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
