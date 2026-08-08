import OpenAI from "openai";
import fs from "fs";
import path from "path";

export interface OcrCallResult {
  text: string | null;
  inputTokens: number;
  outputTokens: number;
}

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

export async function extractOcrText(imagePath: string): Promise<OcrCallResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.warn("[OCR:OpenAI] OPENAI_API_KEY not set, skipping");
    return { text: null, inputTokens: 0, outputTokens: 0 };
  }

  const absolutePath = path.join(process.cwd(), imagePath);
  if (!fs.existsSync(absolutePath)) {
    console.warn(`[OCR:OpenAI] Image not found: ${absolutePath}`);
    return { text: null, inputTokens: 0, outputTokens: 0 };
  }

  try {
    const client = new OpenAI({ apiKey });

    const imageBuffer = fs.readFileSync(absolutePath);
    const base64Image = imageBuffer.toString("base64");
    const mimeType = imagePath.endsWith(".webp")
      ? "image/webp"
      : imagePath.endsWith(".png")
      ? "image/png"
      : "image/jpeg";

    const response = await client.responses.create({
      model: "gpt-4o-mini",
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_image",
              detail: "high",
              image_url: `data:${mimeType};base64,${base64Image}`,
            },
            {
              type: "input_text",
              text: OCR_PROMPT,
            },
          ],
        },
      ],
      text: {
        format: { type: "json_object" },
      },
    });

    const inputTokens = response.usage?.input_tokens ?? 0;
    const outputTokens = response.usage?.output_tokens ?? 0;

    const text = response.output_text;
    if (!text) return { text: null, inputTokens, outputTokens };

    const parsed: OcrResult = JSON.parse(text);
    const ocrText = buildOcrText(parsed);
    return { text: ocrText.length > 0 ? ocrText : null, inputTokens, outputTokens };
  } catch (err: any) {
    console.error("[OCR:OpenAI] extractOcrText error:", err?.message ?? err);
    throw err;
  }
}
