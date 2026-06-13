import { model, Model, Schema, Types } from "mongoose";
import { IModul } from "../interface/IModul";

export type ModulDocument = Document & IModul;

// For model
interface IModulModel extends Model<ModulDocument> {}

// Create a Schema corresponding to the document interface.
const ScreenSchema: Schema<ModulDocument> = new Schema({
  name: {
    type: String,
    required: true,
    unique: true,
  },
  description: {
    type: String,
    default: null,
  },
  flowType: {
    type: String,
    enum: ["onboarding", "auth", "checkout", "home", "profile", "settings", "search", "payment", "discovery", "other", null],
    default: null,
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

const Modul = model<ModulDocument, IModulModel>("Modul", ScreenSchema);
export default Modul;
