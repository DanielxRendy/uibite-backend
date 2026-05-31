import { Types } from "mongoose";

export interface IUser {
  _id: Types.ObjectId | Record<string, unknown>;
  username: string;
  email: string;
  password: string | null;
  userType: "customer" | "administrator";
  token: string | null;
  appLikes: string[]; // list app like
  role: string;
  createdAt: Date;
  deletedAt: Date | null;
  updatedAt: Date | null;
  createdBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User
  deletedBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User or null
  updatedBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User or null
  lastActiveAt: Date | null;
  isValidPassword: (password: string) => Promise<boolean>;
  firebaseUid?: string; // optional field to store firebase uid
  avatarUrl?: string | null;
  stripeCustomerId?: string | null; // Stripe customer ID
  currentSubscriptionId?: Types.ObjectId | Record<string, unknown> | null; // Reference to active subscription
  serialKey?: string | null; // Generated on subscription activation, used for Figma plugin login
  pluginToken?: string | null; // Separate JWT token for Figma plugin session
  customFolders?: string[]; // User-defined bookmark folder names (allows empty folders)
  compareAppIds?: string[]; // App IDs currently in compare list (max 2)
}
