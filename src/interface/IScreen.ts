import { Types } from "mongoose";

export type ScreenType =
  | "login" | "signup" | "onboarding" | "home" | "search"
  | "profile" | "settings" | "checkout" | "payment" | "dashboard"
  | "detail" | "list" | "chat" | "feed" | "notification"
  | "empty_state" | "error" | "loading" | "splash" | "modal"
  | "form" | "map" | "camera" | "media_player" | "pricing"
  | "referral" | "permission" | "confirmation" | "receipt"
  | "review" | "filter" | "calendar" | "chart" | "inbox"
  | "contact" | "faq" | "about" | "terms";

export type VisualStyle =
  | "dark_mode" | "light_mode" | "minimal" | "brutalist"
  | "gradient" | "flat" | "neumorphism" | "glassmorphism"
  | "editorial" | "playful" | "corporate" | "organic"
  | "monochrome" | "colorful" | "illustration_heavy";

export interface IScreenAiAnalysis {
  uxGoal: string | null;
  funnelStage: "awareness" | "activation" | "retention" | "referral" | "revenue" | null;
  designPatterns: string[];
  weaknesses: string[];
  psychologyPrinciples: string[];
  conversionRisk: "low" | "medium" | "high" | null;
  accessibilityIssues: string[];
  generatedAt: Date | null;
  screenType: ScreenType | null;
  uiElements: string[];
  visualStyle: VisualStyle | null;
}

export interface IScreenProvenance {
  packageName: string | null;
  apkVersion: string | null;
  sourceRun: string | null;
  sourceRaw: string | null;
  screenHash: string | null;
  activity: string | null;
  parentHint: string | null;
  isOverlay: boolean;
  crawledAt: Date | null;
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
  createdBy: Types.ObjectId | Record<string, unknown> | null;
  deletedBy: Types.ObjectId | Record<string, unknown> | null;
  updatedBy: Types.ObjectId | Record<string, unknown> | null;
  order?: number;
  tags: string[];
  uiPatterns: string[];
  aiAnalysis: IScreenAiAnalysis | null;
  ocrText: string | null;
  provenance?: IScreenProvenance | null;
}
