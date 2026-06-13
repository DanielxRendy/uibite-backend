import { model, Model, Schema, Types } from "mongoose";
import { ICategory } from "../interface/ICategory";

export type CategoryDocument = Document & ICategory;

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

const Category = model<CategoryDocument, ICategoryModel>(
  "Category",
  ScreenSchema
);
export default Category;
