import { Types } from "mongoose";

export type FlowType =
  | "onboarding"
  | "auth"
  | "checkout"
  | "home"
  | "profile"
  | "settings"
  | "search"
  | "payment"
  | "discovery"
  | "other";

export interface IModul {
  _id: Types.ObjectId | Record<string, unknown>;
  name: string;
  description: string | null;
  flowType: FlowType | null;
  createdAt: Date;
  deletedAt: Date | null;
  updatedAt: Date | null;
  createdBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User
  deletedBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User or null
  updatedBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User or null
}
