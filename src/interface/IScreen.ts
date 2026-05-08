import { Types } from "mongoose";

export interface IScreen {
  _id: Types.ObjectId | Record<string, unknown>;
  app: Types.ObjectId | Record<string, unknown> | null;
  name: string;
  category: Types.ObjectId | Record<string, unknown> | null;
  image: string; // file path
  description: string;
  modul: Types.ObjectId | Record<string, unknown> | null;
  originalName: string;
  createdAt: Date;
  deletedAt: Date | null;
  updatedAt: Date | null;
  createdBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User
  deletedBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User or null
  updatedBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User or null
  order?: number;
  tags: string[];
}
