import sharp from "sharp";
import fs from "fs";
import path from "path";
import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";
import App from "../models/app";

const MODEL = "gemini-3.1-flash-lite";
const YEAR_MIN = 1800;
const YEAR_MAX = new Date().getFullYear() + 1;

// ── Color extraction (no AI, pure sharp image processing) ─────────────────────

function rgbToColorName(r: number, g: number, b: number): string {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2 / 255;
  const saturation =
    max === min
      ? 0
      : (max - min) / (lightness < 0.5 ? max + min : 510 - max - min) / 255;

  if (lightness > 0.93) return "white";
  if (lightness < 0.12) return "black";
  if (saturation < 0.12) return lightness < 0.45 ? "dark_gray" : "gray";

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
  return "pink";
}

export async function extractDominantColors(iconPath: string): Promise<string[]> {
  if (!iconPath || iconPath.startsWith("http")) return [];

  const absolutePath = path.isAbsolute(iconPath)
    ? iconPath
    : path.join(process.cwd(), iconPath);

  if (!fs.existsSync(absolutePath)) return [];

  const { data } = await sharp(absolutePath)
    .resize(50, 50, { fit: "cover" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const colorCounts = new Map<string, number>();
  const bytesPerPixel = 3;
  const sampleEvery = 3;

  for (let i = 0; i < data.length; i += bytesPerPixel * sampleEvery) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (r > 240 && g > 240 && b > 240) continue;
    if (r < 15 && g < 15 && b < 15) continue;
    const key = `${Math.round(r / 32) * 32},${Math.round(g / 32) * 32},${Math.round(b / 32) * 32}`;
    colorCounts.set(key, (colorCounts.get(key) ?? 0) + 1);
  }

  const sorted = [...colorCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const colorNames: string[] = [];
  for (const [key] of sorted) {
    const [r, g, b] = key.split(",").map(Number);
    const name = rgbToColorName(r, g, b);
    if (!colorNames.includes(name)) colorNames.push(name);
    if (colorNames.length >= 3) break;
  }

  return colorNames;
}

// ── Launch year via Gemini (text-only, very cheap) ────────────────────────────

export async function fetchLaunchYear(
  name: string,
  description: string,
  company: string,
  tags: string[]
): Promise<number | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: MODEL,
    generationConfig: { responseMimeType: "application/json" },
  });

  const prompt = `You are a factual assistant. Find the year this app was first publicly launched.

App: ${name || "Unknown"}
Company: ${company || "Unknown"}
Description: ${(description ?? "").slice(0, 400) || "none"}
Tags: ${tags?.length ? tags.join(", ") : "none"}

Return ONLY JSON: {"year": <4-digit integer>} or {"year": null}
Only return a year if you are highly confident. If unsure, return null. No explanation.`;

  const result = await model.generateContent(prompt);
  const text = result.response.text();
  if (!text) return null;

  const parsed = JSON.parse(text);
  const year = parsed?.year;
  if (typeof year === "number" && Number.isInteger(year) && year >= YEAR_MIN && year <= YEAR_MAX) {
    return year;
  }
  return null;
}

// ── Search tags via Gemini ────────────────────────────────────────────────────

export async function generateSearchTags(
  name: string,
  categoryName: string,
  platform: string,
  description: string
): Promise<string[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return [];

  const TAG_SCHEMA = {
    type: SchemaType.OBJECT,
    properties: { tags: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } } },
    required: ["tags"],
  } as const;

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: MODEL,
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: TAG_SCHEMA as any,
    },
  });

  const prompt = `Generate 15 concise English search tags for this app. Used by designers to find apps in a UI screenshot library.

App name: ${name}
Category: ${categoryName}
Platform: ${platform}
Description: ${(description ?? "").slice(0, 300)}

Cover: use cases, target audience, key features, context, industry.
Rules: English only, 1–3 words each, lowercase, no punctuation, no generic terms like "mobile app" or "application".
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

// ── Orchestrator: run all enrichments for a newly created app ─────────────────

export async function autoEnrichNewApp(
  appId: string,
  {
    name,
    description,
    company,
    platform,
    categoryName,
    tags,
    iconPath,
    launchYear,
  }: {
    name: string;
    description: string;
    company: string;
    platform: string;
    categoryName: string;
    tags: string[];
    iconPath: string;
    launchYear?: number;
  }
): Promise<void> {
  const updates: Record<string, any> = {};

  // 1. dominantColors — no AI cost, always run
  try {
    const colors = await extractDominantColors(iconPath);
    if (colors.length > 0) {
      updates.dominantColors = colors;
      console.log(`[AppEnrich] dominantColors "${name}": [${colors.join(", ")}]`);
    }
  } catch (err: any) {
    console.error(`[AppEnrich] dominantColors failed "${name}":`, err?.message);
  }

  // 2. launchYear — only if admin didn't provide one
  if (!launchYear) {
    try {
      const year = await fetchLaunchYear(name, description, company, tags);
      if (year) {
        updates.launchYear = year;
        console.log(`[AppEnrich] launchYear "${name}": ${year}`);
      }
    } catch (err: any) {
      console.error(`[AppEnrich] launchYear failed "${name}":`, err?.message);
    }
  }

  // 3. tags enrichment — only if admin provided fewer than 3 tags
  if (tags.length < 3) {
    try {
      const generatedTags = await generateSearchTags(name, categoryName, platform, description);
      if (generatedTags.length > 0) {
        updates.tags = generatedTags;
        console.log(`[AppEnrich] tags "${name}": ${generatedTags.join(", ")}`);
      }
    } catch (err: any) {
      console.error(`[AppEnrich] tags failed "${name}":`, err?.message);
    }
  }

  if (Object.keys(updates).length > 0) {
    await App.findByIdAndUpdate(appId, { $set: updates });
  }
}
