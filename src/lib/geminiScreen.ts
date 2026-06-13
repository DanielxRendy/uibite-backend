import { GoogleGenerativeAI } from "@google/generative-ai";
import fs from "fs";
import path from "path";

export interface ScreenAnalysisResult {
  ux_goal: string;
  funnel_stage: "awareness" | "activation" | "retention" | "referral" | "revenue";
  design_patterns: string[];
  weaknesses: string[];
  psychology_principles: string[];
  conversion_risk: "low" | "medium" | "high";
  accessibility_issues: string[];
}

export const analyzeScreenWithAI = async (screenData: {
  name: string;
  description: string;
  tags: string[];
  imagePath: string;
  appName: string;
  modulName: string;
  categoryName: string;
}): Promise<ScreenAnalysisResult | null> => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("[GeminiScreen] GEMINI_API_KEY not set, skipping");
    return null;
  }

  const { name, description, tags, imagePath, appName, modulName, categoryName } = screenData;

  const prompt = `You are a senior UX Researcher and conversion rate optimization expert.

Analyze this UI screenshot and return a structured JSON response. Be specific, actionable, and concise. Write in English only.

Context:
- Screen name: ${name || "Unknown"}
- App: ${appName || "Unknown"}
- Flow/Module: ${modulName || "Unknown"}
- Screen category: ${categoryName || "Unknown"}
- Tags: ${tags?.length ? tags.join(", ") : "none"}
- Description: ${description || "none"}

Analyze the screenshot carefully and return ONLY valid JSON with this exact structure:
{
  "ux_goal": "Primary UX goal this screen serves (1-2 sentences)",
  "funnel_stage": "one of exactly: awareness | activation | retention | referral | revenue",
  "design_patterns": ["design pattern 1", "design pattern 2", "design pattern 3"],
  "weaknesses": ["specific UX weakness 1", "specific UX weakness 2"],
  "psychology_principles": ["principle applied 1", "principle applied 2"],
  "conversion_risk": "one of exactly: low | medium | high",
  "accessibility_issues": ["issue 1 if any, else empty array"]
}`;

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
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

    const result = await model.generateContent(parts);
    const text = result.response.text();
    if (!text) return null;

    return JSON.parse(text) as ScreenAnalysisResult;
  } catch (err: any) {
    console.error("[GeminiScreen] analyzeScreenWithAI error:", err?.message ?? err);
    return null;
  }
};
