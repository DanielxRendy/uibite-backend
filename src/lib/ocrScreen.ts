import { GoogleGenerativeAI } from "@google/generative-ai";
import fs from "fs";
import path from "path";

interface OcrResult {
  visible_text: string;
  interactive_labels: string[];
  headings: string[];
  form_labels: string[];
}

const OCR_PROMPT = `You are an OCR engine specialized in mobile and web UI screenshots.

Extract ALL visible text from this UI screenshot. Focus on text that a user would read or interact with.

SKIP these (do not include):
- System status bar (time, battery, signal icons)
- Watermarks or app store badges
- Random numbers unrelated to UI content
- Decorative symbols or icons without text

Return ONLY valid JSON with this exact structure:
{
  "visible_text": "all visible text joined into one string, space-separated",
  "interactive_labels": ["button text", "link text", "tab labels", "menu items", "CTA text"],
  "headings": ["main titles", "section headers", "screen titles"],
  "form_labels": ["input labels", "placeholder text", "error messages", "hint text"]
}

If no text is visible or extractable, return:
{ "visible_text": "", "interactive_labels": [], "headings": [], "form_labels": [] }`;

function buildOcrText(result: OcrResult): string {
  // Interactive labels repeated twice — higher effective weight in text search
  const parts = [
    ...result.headings,
    ...result.interactive_labels,
    ...result.interactive_labels,
    ...result.form_labels,
    result.visible_text,
  ];

  return [...new Set(
    parts
      .join(" ")
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 1)
  )].join(" ");
}

export async function extractOcrText(imagePath: string): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("[OCR] GEMINI_API_KEY not set, skipping");
    return null;
  }

  const absolutePath = path.join(process.cwd(), imagePath);
  if (!fs.existsSync(absolutePath)) {
    console.warn(`[OCR] Image not found: ${absolutePath}`);
    return null;
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash-lite-001",
      generationConfig: {
        responseMimeType: "application/json",
        thinkingConfig: { thinkingBudget: 0 },
      },
    } as any);

    const imageBuffer = fs.readFileSync(absolutePath);
    const base64Image = imageBuffer.toString("base64");
    const mimeType = imagePath.endsWith(".webp")
      ? "image/webp"
      : imagePath.endsWith(".png")
      ? "image/png"
      : "image/jpeg";

    const result = await model.generateContent([
      { inlineData: { mimeType, data: base64Image } },
      OCR_PROMPT,
    ]);

    const text = result.response.text();
    if (!text) return null;

    const parsed: OcrResult = JSON.parse(text);

    const ocrText = buildOcrText(parsed);
    return ocrText.length > 0 ? ocrText : null;
  } catch (err: any) {
    console.error("[OCR] extractOcrText error:", err?.message ?? err);
    return null;
  }
}
