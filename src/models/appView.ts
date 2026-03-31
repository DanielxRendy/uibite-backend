import { model, Schema, Types } from "mongoose";

const AppViewSchema = new Schema({
  app: { type: Types.ObjectId, ref: "App", required: true },
  createdAt: { type: Date, default: Date.now },
});

const AppView = model("AppView", AppViewSchema);
export default AppView;
