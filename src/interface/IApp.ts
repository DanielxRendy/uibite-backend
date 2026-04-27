import { Types } from "mongoose";

export interface IApp {
  _id: Types.ObjectId | Record<string, unknown>;
  name: string;
  category: Types.ObjectId | Record<string, unknown> | null;
  subcategory: Types.ObjectId | Record<string, unknown> | null;
  platform: "iOS" | "Android" | "Both";
  iconUrl: string;
  iconFile: string; // file path
  screenshots: string[]; // file path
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
  countries: string[];
  linkPlayStore?: string;
  linkAppStore?: string;
  linkWebsite?: string;
  competitors: Types.ObjectId[];
  aiInsights: {
    companyDescription: string | null;
    industry: string | null;
    businessModel: string | null;
    founded: string | null;
    headquarters: string | null;
    targetAudience: string | null;
    keyFeatures: string[];
    generatedAt: Date | null;
  };
}
