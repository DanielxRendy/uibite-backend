import { Types } from "mongoose";

export interface IBookmark {
  _id: Types.ObjectId | Record<string, unknown>;
  user: Types.ObjectId | Record<string, unknown>;
  screenId: string;
  image: string;
  name: string;
  appId: string;
  appName: string;
  moduleId?: string | null;
  moduleName?: string | null;
  folder: string;
  note: string;
  tags: string[];
  savedAt: Date;
  createdAt: Date;
  deletedAt: Date | null;
  updatedAt: Date | null;
  createdBy: Types.ObjectId | Record<string, unknown> | null;
  deletedBy: Types.ObjectId | Record<string, unknown> | null;
  updatedBy: Types.ObjectId | Record<string, unknown> | null;
}
