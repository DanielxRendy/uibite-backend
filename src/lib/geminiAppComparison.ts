import { GoogleGenerativeAI } from "@google/generative-ai";

export interface AppComparisonResult {
  verdict: string;
  market_position: string;
  unique_differentiators: string[];
  competitive_advantages: string[];
  competitive_weaknesses: string[];
  opportunities: string[];
  threats: string[];
  competitor_insights: Array<{
    name: string;
    advantage: string;
    weakness: string;
  }>;
}

export const generateAppComparison = async (
  appName: string,
  appSummary: string,
  appPositioning: string,
  competitors: Array<{ name: string; positioning?: string; coreStrength?: string }>
): Promise<AppComparisonResult | null> => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("[Gemini] GEMINI_API_KEY not set, skipping");
    return null;
  }

  if (competitors.length === 0) {
    console.warn(`[Gemini] No competitors for ${appName}, skipping comparison`);
    return null;
  }

  const competitorLines = competitors
    .map(
      (c) =>
        `- ${c.name}${c.positioning ? `: ${c.positioning}` : ""}${c.coreStrength ? ` | Strength: ${c.coreStrength}` : ""}`
    )
    .join("\n");

  const prompt = `You are a senior product strategist and UX researcher specializing in competitive intelligence.

Analyze the competitive position of the following app against its direct competitors. Be precise, insightful, and unbiased.

TARGET APP: ${appName}
Summary: ${appSummary || "No summary available"}
Positioning: ${appPositioning || "Not specified"}

COMPETITORS:
${competitorLines}

Return ONLY valid JSON with this exact structure:

{
  "verdict": "1-2 sentence overall verdict on how ${appName} stands in the competitive landscape",
  "market_position": "5-8 words describing where ${appName} sits vs competitors (e.g. 'Leader in premium segment, challenged by price competitors')",
  "unique_differentiators": [
    "What ${appName} uniquely offers that competitors don't (2-4 items)"
  ],
  "competitive_advantages": [
    "Specific area where ${appName} clearly wins vs competitors (2-4 items)"
  ],
  "competitive_weaknesses": [
    "Specific area where competitors beat ${appName} (2-4 items)"
  ],
  "opportunities": [
    "Gap or opportunity ${appName} could exploit to beat competitors (2-3 items)"
  ],
  "threats": [
    "Specific competitor threat that could hurt ${appName} (2-3 items)"
  ],
  "competitor_insights": [
    {
      "name": "CompetitorName",
      "advantage": "What this competitor does better than ${appName}",
      "weakness": "Where ${appName} beats this competitor"
    }
  ]
}`;

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash-lite-001",
      generationConfig: {
        responseMimeType: "application/json",
      },
    });

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    if (!text) return null;

    return JSON.parse(text) as AppComparisonResult;
  } catch (err: any) {
    console.error("[Gemini] generateAppComparison error:", err?.message ?? err);
    return null;
  }
};
