import { GoogleGenerativeAI } from "@google/generative-ai";
import fs from "fs";
import path from "path";
import { ScreenType, VisualStyle } from "../interface/IScreen";

export const SCREEN_TYPE_CANONICAL: ScreenType[] = [
  "login", "signup", "onboarding", "home", "search",
  "profile", "settings", "checkout", "payment", "dashboard",
  "detail", "list", "chat", "feed", "notification",
  "empty_state", "error", "loading", "splash", "modal",
  "form", "map", "camera", "media_player", "pricing",
  "referral", "permission", "confirmation", "receipt",
  "review", "filter", "calendar", "chart", "inbox",
  "contact", "faq", "about", "terms",
];

export const UI_ELEMENTS_CANONICAL: string[] = [
  "bottom_nav", "top_nav", "tab_bar", "fab",
  "card", "carousel", "toggle", "dropdown", "modal",
  "toast", "badge", "avatar", "chip", "skeleton_loading",
  "drawer", "stepper", "search_bar", "pull_refresh",
  "segmented_control", "date_picker", "progress_bar",
  "tooltip", "accordion", "rating", "map_view",
  "image_gallery", "video_player", "social_login_buttons",
  "otp_input", "pin_input", "biometric_prompt",
  "bottom_sheet", "floating_label", "swipe_actions",
  "stories_bar", "banner", "empty_illustration",
];

export const VISUAL_STYLE_CANONICAL: VisualStyle[] = [
  "dark_mode", "light_mode", "minimal", "brutalist",
  "gradient", "flat", "neumorphism", "glassmorphism",
  "editorial", "playful", "corporate", "organic",
  "monochrome", "colorful", "illustration_heavy",
];

export interface ScreenAnalysisResult {
  ux_goal: string;
  funnel_stage: "awareness" | "activation" | "retention" | "referral" | "revenue";
  design_patterns: string[];
  weaknesses: string[];
  psychology_principles: string[];
  conversion_risk: "low" | "medium" | "high";
  accessibility_issues: string[];
  screen_type: ScreenType | null;
  ui_elements: string[];
  visual_style: VisualStyle | null;
}

export interface AnalyzeCallResult {
  data: ScreenAnalysisResult | null;
  inputTokens: number;
  outputTokens: number;
}

export const analyzeScreenWithAI = async (screenData: {
  name: string;
  description: string;
  tags: string[];
  imagePath: string;
  appName: string;
  modulName: string;
  categoryName: string;
}): Promise<AnalyzeCallResult> => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("[GeminiScreen] GEMINI_API_KEY not set, skipping");
    return { data: null, inputTokens: 0, outputTokens: 0 };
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
  "accessibility_issues": ["issue 1 if any, else empty array"],
  "screen_type": "one of exactly: ${SCREEN_TYPE_CANONICAL.join(" | ")} — pick the single best match",
  "ui_elements": ["pick from: ${UI_ELEMENTS_CANONICAL.join(", ")} — list only elements clearly visible"],
  "visual_style": "one of exactly: ${VISUAL_STYLE_CANONICAL.join(" | ")} — pick the single best match"
}`;

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-3.1-flash-lite",
      generationConfig: {
        responseMimeType: "application/json",
        thinkingConfig: { thinkingBudget: 0 },
      },
    } as any);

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

    const usage = result.response.usageMetadata as any;
    const inputTokens = usage?.promptTokenCount ?? 0;
    const outputTokens = usage?.candidatesTokenCount ?? 0;

    const text = result.response.text();
    if (!text) return { data: null, inputTokens, outputTokens };

    const parsed = JSON.parse(text) as ScreenAnalysisResult;

    // Validate and sanitize canonical fields — drop invalid values rather than trusting AI blindly
    if (parsed.screen_type && !SCREEN_TYPE_CANONICAL.includes(parsed.screen_type)) {
      parsed.screen_type = null;
    }
    if (parsed.visual_style && !VISUAL_STYLE_CANONICAL.includes(parsed.visual_style)) {
      parsed.visual_style = null;
    }
    if (Array.isArray(parsed.ui_elements)) {
      parsed.ui_elements = parsed.ui_elements.filter((e) => UI_ELEMENTS_CANONICAL.includes(e));
    } else {
      parsed.ui_elements = [];
    }

    return { data: parsed, inputTokens, outputTokens };
  } catch (err: any) {
    console.error("[GeminiScreen] analyzeScreenWithAI error:", err?.message ?? err);
    throw err;
  }
};
