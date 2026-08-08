import mongoose, { Schema, Document } from "mongoose";

export interface IAiSearchLog extends Document {
  mode: "apps" | "screens" | "modules";
  query: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  durationMs: number;
  aiUsed: boolean;
  createdAt: Date;
}

const AiSearchLogSchema = new Schema<IAiSearchLog>(
  {
    mode: { type: String, enum: ["apps", "screens", "modules"], required: true },
    query: { type: String, required: true },
    inputTokens: { type: Number, default: 0 },
    outputTokens: { type: Number, default: 0 },
    costUsd: { type: Number, default: 0 },
    durationMs: { type: Number, default: 0 },
    aiUsed: { type: Boolean, default: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// TTL index — auto-delete logs older than 90 days to keep collection lean
AiSearchLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });
AiSearchLogSchema.index({ mode: 1, createdAt: -1 });

const AiSearchLog = mongoose.model<IAiSearchLog>("AiSearchLog", AiSearchLogSchema);
export default AiSearchLog;
