import { GoogleGenerativeAI } from "@google/generative-ai";

export interface AppInsightsResult {
  companyDescription: string;
  industry: string;
  businessModel: string;
  founded: string;
  headquarters: string;
  targetAudience: string;
  keyFeatures: string[];
  competitors: string[];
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

  const prompt = `You are a mobile app industry expert. Given the app name and category, provide the following information accurately:

1. A brief product/company description (2-3 sentences, factual)
2. The industry sector (e.g., "Music Streaming", "Online Fashion Retail", "Food Delivery")
3. The primary business model (e.g., "Freemium", "Subscription", "Advertising", "Marketplace")
4. The year the company was founded (e.g., "2008"), use "Unknown" if not sure
5. The company headquarters (e.g., "London, UK"), use "Unknown" if not sure
6. The primary target audience (1 sentence, e.g., "Young adults aged 18-35 interested in fashion")
7. 2-3 key product features that define the app's UX (short phrases)
8. A list of 3-5 direct competitor app names in the mobile market

App Name: ${appName}
Category: ${category}

Respond ONLY with valid JSON, no markdown, no explanation:
{
  "companyDescription": "...",
  "industry": "...",
  "businessModel": "...",
  "founded": "...",
  "headquarters": "...",
  "targetAudience": "...",
  "keyFeatures": ["feature1", "feature2", "feature3"],
  "competitors": ["AppName1", "AppName2", "AppName3"]
}`;

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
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
