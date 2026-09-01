import { Types } from "mongoose";

export interface IApp {
  _id: Types.ObjectId | Record<string, unknown>;
  name: string;
  category: Types.ObjectId | Record<string, unknown> | null;
  subcategory: Types.ObjectId | Record<string, unknown> | null;
  platform: "iOS" | "Android" | "Both";
  iconUrl: string;
  iconFile: string; // file path
  screenshots: string[]; // file path
  description: string;
  downloads: string;
  rating: number;
  tags: string[];
  color: string;
  company: string;
  featured: boolean;
  trending: boolean;
  order: number;
  createdAt: Date;
  deletedAt: Date | null;
  updatedAt: Date | null;
  createdBy: Types.ObjectId | Record<string, unknown> | null;
  deletedBy: Types.ObjectId | Record<string, unknown> | null;
  updatedBy: Types.ObjectId | Record<string, unknown> | null;
  countries: string[];
  launchYear: number | null;
  dominantColors: string[];
  linkPlayStore?: string;
  linkAppStore?: string;
  linkWebsite?: string;
  packageName?: string | null;
  competitors: Types.ObjectId[];
  aiInsights: {
    coreStrength: string | null;
    coreWeakness: string | null;
    positioning: string | null;
    strategicInsight: string | null;
    finalSummary: string | null;
    keyMarkets: string[];
    uxPrinciples: string[];
    monetizationModel: string[];
    strategicTakeaways: string[];
    marketReality: {
      metrics: string | null;
      behavioralInsight: string | null;
      insight: string | null;
    };
    marketingSystem: {
      branding: string | null;
      growth: string | null;
      monetizationApproach: string | null;
      distribution: string | null;
    };
    uxProblems: Array<{
      name: string;
      description: string;
      impact: string;
    }>;
    marketSpecificInsight: string | null;
    generatedAt: Date | null;
  };
  aiComparison: {
    verdict: string | null;
    marketPosition: string | null;
    uniqueDifferentiators: string[];
    competitiveAdvantages: string[];
    competitiveWeaknesses: string[];
    opportunities: string[];
    threats: string[];
    competitorInsights: Array<{
      name: string;
      advantage: string;
      weakness: string;
    }>;
    generatedAt: Date | null;
  } | null;
}
