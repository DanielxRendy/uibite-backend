import { model, Model, Schema, Types } from "mongoose";
import { IComponent } from "../interface/IComponent";

export type ComponentDocument = Document & IComponent;

// For model
interface IComponentModel extends Model<ComponentDocument> {}

// Create a Schema corresponding to the document interface.
const ComponentSchema: Schema<ComponentDocument> = new Schema({
  appId: {
    type: Types.ObjectId,
    ref: "App",
    default: null,
  },
  category: {
    type: String,
    required: true,
  },
  name: {
    type: String,
    required: true,
  },
  screens: [
    {
      type: String,
      required: true,
    },
  ],
  notes: {
    type: String,
    required: false,
    default: "",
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

const Component = model<ComponentDocument, IComponentModel>(
  "Component",
  ComponentSchema
);
export default Component;
