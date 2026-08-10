/**
 * Enrich App Category & Tags via DeepSeek AI
 *
 * Untuk setiap app, AI menentukan category yang paling tepat dari daftar DB
 * dan generate 15 tags relevan untuk search. Hasil disimpan ke JSON.
 *
 * Cara jalankan:
 *   DEEPSEEK_API_KEY=sk-xxx npx ts-node src/scripts/enrichAppCategoryTags.ts
 *
 * Optional env vars:
 *   BATCH_SIZE=5          (default: 5 app per batch)
 *   BATCH_DELAY_MS=1500   (default: 1500ms delay antar batch)
 *   DRY_RUN=true          (skip AI, pakai dummy data untuk test alur)
 */

import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import OpenAI from "openai";
import config from "../config";
import App from "../models/app";
import Category from "../models/category";

const BATCH_SIZE = parseInt(process.env.BATCH_SIZE ?? "5", 10);
const BATCH_DELAY_MS = parseInt(process.env.BATCH_DELAY_MS ?? "1500", 10);
const DRY_RUN = process.env.DRY_RUN === "true";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface ValidCategory {
  _id: string;
  name: string;
}

// 3-level category matching: exact → normalized → word-overlap
function findMatchingCategory(
  aiName: string,
  validCategories: ValidCategory[]
): { category: ValidCategory; method: string } | null {
  const norm = (s: string) =>
    s.trim().toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
  const normAI = norm(aiName);

  // Level 1: case-insensitive exact
  const exact = validCategories.find(
    (c) => c.name.toLowerCase() === aiName.toLowerCase()
  );
  if (exact) return { category: exact, method: "exact" };

  // Level 2: normalized (strip special chars)
  const normalized = validCategories.find((c) => norm(c.name) === normAI);
  if (normalized) return { category: normalized, method: "normalized" };

  // Level 3: word overlap
  const aiWords = normAI.split(/\s+/).filter((w) => w.length > 2);
  if (aiWords.length > 0) {
    const wordMatch = validCategories.find((c) => {
      const catWords = norm(c.name).split(/\s+/).filter((w) => w.length > 2);
      return aiWords.some((w) => catWords.some((cw) => cw.includes(w) || w.includes(cw)));
    });
    if (wordMatch) return { category: wordMatch, method: "word-overlap" };
  }

  return null;
}

function buildPrompt(
  app: { name: string; company: string; description: string; platform: string; category: string },
  validCategoryNames: string[]
): string {
  return `You are a mobile app taxonomy and search expert.

Given the following app information, determine:
1. The most accurate category from the provided list
2. 15 relevant English search tags

App Name: ${app.name}
Company: ${app.company || "Unknown"}
Current Category: ${app.category || "Unknown"}
Platform: ${app.platform}
Description: ${app.description || "No description available"}

Valid categories (pick exactly ONE from this list):
${validCategoryNames.join(", ")}

Rules for category:
- Choose the SINGLE most accurate category from the list above
- If the current category is already correct, return it as-is

Rules for tags:
- All tags in English, lowercase, 1-3 words each, no punctuation
- Cover: use cases, target audience, key features, domain/industry, and synonyms
- Include generic terms users would search (e.g. for a Tokopedia-like app: "ecommerce", "marketplace", "shopping", "online store")
- No generic tags: "mobile app", "application", "app", "software"
- No duplicates
- Return exactly 15 tags

Return ONLY valid JSON, no explanation:
{
  "category": "Category Name",
  "tags": ["tag1", "tag2", ...]
}`;
}

async function callDeepSeek(
  client: OpenAI,
  prompt: string
): Promise<{ category: string; tags: string[] }> {
  const response = await client.chat.completions.create({
    model: "deepseek-chat",
    messages: [{ role: "user", content: prompt }],
    temperature: 0,
    response_format: { type: "json_object" },
  });

  const content = response.choices[0]?.message?.content ?? "{}";
  const parsed = JSON.parse(content);

  return {
    category: typeof parsed.category === "string" ? parsed.category.trim() : "",
    tags: Array.isArray(parsed.tags)
      ? parsed.tags
          .filter((t: any) => typeof t === "string" && t.trim())
          .map((t: string) => t.trim().toLowerCase())
          .slice(0, 15)
      : [],
  };
}

async function run() {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey && !DRY_RUN) {
    console.error(
      "[Error] DEEPSEEK_API_KEY tidak ditemukan. Set env var atau gunakan DRY_RUN=true"
    );
    process.exit(1);
  }

  const client = DRY_RUN
    ? null
    : new OpenAI({ apiKey, baseURL: "https://api.deepseek.com" });

  await mongoose.connect(config.MONGO_URI);
  console.log("[DB] Connected to MongoDB");

  // Load valid categories from DB (bukan hardcode)
  const categoriesFromDB = await Category.find({ deletedAt: { $eq: null } })
    .select("_id name")
    .lean();
  const validCategories: ValidCategory[] = (categoriesFromDB as any[]).map((c) => ({
    _id: c._id.toString(),
    name: c.name as string,
  }));
  const validCategoryNames = validCategories.map((c) => c.name);

  console.log(
    `[Info] Valid categories (${validCategories.length}): ${validCategoryNames.join(", ")}`
  );

  // Load all apps
  const apps = await App.find({ deletedAt: { $eq: null } })
    .select("_id name company description platform category")
    .populate("category", "name")
    .lean();

  console.log(`[Info] Total apps: ${apps.length}`);
  if (DRY_RUN) console.log("[Info] DRY_RUN aktif — tidak memanggil AI");

  const results: {
    _id: string;
    app_name: string;
    category: string;
    category_matched: string;
    category_match_method: string;
    tags: string[];
  }[] = [];

  let processed = 0;
  let failed = 0;

  for (let i = 0; i < apps.length; i += BATCH_SIZE) {
    const batch = apps.slice(i, i + BATCH_SIZE);

    await Promise.all(
      batch.map(async (app: any) => {
        const appData = {
          name: app.name,
          company: app.company ?? "",
          description: app.description ?? "",
          platform: app.platform,
          category: (app.category as any)?.name ?? "",
        };

        try {
          let aiCategory = "";
          let aiTags: string[] = [];

          if (DRY_RUN) {
            aiCategory = validCategoryNames[0] ?? "";
            aiTags = ["dummy-tag-1", "dummy-tag-2", "dummy-tag-3"];
          } else {
            const prompt = buildPrompt(appData, validCategoryNames);
            const result = await callDeepSeek(client!, prompt);
            aiCategory = result.category;
            aiTags = result.tags;
          }

          // Validate & match category
          let matchedCategory = "";
          let matchMethod = "none";
          if (aiCategory) {
            const match = findMatchingCategory(aiCategory, validCategories);
            if (match) {
              matchedCategory = match.category.name;
              matchMethod = match.method;
            }
          }

          results.push({
            _id: app._id.toString(),
            app_name: app.name,
            category: aiCategory,
            category_matched: matchedCategory,
            category_match_method: matchMethod,
            tags: aiTags,
          });

          processed++;
          const catLog = matchedCategory
            ? `${matchedCategory}${matchMethod !== "exact" ? ` (${matchMethod})` : ""}`
            : `"${aiCategory}" — no match`;
          console.log(
            `[${processed}/${apps.length}] ${app.name} → cat: ${catLog} | tags: ${aiTags.length}`
          );
        } catch (err: any) {
          failed++;
          console.error(`[Error] ${app.name}: ${err?.message}`);
          results.push({
            _id: app._id.toString(),
            app_name: app.name,
            category: "",
            category_matched: "",
            category_match_method: "none",
            tags: [],
          });
        }
      })
    );

    if (i + BATCH_SIZE < apps.length) {
      await sleep(BATCH_DELAY_MS);
    }
  }

  // Write output JSON
  const outputDir = path.join(__dirname, "output");
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  const date = new Date().toISOString().slice(0, 10);
  const outputPath = path.join(outputDir, `enrichCategoryTags-${date}.json`);
  fs.writeFileSync(outputPath, JSON.stringify(results, null, 2), "utf-8");

  const noMatch = results.filter((r) => r.category && !r.category_matched).length;
  console.log(
    `\n[Done] Berhasil: ${processed - failed} | Gagal: ${failed} | Category no-match: ${noMatch}`
  );
  console.log(`[Output] ${outputPath}`);

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error("[Fatal]", err);
  process.exit(1);
});
