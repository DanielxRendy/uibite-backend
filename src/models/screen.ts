import { model, Model, Schema, Types } from "mongoose";
import { IScreen } from "../interface/IScreen";

export type ScreenDocument = Document & IScreen;

// For model
interface IUserModel extends Model<ScreenDocument> {}

// Create a Schema corresponding to the document interface.
const ScreenSchema: Schema<ScreenDocument> = new Schema({
  app: {
    type: Types.ObjectId,
    ref: "App",
    default: null,
  },
  modul: {
    type: Types.ObjectId,
    ref: "Modul",
    default: null,
  },
  name: {
    type: String,
    required: false,
    default: "",
  },
  category: {
    type: Types.ObjectId,
    ref: "ScreenCategory",
    default: null,
    required: true,
  },
  image: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    required: false,
    default: "",
  },
  originalName: {
    type: String,
    required: false,
    default: "",
  },
  tags: [
    {
      type: String,
      required: false,
    },
  ],
  uiPatterns: [
    {
      type: String,
      required: false,
    },
  ],
  order: {
    type: Number,
    default: undefined,
  },
  aiAnalysis: {
    uxGoal: { type: String, default: null },
    funnelStage: {
      type: String,
      enum: ["awareness", "activation", "retention", "referral", "revenue", null],
      default: null,
    },
    designPatterns: [{ type: String }],
    weaknesses: [{ type: String }],
    psychologyPrinciples: [{ type: String }],
    conversionRisk: {
      type: String,
      enum: ["low", "medium", "high", null],
      default: null,
    },
    accessibilityIssues: [{ type: String }],
    generatedAt: { type: Date, default: null },
    screenType: {
      type: String,
      enum: [
        "login", "signup", "onboarding", "home", "search",
        "profile", "settings", "checkout", "payment", "dashboard",
        "detail", "list", "chat", "feed", "notification",
        "empty_state", "error", "loading", "splash", "modal",
        "form", "map", "camera", "media_player", "pricing",
        "referral", "permission", "confirmation", "receipt",
        "review", "filter", "calendar", "chart", "inbox",
        "contact", "faq", "about", "terms", null,
      ],
      default: null,
    },
    uiElements: [{ type: String }],
    visualStyle: {
      type: String,
      enum: [
        "dark_mode", "light_mode", "minimal", "brutalist",
        "gradient", "flat", "neumorphism", "glassmorphism",
        "editorial", "playful", "corporate", "organic",
        "monochrome", "colorful", "illustration_heavy", null,
      ],
      default: null,
    },
  },
  createdAt: {
    type: Date,
    default: () => new Date(),
  },
  deletedAt: {
    type: Date,
    default: null,
  },
  updatedAt: {
    type: Date,
    default: null,
  },
  createdBy: { type: Types.ObjectId, ref: "User", default: null },
  deletedBy: { type: Types.ObjectId, ref: "User", default: null },
  updatedBy: { type: Types.ObjectId, ref: "User", default: null },
  ocrText: {
    type: String,
    default: null,
  },
  provenance: {
    packageName: { type: String, default: null },
    apkVersion: { type: String, default: null },
    sourceRun: { type: String, default: null },
    sourceRaw: { type: String, default: null },
    screenHash: { type: String, default: null },
    activity: { type: String, default: null },
    parentHint: { type: String, default: null },
    isOverlay: { type: Boolean, default: false },
    crawledAt: { type: Date, default: null },
  },
});

ScreenSchema.index({ app: 1, deletedAt: 1, order: 1 });
ScreenSchema.index({ deletedAt: 1 });
ScreenSchema.index({ category: 1, deletedAt: 1 });
ScreenSchema.index({ uiPatterns: 1, deletedAt: 1 });
ScreenSchema.index({ "aiAnalysis.screenType": 1, deletedAt: 1 });
ScreenSchema.index({ "aiAnalysis.funnelStage": 1, deletedAt: 1 });
ScreenSchema.index({ "aiAnalysis.conversionRisk": 1, deletedAt: 1 });
ScreenSchema.index({ "aiAnalysis.visualStyle": 1, deletedAt: 1 });
ScreenSchema.index(
  { name: "text", ocrText: "text", description: "text", tags: "text" },
  { weights: { name: 10, ocrText: 8, tags: 3, description: 2 }, name: "screen_text_search" }
);
ScreenSchema.index(
  { "provenance.packageName": 1, "provenance.sourceRun": 1, "provenance.sourceRaw": 1 },
  { unique: true, partialFilterExpression: { "provenance.sourceRaw": { $type: "string" } } }
);

const Screen = model<ScreenDocument, IUserModel>("Screen", ScreenSchema);
export default Screen;
