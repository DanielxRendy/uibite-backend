import { Types } from "mongoose";

export interface IAppLike {
  _id: Types.ObjectId | Record<string, unknown>;
  user: Types.ObjectId | Record<string, unknown> | null; // Referencing User
  app: Types.ObjectId | Record<string, unknown> | null; // Referencing App
  createdAt: Date;
  deletedAt: Date | null;
  updatedAt: Date | null;
  createdBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User
  deletedBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User or null
  updatedBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User or null
}
