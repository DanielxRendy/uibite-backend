/**
 * Enrich App Tags with AI
 *
 * Generate relevant English search tags for apps that have no tags or fewer
 * than MIN_TAGS. Tags cover use cases, target audience, features, and context.
 *
 * Usage:
 *   npx ts-node src/scripts/enrichAppTags.ts
 *
 * Optional env vars:
 *   MIN_TAGS=5          (skip apps that already have >= this many tags, default: 5)
 *   BATCH_DELAY_MS=300  (delay between requests in ms, default: 300)
 *   DRY_RUN=true        (preview tags without saving to DB)
 *   OVERWRITE=true      (re-generate tags even if app already has enough tags)
 */

import mongoose from "mongoose";
import config from "../config";
import App from "../models/app";
import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";

const MIN_TAGS = parseInt(process.env.MIN_TAGS ?? "5", 10);
const BATCH_DELAY_MS = parseInt(process.env.BATCH_DELAY_MS ?? "300", 10);
const DRY_RUN = process.env.DRY_RUN === "true";
const OVERWRITE = process.env.OVERWRITE === "true";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const TAG_RESPONSE_SCHEMA = {
  type: SchemaType.OBJECT,
  properties: {
    tags: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
  },
  required: ["tags"],
} as const;

async function generateTagsForApp(app: any): Promise<string[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not set");

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: "gemini-3.1-flash-lite",
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: TAG_RESPONSE_SCHEMA as any,
    },
  });

  const categoryName = (app.category as any)?.name ?? "";
  const platform = app.platform ?? "";
  const desc = (app.description ?? "").slice(0, 300);

  const prompt = `You are a search tag generator for a mobile/web UI screenshot library.

Generate 15 concise English search tags for this app. Tags will be used so designers and developers can find this app when searching.

App name: ${app.name}
Category: ${categoryName}
Platform: ${platform}
Description: ${desc}

Generate tags covering:
- use cases (what users actually do with the app)
- target audience (who uses it: students, commuters, professionals, etc.)
- key features (what makes it distinctive)
- context (when/where it's used: travel, workout, bedtime, etc.)
- industry / domain if relevant

Rules:
- All tags in English
- Each tag: 1-3 words maximum
- Lowercase, no punctuation
- No generic tags like "mobile app", "application", "app", "software"
- No duplicates
- Return exactly 15 tags

Return JSON: {"tags": ["tag1", "tag2", ...]}`;

  const result = await model.generateContent(prompt);
  const text = result.response.text();
  if (!text) return [];

  const parsed = JSON.parse(text);
  return Array.isArray(parsed.tags)
    ? parsed.tags
        .filter((t: any) => typeof t === "string" && t.trim())
        .map((t: string) => t.trim().toLowerCase())
        .slice(0, 15)
    : [];
}

async function main() {
  await mongoose.connect(config.MONGO_URI);
  console.log("Connected to MongoDB");

  const query: Record<string, any> = { deletedAt: { $eq: null } };

  if (!OVERWRITE) {
    query.$or = [
      { tags: { $exists: false } },
      { tags: { $size: 0 } },
      { $expr: { $lt: [{ $size: { $ifNull: ["$tags", []] } }, MIN_TAGS] } },
    ];
  }

  const apps = await App.find(query)
    .populate("category", "name")
    .select("_id name description platform category tags")
    .lean();

  console.log(`Found ${apps.length} apps to enrich${DRY_RUN ? " [DRY RUN]" : ""}`);

  let success = 0;
  let failed = 0;

  for (let i = 0; i < apps.length; i++) {
    const app = apps[i] as any;
    const prefix = `[${i + 1}/${apps.length}] ${app.name}`;

    try {
      const tags = await generateTagsForApp(app);

      if (DRY_RUN) {
        console.log(`${prefix} → ${tags.join(", ")}`);
      } else {
        await App.updateOne({ _id: app._id }, { $set: { tags } });
        console.log(`✓ ${prefix} → ${tags.join(", ")}`);
      }
      success++;
    } catch (err: any) {
      console.error(`✗ ${prefix}: ${err?.message ?? err}`);
      failed++;
    }

    if (i < apps.length - 1) {
      await sleep(BATCH_DELAY_MS);
    }
  }

  console.log(`\nDone. Success: ${success}, Failed: ${failed}`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
