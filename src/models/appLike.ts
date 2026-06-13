import { model, Model, Schema, Types } from "mongoose";
import { IAppLike } from "../interface/IAppLike";

export type AppLikeDocument = Document & IAppLike;

// For model
interface IAppLikeModel extends Model<AppLikeDocument> {}

// Create a Schema corresponding to the document interface.
const AppLikeSchema: Schema<AppLikeDocument> = new Schema({
  user: {
    type: Types.ObjectId,
    ref: "User",
    required: true,
  },
  app: {
    type: Types.ObjectId,
    ref: "App",
    required: true,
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
});

// Create unique compound index to prevent duplicate likes
AppLikeSchema.index({ user: 1, app: 1, deletedAt: 1 }, { unique: true });

const AppLike = model<AppLikeDocument, IAppLikeModel>("AppLike", AppLikeSchema);
export default AppLike;
