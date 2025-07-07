import { Types } from "mongoose";

export interface IApp {
  _id: Types.ObjectId | Record<string, unknown>;
  name: string;
  category: string;
  subcategory: string;
  platform: "iOS" | "Android" | "Both";
  iconUrl: string;
  screenshots: string[];
  screens: Types.ObjectId[];
  description: string;
  downloads: string;
  rating: number;
  tags: string[];
  color: string;
  company: string;
  // isLiked: boolean;
  featured: boolean;
  trending: boolean;
  createdAt: Date;
  deletedAt: Date | null;
  updatedAt: Date | null;
  createdBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User
  deletedBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User or null
  updatedBy: Types.ObjectId | Record<string, unknown> | null; // Referencing User or null
}
