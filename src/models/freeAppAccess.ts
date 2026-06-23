import { model, Schema } from "mongoose";

/**
 * Tracks which distinct apps a Free-tier identity (logged-in user or
 * anonymous visitor) has opened the full detail of, per calendar month.
 * Pro users never get a doc here — the check is skipped entirely for them.
 */
const FreeAppAccessSchema = new Schema({
  identityKey: { type: String, required: true },
  month: { type: String, required: true }, // "YYYY-MM"
  appIds: [{ type: String }],
});

FreeAppAccessSchema.index({ identityKey: 1, month: 1 }, { unique: true });

const FreeAppAccess = model("FreeAppAccess", FreeAppAccessSchema);
export default FreeAppAccess;
