import { model, Model, Schema, Types } from "mongoose";
import { IScreen } from "../interface/IScreen";

export type ScreenDocument = Document & IScreen;

// For model
interface IUserModel extends Model<ScreenDocument> {}

// Create a Schema corresponding to the document interface.
const ScreenSchema: Schema<ScreenDocument> = new Schema({
  app: {
    type: Types.ObjectId,
    ref: "App",
    default: null,
  },
  modul: {
    type: Types.ObjectId,
    ref: "Modul",
    default: null,
  },
  name: {
    type: String,
    required: false,
    default: "",
  },
  category: {
    type: Types.ObjectId,
    ref: "ScreenCategory",
    default: null,
    required: true,
  },
  image: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    required: false,
    default: "",
  },
  originalName: {
    type: String,
    required: false,
    default: "",
  },
  tags: [
    {
      type: String,
      required: false,
    },
  ],
  order: {
    type: Number,
    default: undefined,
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
});

const Screen = model<ScreenDocument, IUserModel>("Screen", ScreenSchema);
export default Screen;
