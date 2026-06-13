import bcrypt from "bcrypt";
import { model, Model, Schema, Types } from "mongoose";
import { IUser } from "../interface/IUser";

export type UserDocument = Document & IUser;

// For model
interface IUserModel extends Model<UserDocument> {}

// Create a Schema corresponding to the document interface.
const UserSchema: Schema<UserDocument> = new Schema({
  username: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
  },
  userType: {
    type: String,
    enum: ["customer", "administrator"],
    required: true,
  },
  token: {
    type: String,
    default: null,
  },
  role: {
    type: String,
    default: null,
  },
  password: {
    type: String,
  },
  appLikes: [
    {
      type: Types.ObjectId,
      ref: "App",
      default: null,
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
  lastActiveAt: {
    type: Date,
    default: null,
  },
  firebaseUid: { type: String, index: true, sparse: true, default: null },
  avatarUrl: { type: String, default: null },
  stripeCustomerId: { type: String, index: true, sparse: true, default: null },
  currentSubscriptionId: {
    type: Types.ObjectId,
    ref: "Subscription",
    default: null,
  },
  serialKey: { type: String, index: true, sparse: true, default: null },
  pluginToken: { type: String, default: null },
  compareAppIds: [{ type: String }],
});

// Indexes
UserSchema.index({ token: 1 }, { sparse: true });
UserSchema.index({ pluginToken: 1 }, { sparse: true });

// Methods
UserSchema.methods.isValidPassword = async function (
  this: UserDocument,
  password: string
): Promise<boolean> {
  const compare = await bcrypt.compare(password, this?.password ?? "");
  return compare;
};

// Hide password field
UserSchema.set("toJSON", {
  transform: function (doc, ret, opt) {
    delete ret["password"];
    return ret;
  },
});

const User = model<UserDocument, IUserModel>("User", UserSchema);
export default User;
