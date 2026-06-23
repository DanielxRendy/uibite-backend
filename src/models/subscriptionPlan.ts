import mongoose, { Schema, Document } from 'mongoose';

export interface ISubscriptionPlan extends Document {
  name: string;
  slug: 'pro' | 'business' | 'lifetime';
  description: string;
  price: number;
  currency: string;
  interval: 'month' | 'year' | 'lifetime';
  stripePriceId: string;
  stripeProductId: string;
  features: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

const SubscriptionPlanSchema: Schema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      enum: ['pro', 'business', 'lifetime'],
      unique: true,
    },
    description: {
      type: String,
      required: true,
    },
    price: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      required: true,
      default: 'usd',
    },
    interval: {
      type: String,
      required: true,
      enum: ['month', 'year', 'lifetime'],
      default: 'month',
    },
    stripePriceId: {
      type: String,
      required: true,
      unique: true,
    },
    stripeProductId: {
      type: String,
      required: true,
    },
    features: {
      type: [String],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Index for quick lookups
SubscriptionPlanSchema.index({ slug: 1, isActive: 1 });
SubscriptionPlanSchema.index({ deletedAt: 1 });

export default mongoose.model<ISubscriptionPlan>('SubscriptionPlan', SubscriptionPlanSchema);
