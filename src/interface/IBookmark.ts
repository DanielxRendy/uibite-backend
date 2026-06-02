import { Types } from "mongoose";

export interface IBookmarkScreen {
  screenId: string;
  image: string;
  name: string;
  appId: string;
  appName: string;
  moduleId?: string | null;
  moduleName?: string | null;
  note: string;
  tags: string[];
  savedAt: Date;
}

export interface IBookmark {
  _id: Types.ObjectId | Record<string, unknown>;
  user: Types.ObjectId | Record<string, unknown>;
  name: string;
  screens: IBookmarkScreen[];
  createdAt: Date;
  deletedAt: Date | null;
  updatedAt: Date | null;
  createdBy: Types.ObjectId | Record<string, unknown> | null;
  deletedBy: Types.ObjectId | Record<string, unknown> | null;
  updatedBy: Types.ObjectId | Record<string, unknown> | null;
}
