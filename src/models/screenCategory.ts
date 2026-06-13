import { model, Model, Schema, Types } from "mongoose";
import { IScreenCategory } from "../interface/IScreenCategory";

export type CategoryDocument = Document & IScreenCategory;

// For model
interface ICategoryModel extends Model<CategoryDocument> {}

// Create a Schema corresponding to the document interface.
const ScreenSchema: Schema<CategoryDocument> = new Schema({
  name: {
    type: String,
    required: true,
    unique: true,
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

const ScreenCategory = model<CategoryDocument, ICategoryModel>(
  "ScreenCategory",
  ScreenSchema
);
export default ScreenCategory;
