import { model, Model, Schema, Types } from "mongoose";
import { ISubcategory } from "../interface/ISubcategory";

export type SubcategoryDocument = Document & ISubcategory;

// For model
interface ISubcategoryModel extends Model<SubcategoryDocument> {}

// Create a Schema corresponding to the document interface.
const ScreenSchema: Schema<SubcategoryDocument> = new Schema({
  name: {
    type: String,
    required: true,
  },
  categoryId: {
    type: Types.ObjectId,
    ref: "Category",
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

const Subcategory = model<SubcategoryDocument, ISubcategoryModel>(
  "Subcategory",
  ScreenSchema
);
export default Subcategory;
