import { GoogleGenerativeAI } from "@google/generative-ai";
import fs from "fs";
import path from "path";

export interface ScreenMetadataResult {
  tags: string[];
  uiPatterns: string[];
}

export interface MetadataCallResult {
  data: ScreenMetadataResult | null;
  inputTokens: number;
  outputTokens: number;
}

export const generateScreenMetadata = async (screenData: {
  description: string;
  imagePath: string;
  appName: string;
  categoryName: string;
}): Promise<MetadataCallResult> => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("[GeminiMetadata] GEMINI_API_KEY not set, skipping");
    return { data: null, inputTokens: 0, outputTokens: 0 };
  }

  const { description, imagePath, appName, categoryName } = screenData;

  const prompt = `You are a UI/UX expert cataloging mobile app screenshots for a design reference library.

Given this app screenshot, generate:
1. tags: 3-6 short descriptive tags for search and filtering. Focus on: platform, industry/category, design style, or feature area. Examples: "Mobile", "E-commerce", "Dark UI", "Onboarding", "Banking", "Social Media", "UI/UX"
2. uiPatterns: 2-5 specific UI patterns or components clearly visible in this screen. Use human-readable names. Examples: "Bottom Navigation", "Card Grid", "Hero Banner", "Search Bar", "Tab Bar", "Pull-to-Refresh", "Floating Action Button"

Context:
- App: ${appName || "Unknown"}
- Category: ${categoryName || "Unknown"}
- Description: ${description || "none"}

Return ONLY valid JSON with this exact structure:
{
  "tags": ["tag1", "tag2", "tag3"],
  "uiPatterns": ["Pattern 1", "Pattern 2", "Pattern 3"]
}`;

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const geminiModel = genAI.getGenerativeModel({
      model: "gemini-2.0-flash-lite",
      generationConfig: { responseMimeType: "application/json" },
    });

    const parts: any[] = [];

    const absoluteImagePath = path.join(process.cwd(), imagePath);
    if (imagePath && fs.existsSync(absoluteImagePath)) {
      const imageBuffer = fs.readFileSync(absoluteImagePath);
      const base64Image = imageBuffer.toString("base64");
      const mimeType = imagePath.endsWith(".webp")
        ? "image/webp"
        : imagePath.endsWith(".png")
        ? "image/png"
        : "image/jpeg";
      parts.push({ inlineData: { mimeType, data: base64Image } });
    }

    parts.push(prompt);

    const result = await geminiModel.generateContent(parts);

    const usage = result.response.usageMetadata as any;
    const inputTokens = usage?.promptTokenCount ?? 0;
    const outputTokens = usage?.candidatesTokenCount ?? 0;

    const text = result.response.text();
    if (!text) return { data: null, inputTokens, outputTokens };

    const parsed = JSON.parse(text) as ScreenMetadataResult;

    if (!Array.isArray(parsed.tags)) parsed.tags = [];
    if (!Array.isArray(parsed.uiPatterns)) parsed.uiPatterns = [];

    parsed.tags = parsed.tags.filter((t) => typeof t === "string" && t.trim()).map((t) => t.trim());
    parsed.uiPatterns = parsed.uiPatterns.filter((p) => typeof p === "string" && p.trim()).map((p) => p.trim());

    return { data: parsed, inputTokens, outputTokens };
  } catch (err: any) {
    console.error("[GeminiMetadata] generateScreenMetadata error:", err?.message ?? err);
    throw err;
  }
};
