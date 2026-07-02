import { Types } from "mongoose";

export interface ITop10ManualEntry {
  app: Types.ObjectId | Record<string, unknown>;
  rank: number;
}

export interface ITop10Config {
  _id: Types.ObjectId | Record<string, unknown>;
  key: string;
  mode: "auto" | "manual";
  manualApps: ITop10ManualEntry[];
  updatedAt: Date | null;
  updatedBy: Types.ObjectId | Record<string, unknown> | null;
}
