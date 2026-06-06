import { model, Schema } from "mongoose";

interface IPasswordResetToken {
  email: string;
  otp: string;
  expiredAt: Date;
  requestedAt: Date;
}

const PasswordResetTokenSchema = new Schema<IPasswordResetToken>({
  email: { type: String, required: true, index: true },
  otp: { type: String, required: true, unique: true, index: true },
  expiredAt: { type: Date, required: true },
  requestedAt: { type: Date, required: true },
});

const PasswordResetToken = model<IPasswordResetToken>("PasswordResetToken", PasswordResetTokenSchema);
export default PasswordResetToken;
