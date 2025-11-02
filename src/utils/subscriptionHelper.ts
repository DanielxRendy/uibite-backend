import User from '../models/user';
import Subscription from '../models/subscription';
import { Types } from 'mongoose';

/**
 * Sync user's subscription state
 * This ensures user.currentSubscriptionId is always accurate
 */
export async function syncUserSubscriptionState(userId: string | Types.ObjectId) {
  try {
    const user = await User.findById(userId);
    if (!user) {
      console.error('User not found for sync:', userId);
      return;
    }

    // Find active subscription for user
    const activeSubscription = await Subscription.findOne({
      userId: new Types.ObjectId(userId.toString()),
      status: { $in: ['active', 'trialing'] },
      deletedAt: null,
    }).sort({ createdAt: -1 });

    const currentSubId = user.currentSubscriptionId?.toString();
    const activeSubId = activeSubscription?._id.toString();

    // Update if state is not in sync
    if (currentSubId !== activeSubId) {
      await User.findByIdAndUpdate(userId, {
        currentSubscriptionId: activeSubscription?._id || null,
      });

      console.log('Synced user subscription state:', {
        userId: userId.toString(),
        oldSubscription: currentSubId || 'none',
        newSubscription: activeSubId || 'none',
      });
    }
  } catch (error) {
    console.error('Error syncing user subscription state:', error);
  }
}

/**
 * Ensure user has stripeCustomerId
 * Returns true if user already has it, false if it needs to be set
 */
export async function ensureStripeCustomerId(userId: string | Types.ObjectId, stripeCustomerId: string): Promise<boolean> {
  try {
    const user = await User.findById(userId);
    if (!user) {
      console.error('User not found:', userId);
      return false;
    }

    if (!user.stripeCustomerId) {
      await User.findByIdAndUpdate(userId, {
        stripeCustomerId,
      });
      console.log('Set stripeCustomerId for user:', {
        userId: userId.toString(),
        stripeCustomerId,
      });
      return false;
    }

    return true;
  } catch (error) {
    console.error('Error ensuring stripeCustomerId:', error);
    return false;
  }
}

/**
 * Clean up user subscription references
 * Removes currentSubscriptionId if subscription is not active
 */
export async function cleanupUserSubscriptionReferences(userId: string | Types.ObjectId) {
  try {
    const user = await User.findById(userId);
    if (!user || !user.currentSubscriptionId) {
      return; // Nothing to clean
    }

    const subscription = await Subscription.findById(user.currentSubscriptionId);

    // If subscription doesn't exist or is not active, remove reference
    if (!subscription || !['active', 'trialing'].includes(subscription.status)) {
      await User.findByIdAndUpdate(userId, {
        currentSubscriptionId: null,
      });

      console.log('Cleaned up subscription reference:', {
        userId: userId.toString(),
        subscriptionId: user.currentSubscriptionId.toString(),
        reason: subscription ? `status: ${subscription.status}` : 'subscription not found',
      });
    }
  } catch (error) {
    console.error('Error cleaning up subscription references:', error);
  }
}

/**
 * Get user's active subscription with validation
 */
export async function getUserActiveSubscription(userId: string | Types.ObjectId) {
  try {
    const user = await User.findById(userId);
    if (!user) {
      return null;
    }

    // First try to get from currentSubscriptionId
    if (user.currentSubscriptionId) {
      const subscription = await Subscription.findById(user.currentSubscriptionId)
        .populate('planId');

      if (subscription && ['active', 'trialing'].includes(subscription.status)) {
        return subscription;
      }
    }

    // If currentSubscriptionId is not valid, find active subscription
    const activeSubscription = await Subscription.findOne({
      userId: new Types.ObjectId(userId.toString()),
      status: { $in: ['active', 'trialing'] },
      deletedAt: null,
    })
      .populate('planId')
      .sort({ createdAt: -1 });

    // Sync if found mismatch
    if (activeSubscription) {
      if (user.currentSubscriptionId?.toString() !== activeSubscription._id.toString()) {
        await User.findByIdAndUpdate(userId, {
          currentSubscriptionId: activeSubscription._id,
        });
        console.log('Auto-synced subscription reference');
      }
    } else if (user.currentSubscriptionId) {
      await User.findByIdAndUpdate(userId, {
        currentSubscriptionId: null,
      });
      console.log('Auto-cleaned subscription reference');
    }

    return activeSubscription;
  } catch (error) {
    console.error('Error getting user active subscription:', error);
    return null;
  }
}
