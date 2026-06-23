import stripe from '../../config/stripe';
import SubscriptionPlan from '../../models/subscriptionPlan';
import Subscription from '../../models/subscription';
import PaymentHistory from '../../models/paymentHistory';
import User from '../../models/user';
import { Types } from 'mongoose';
import { getUserActiveSubscription, ensureStripeCustomerId, createLifetimeSubscription } from '../../utils/subscriptionHelper';
import { generateSerialKey } from '../../utils/string';

export class SubscriptionUseCase {
  /**
   * Get all active subscription plans
   */
  async getPlans() {
    const plans = await SubscriptionPlan.find({
      isActive: true,
      deletedAt: null,
    }).sort({ price: 1 });

    return plans;
  }

  /**
   * Get a specific plan by slug
   */
  async getPlanBySlug(slug: string) {
    const plan = await SubscriptionPlan.findOne({
      slug,
      isActive: true,
      deletedAt: null,
    });

    if (!plan) {
      throw new Error('Plan not found');
    }

    return plan;
  }

  /**
   * Create Stripe checkout session for subscription
   */
  async createCheckoutSession(userId: string, planSlug: string, successUrl: string, cancelUrl: string) {
    const user = await User.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    const plan = await this.getPlanBySlug(planSlug);

    // Check if user already has an active subscription
    const existingSubscription = await Subscription.findOne({
      userId: new Types.ObjectId(userId),
      status: { $in: ['active', 'trialing'] },
      deletedAt: null,
    });

    if (existingSubscription) {
      throw new Error('User already has an active subscription');
    }

    // Create or get Stripe customer
    let stripeCustomerId = user.stripeCustomerId;

    if (!stripeCustomerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        name: user.username,
        metadata: {
          userId: userId,
        },
      });

      stripeCustomerId = customer.id;

      // Update user with Stripe customer ID
      await ensureStripeCustomerId(userId, stripeCustomerId);
    }

    // Lifetime plans are a one-time payment, not a recurring subscription
    const isLifetime = plan.interval === 'lifetime';

    // Create Stripe checkout session
    const session = await stripe.checkout.sessions.create({
      customer: stripeCustomerId,
      mode: isLifetime ? 'payment' : 'subscription',
      payment_method_types: ['card'],
      line_items: [
        {
          price: plan.stripePriceId,
          quantity: 1,
        },
      ],
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: {
        userId: userId,
        planId: plan._id.toString(),
      },
    });

    return {
      sessionId: session.id,
      url: session.url,
    };
  }

  /**
   * Get user's current subscription
   */
  async getUserSubscription(userId: string) {
    // Use helper function to get active subscription with auto-sync
    const activeSubscription = await getUserActiveSubscription(userId);

    if (activeSubscription) {
      return activeSubscription;
    }

    // If no active subscription, return most recent (including canceled ones)
    const subscription = await Subscription.findOne({
      userId: new Types.ObjectId(userId),
      deletedAt: null,
    })
      .populate('planId')
      .sort({ createdAt: -1 });

    return subscription;
  }

  /**
   * Cancel subscription at period end
   */
  async cancelSubscription(userId: string) {
    try {
      const subscription = await Subscription.findOne({
        userId: new Types.ObjectId(userId),
        status: { $in: ['active', 'trialing'] },
        deletedAt: null,
      }).populate('planId');

      if (!subscription) {
        throw new Error('No active subscription found');
      }

      if (subscription.isLifetime) {
        throw new Error("Lifetime purchases don't need to be canceled");
      }

      // Check if already scheduled for cancellation
      if (subscription.cancelAtPeriodEnd) {
        throw new Error('Subscription is already scheduled for cancellation');
      }

      console.log('Canceling subscription:', {
        subscriptionId: subscription._id,
        stripeSubscriptionId: subscription.stripeSubscriptionId,
        userId,
        currentPeriodEnd: subscription.currentPeriodEnd,
      });

      // Cancel subscription in Stripe
      const stripeSubscription = await stripe.subscriptions.update(
        subscription.stripeSubscriptionId,
        {
          cancel_at_period_end: true,
        }
      );

      // Update local subscription
      subscription.cancelAtPeriodEnd = true;
      await subscription.save();

      console.log('Subscription canceled successfully:', {
        subscriptionId: subscription._id,
        willEndAt: subscription.currentPeriodEnd,
      });

      return subscription;
    } catch (error: any) {
      console.error('Error canceling subscription:', error);
      throw new Error(error.message || 'Failed to cancel subscription');
    }
  }

  /**
   * Reactivate canceled subscription
   */
  async reactivateSubscription(userId: string) {
    try {
      const subscription = await Subscription.findOne({
        userId: new Types.ObjectId(userId),
        status: { $in: ['active', 'trialing'] },
        cancelAtPeriodEnd: true,
        deletedAt: null,
      }).populate('planId');

      if (!subscription) {
        throw new Error('No subscription found to reactivate');
      }

      if (subscription.isLifetime) {
        throw new Error('Lifetime purchases are always active');
      }

      console.log('Reactivating subscription:', {
        subscriptionId: subscription._id,
        stripeSubscriptionId: subscription.stripeSubscriptionId,
        userId,
      });

      // Reactivate subscription in Stripe
      await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
        cancel_at_period_end: false,
      });

      // Update local subscription
      subscription.cancelAtPeriodEnd = false;
      await subscription.save();

      console.log('Subscription reactivated successfully:', {
        subscriptionId: subscription._id,
      });

      return subscription;
    } catch (error: any) {
      console.error('Error reactivating subscription:', error);
      throw new Error(error.message || 'Failed to reactivate subscription');
    }
  }

  /**
   * Get payment history for user
   */
  async getPaymentHistory(userId: string, limit: number = 10) {
    const payments = await PaymentHistory.find({
      userId: new Types.ObjectId(userId),
    })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('subscriptionId');

    return payments;
  }

  /**
   * Create Stripe billing portal session
   */
  async createBillingPortalSession(userId: string, returnUrl: string) {
    const user = await User.findById(userId);
    if (!user || !user.stripeCustomerId) {
      throw new Error('User does not have a Stripe customer account');
    }

    const session = await stripe.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: returnUrl,
    });

    return {
      url: session.url,
    };
  }

  /**
   * Check if user has active subscription
   */
  async hasActiveSubscription(userId: string): Promise<boolean> {
    const subscription = await Subscription.findOne({
      userId: new Types.ObjectId(userId),
      status: { $in: ['active', 'trialing'] },
      deletedAt: null,
    });

    return !!subscription;
  }

  /**
   * Verify checkout session and get subscription details
   */
  async verifyCheckoutSession(sessionId: string) {
    try {
      const session = await stripe.checkout.sessions.retrieve(sessionId, {
        expand: ['subscription', 'customer'],
      });

      if (!session) {
        throw new Error('Session not found');
      }

      let subscription = null;

      if (session.subscription && typeof session.subscription === 'object') {
        const stripeSubscription = session.subscription as any;

        // Try to find existing subscription in DB
        subscription = await Subscription.findOne({
          stripeSubscriptionId: stripeSubscription.id,
        }).populate('planId');

        // Fallback: if payment is paid but webhook hasn't created the subscription yet, create it now
        if (!subscription && session.payment_status === 'paid' && session.metadata?.userId && session.metadata?.planId) {
          const existingByUser = await Subscription.findOne({
            stripeSubscriptionId: stripeSubscription.id,
          });

          if (!existingByUser) {
            const newSubscription = await Subscription.create({
              userId: new Types.ObjectId(session.metadata.userId),
              planId: new Types.ObjectId(session.metadata.planId),
              stripeSubscriptionId: stripeSubscription.id,
              stripeCustomerId: typeof session.customer === 'string' ? session.customer : (session.customer as any)?.id,
              status: stripeSubscription.status,
              currentPeriodStart: new Date(stripeSubscription.current_period_start * 1000),
              currentPeriodEnd: new Date(stripeSubscription.current_period_end * 1000),
              cancelAtPeriodEnd: stripeSubscription.cancel_at_period_end,
              trialStart: stripeSubscription.trial_start ? new Date(stripeSubscription.trial_start * 1000) : null,
              trialEnd: stripeSubscription.trial_end ? new Date(stripeSubscription.trial_end * 1000) : null,
            });

            const user = await User.findById(session.metadata.userId);
            const updateData: any = { currentSubscriptionId: newSubscription._id, serialKey: generateSerialKey() };
            if (user && !user.stripeCustomerId) {
              updateData.stripeCustomerId = typeof session.customer === 'string' ? session.customer : (session.customer as any)?.id;
            }
            await User.findByIdAndUpdate(session.metadata.userId, updateData);

            console.log('[verifyCheckoutSession] Fallback: subscription created for user', session.metadata.userId);

            subscription = await Subscription.findById(newSubscription._id).populate('planId');
          }
        }
      } else if (
        session.mode === 'payment' &&
        session.payment_status === 'paid' &&
        session.metadata?.userId &&
        session.metadata?.planId
      ) {
        // Lifetime (one-time payment) — no Stripe Subscription object exists.
        // Fallback in case the webhook hasn't created it yet.
        const created = await createLifetimeSubscription({
          userId: session.metadata.userId,
          planId: session.metadata.planId,
          stripeCustomerId: typeof session.customer === 'string' ? session.customer : (session.customer as any)?.id,
          checkoutSessionId: session.id,
          amountTotal: session.amount_total ?? 0,
          currency: session.currency ?? 'usd',
          paymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : null,
        });

        subscription = await Subscription.findById(created._id).populate('planId');
      }

      return {
        session: {
          id: session.id,
          status: session.status,
          paymentStatus: session.payment_status,
          customerEmail: session.customer_details?.email,
          amountTotal: session.amount_total ? session.amount_total / 100 : 0,
          currency: session.currency,
        },
        subscription,
      };
    } catch (error: any) {
      throw new Error(`Failed to verify session: ${error.message}`);
    }
  }
}

export default new SubscriptionUseCase();
