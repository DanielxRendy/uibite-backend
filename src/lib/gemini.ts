import { GoogleGenerativeAI } from "@google/generative-ai";

export interface AppInsightsResult {
  core_strength: string;
  core_weakness: string;
  positioning: string;
  strategic_insight: string;
  final_summary: string;
  key_markets: string[];
  competitors: string[];
  ux_principles: string[];
  monetization_model: string[];
  strategic_takeaways: string[];
  market_reality: {
    metrics: string;
    behavioral_insight: string;
    insight: string;
  };
  marketing_system: {
    branding: string;
    growth: string;
    monetization_approach: string;
    distribution: string;
  };
  ux_problems: Array<{
    name: string;
    description: string;
    impact: string;
  }>;
  market_specific_insight: string;
}

export const generateAppInsights = async (
  appName: string,
  category: string
): Promise<AppInsightsResult | null> => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("[Gemini] GEMINI_API_KEY not set, skipping");
    return null;
  }

  const prompt = `You are a senior UX Researcher and Marketing Strategist.

Analyze the following digital product deeply and return a structured JSON response. Be accurate, insightful, and concise. Write in English only.

App Name: ${appName}
Category: ${category}

Return ONLY valid JSON with this exact structure:

{
  "core_strength": "What this product excels at (1-2 sentences)",
  "core_weakness": "Where this product struggles (1-2 sentences)",
  "positioning": "Market positioning in 5-8 words (e.g. 'Premium social platform for creatives')",
  "strategic_insight": "Key strategic takeaway (1-2 sentences)",
  "final_summary": "${appName} is a [type of product] that succeeds at [strength], but struggles with [weakness].",
  "key_markets": ["Primary market region or segment", "Secondary market"],
  "competitors": ["DirectCompetitorApp1", "DirectCompetitorApp2", "DirectCompetitorApp3", "DirectCompetitorApp4"],
  "ux_principles": ["Core UX principle 1", "Core UX principle 2", "Core UX principle 3"],
  "monetization_model": ["Revenue model 1", "Revenue model 2"],
  "strategic_takeaways": [
    "Actionable strategic insight 1",
    "Actionable strategic insight 2",
    "Actionable strategic insight 3"
  ],
  "market_reality": {
    "metrics": "Key user metrics including MAU estimate, primary geography, and adoption pattern",
    "behavioral_insight": "Core behavioral insight about how users engage with this product",
    "insight": "1-2 sentence strategic takeaway about market position and dominance"
  },
  "marketing_system": {
    "branding": "Branding strategy description",
    "growth": "Primary growth strategy (organic, viral, paid, partnerships, etc.)",
    "monetization_approach": "How this product makes money in detail",
    "distribution": "Key distribution channels (App Store, web, B2B, enterprise, etc.)"
  },
  "ux_problems": [
    {
      "name": "Specific UX Problem Name",
      "description": "Clear description of the UX or product problem",
      "impact": "Impact on user experience or business metrics"
    },
    {
      "name": "Second UX Problem Name",
      "description": "Clear description of the second problem",
      "impact": "Impact on user experience or business metrics"
    }
  ],
  "market_specific_insight": "Regional performance, market-specific behavior, or geographic expansion insight"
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

    return JSON.parse(text) as AppInsightsResult;
  } catch (err: any) {
    console.error("[Gemini] generateAppInsights error:", err?.message ?? err);
    return null;
  }
};
