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
});

const App = model<AppDocument, IAppModel>("App", AppSchema);
export default App;
