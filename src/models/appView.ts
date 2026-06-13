import { model, Schema, Types } from "mongoose";

const AppViewSchema = new Schema({
  app: { type: Types.ObjectId, ref: "App", required: true },
  userId: { type: Types.ObjectId, ref: "User", default: null },
  createdAt: { type: Date, default: Date.now },
});

AppViewSchema.index({ createdAt: 1 });
AppViewSchema.index({ app: 1, createdAt: 1 });
AppViewSchema.index({ userId: 1 }, { sparse: true });

const AppView = model("AppView", AppViewSchema);
export default AppView;
