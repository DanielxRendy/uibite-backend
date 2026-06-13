import { Types } from "mongoose";

export interface IScreenAiAnalysis {
  uxGoal: string | null;
  funnelStage: "awareness" | "activation" | "retention" | "referral" | "revenue" | null;
  designPatterns: string[];
  weaknesses: string[];
  psychologyPrinciples: string[];
  conversionRisk: "low" | "medium" | "high" | null;
  accessibilityIssues: string[];
  generatedAt: Date | null;
}

export interface IScreen {
  _id: Types.ObjectId | Record<string, unknown>;
  app: Types.ObjectId | Record<string, unknown> | null;
  name: string;
  category: Types.ObjectId | Record<string, unknown> | null;
  image: string; // file path
  description: string;
  modul: Types.ObjectId | Record<string, unknown> | null;
  originalName: string;
  createdAt: Date;
  deletedAt: Date | null;
  updatedAt: Date | null;
  createdBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User
  deletedBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User or null
  updatedBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User or null
  order?: number;
  tags: string[];
  uiPatterns: string[];
  aiAnalysis: IScreenAiAnalysis | null;
}
