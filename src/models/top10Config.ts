import { model, Model, Schema, Types } from "mongoose";
import { ITop10Config } from "../interface/ITop10Config";

export type Top10ConfigDocument = Document & ITop10Config;

interface ITop10ConfigModel extends Model<Top10ConfigDocument> {}

export const TOP10_CONFIG_SINGLETON_KEY = "GLOBAL";

const Top10ConfigSchema: Schema<Top10ConfigDocument> = new Schema({
  key: {
    type: String,
    required: true,
    unique: true,
    default: TOP10_CONFIG_SINGLETON_KEY,
  },
  mode: {
    type: String,
    enum: ["auto", "manual"],
    default: "auto",
  },
  manualApps: [
    {
      _id: false,
      app: { type: Types.ObjectId, ref: "App" },
      rank: { type: Number },
    },
  ],
  updatedAt: {
    type: Date,
    default: null,
  },
  updatedBy: { type: Types.ObjectId, ref: "User", default: null },
});

const Top10Config = model<Top10ConfigDocument, ITop10ConfigModel>(
  "Top10Config",
  Top10ConfigSchema
);
export default Top10Config;
