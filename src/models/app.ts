import { model, Model, Schema, Types } from "mongoose";
import { IApp } from "../interface/IApp";

export type AppDocument = Document & IApp;

// For model
interface IAppModel extends Model<AppDocument> {}

// Create a Schema corresponding to the document interface.
const AppSchema: Schema<AppDocument> = new Schema({
  name: {
    type: String,
    required: true,
    unique: true,
  },
  category: {
    type: Types.ObjectId,
    ref: "Category",
    default: null,
  },
  subcategory: {
    type: Types.ObjectId,
    ref: "Subcategory",
    default: null,
  },
  platform: {
    type: String,
    required: true,
  },
  iconUrl: {
    type: String,
    required: true,
  },
  screenshots: [
    {
      type: String,
      required: false,
    },
  ],
  description: {
    type: String,
    required: false,
  },
  downloads: {
    type: String,
    required: false,
  },
  rating: {
    type: Number,
    required: false,
    default: 0,
  },
  tags: [
    {
      type: String,
      required: false,
      default: null,
    },
  ],
  color: {
    type: String,
    required: false,
  },
  company: {
    type: String,
    required: false,
    default: null,
  },
  featured: {
    type: Boolean,
    required: false,
    default: false,
  },
  trending: {
    type: Boolean,
    required: false,
    default: false,
  },
  createdAt: {
    type: Date,
    default: new Date(),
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
  iconFile: {
    type: String,
    required: false,
    default: null,
  },
  countries: [
    {
      type: String,
      required: false,
    },
  ],
  linkPlayStore: {
    type: String,
    default: null,
    required: false,
  },
  linkAppStore: {
    type: String,
    default: null,
    required: false,
  },
  linkWebsite: {
    type: String,
    default: null,
    required: false,
  },
  competitors: [
    {
      type: Types.ObjectId,
      ref: "App",
      default: null,
    },
  ],
  aiInsights: {
    coreStrength: { type: String, default: null },
    coreWeakness: { type: String, default: null },
    positioning: { type: String, default: null },
    strategicInsight: { type: String, default: null },
    finalSummary: { type: String, default: null },
    keyMarkets: [{ type: String }],
    uxPrinciples: [{ type: String }],
    monetizationModel: [{ type: String }],
    strategicTakeaways: [{ type: String }],
    marketReality: {
      metrics: { type: String, default: null },
      behavioralInsight: { type: String, default: null },
      insight: { type: String, default: null },
    },
    marketingSystem: {
      branding: { type: String, default: null },
      growth: { type: String, default: null },
      monetizationApproach: { type: String, default: null },
      distribution: { type: String, default: null },
    },
    uxProblems: [
      {
        name: { type: String },
        description: { type: String },
        impact: { type: String },
      },
    ],
    marketSpecificInsight: { type: String, default: null },
    generatedAt: { type: Date, default: null },
  },
});

const App = model<AppDocument, IAppModel>("App", AppSchema);
export default App;
