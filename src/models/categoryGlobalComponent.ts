import { model, Model, Schema, Types } from "mongoose";
import { ICategoryGlobalComponent } from "../interface/ICategoryGlobalComponent";

export type CategoryGlobalComponentDocument = Document &
  ICategoryGlobalComponent;

// For model
interface ICategoryGlobalComponentModel
  extends Model<CategoryGlobalComponentDocument> {}

// Create a Schema corresponding to the document interface.
const CategoryGlobalComponentSchema: Schema<CategoryGlobalComponentDocument> =
  new Schema({
    name: {
      type: String,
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

const CategoryGlobalComponent = model<
  CategoryGlobalComponentDocument,
  ICategoryGlobalComponentModel
>("CategoryGlobalComponent", CategoryGlobalComponentSchema);
export default CategoryGlobalComponent;
