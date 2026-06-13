import { model, Model, Schema, Types } from "mongoose";
import { IGlobalComponent } from "../interface/IGlobalComponent";

export type GlobalComponentDocument = Document & IGlobalComponent;

// For model
interface IGlobalComponentModel extends Model<GlobalComponentDocument> {}

// Create a Schema corresponding to the document interface.
const GlobalComponentSchema: Schema<GlobalComponentDocument> = new Schema({
  name: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    required: false,
  },
  category: {
    type: Types.ObjectId,
    ref: "CategoryGlobalComponent",
    default: null,
    required: true,
  },
  link: {
    type: String,
    required: false,
  },
  tags: [
    {
      type: String,
      required: false,
    },
  ],
  screenshots: [
    {
      fileName: {
        type: String,
        required: false,
      },
      filePath: {
        type: String,
        required: false,
      },
    },
  ],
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

const GlobalComponent = model<GlobalComponentDocument, IGlobalComponentModel>(
  "GlobalComponent",
  GlobalComponentSchema
);
export default GlobalComponent;
