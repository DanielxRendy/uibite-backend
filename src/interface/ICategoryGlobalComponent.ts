import { Types } from "mongoose";

export interface ICategoryGlobalComponent {
  _id: Types.ObjectId | Record<string, unknown>;
  name: string;
  createdAt: Date;
  deletedAt: Date | null;
  updatedAt: Date | null;
  createdBy: Types.ObjectId | Record<string, unknown> | null;
  deletedBy: Types.ObjectId | Record<string, unknown> | null;
  updatedBy: Types.ObjectId | Record<string, unknown> | null;
}
