import { Types } from "mongoose";

export interface IGlobalComponent {
  _id: Types.ObjectId | Record<string, unknown>;
  name: string;
  description: string;
  link: string;
  tags: string[];
  screenshots: IScreenshot[];
  category: Types.ObjectId | Record<string, unknown> | null;
  createdAt: Date;
  deletedAt: Date | null;
  updatedAt: Date | null;
  createdBy: Types.ObjectId | Record<string, unknown> | null;
  deletedBy: Types.ObjectId | Record<string, unknown> | null;
  updatedBy: Types.ObjectId | Record<string, unknown> | null;
}

export interface IScreenshot {
  fileName: string;
  filePath: string;
}
