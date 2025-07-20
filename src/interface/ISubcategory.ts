import { Types } from "mongoose";

export interface ISubcategory {
  _id: Types.ObjectId | Record<string, unknown>;
  name: string;
  categoryId: Types.ObjectId | Record<string, unknown> | null;
  createdAt: Date;
  deletedAt: Date | null;
  updatedAt: Date | null;
  createdBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User
  deletedBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User or null
  updatedBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User or null
}
