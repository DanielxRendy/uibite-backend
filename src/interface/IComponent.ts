import { Types } from "mongoose";

export interface IComponent {
  _id: Types.ObjectId | Record<string, unknown>;
  name: string;
  notes: string;
  category: string;
  appId: Types.ObjectId | Record<string, unknown> | null;
  screens: string[] | null; // Referencing User
  createdAt: Date;
  deletedAt: Date | null;
  updatedAt: Date | null;
  createdBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User
  deletedBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User or null
  updatedBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User or null
}
