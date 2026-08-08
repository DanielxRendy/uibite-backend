import { Request, Response } from 'express';
import stripe from '../../../config/stripe';
import Subscription from '../../../models/subscription';
import PaymentHistory from '../../../models/paymentHistory';
import User from '../../../models/user';
import SubscriptionPlan from '../../../models/subscriptionPlan';
import { Types } from 'mongoose';
import { generateSerialKey } from '../../../utils/string';
import { createLifetimeSubscription } from '../../../utils/subscriptionHelper';
import { sendSubscriptionConfirmationEmail } from '../../../services/email';

/**
 * Stripe webhook handler
 * This endpoint receives events from Stripe about subscription changes
 */
export const stripeWebhookController = async (req: Request, res: Response) => {
  const sig = req.headers['stripe-signature'];

  if (!sig) {
    return res.status(400).send('No signature found');
  }

  let event;

  try {
    // Verify webhook signature
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET || ''
    );
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Handle the event
  try {
    switch (event.type) {
      case 'checkout.session.completed':
        await handleCheckoutSessionCompleted(event.data.object);
        break;

      case 'customer.subscription.created':
        await handleSubscriptionCreated(event.data.object);
        break;

      case 'customer.subscription.updated':
        await handleSubscriptionUpdated(event.data.object);
        break;

      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(event.data.object);
        break;

      case 'invoice.paid':
        await handleInvoicePaid(event.data.object);
        break;

      case 'invoice.payment_failed':
        await handleInvoicePaymentFailed(event.data.object);
        break;

      default:
        console.log(`Unhandled event type ${event.type}`);
    }

    res.json({ received: true });
  } catch (err: any) {
    console.error('Error processing webhook:', err);
    res.status(500).send(`Webhook Error: ${err.message}`);
  }
};

/**
 * Handle checkout session completed
 */
async function handleCheckoutSessionCompleted(session: any) {
  const { customer, subscription, metadata, mode } = session;

  if (!metadata?.userId || !metadata?.planId) {
    console.log('Missing required data in checkout session');
    return;
  }

  if (mode === 'payment') {
    // Lifetime (one-time payment) — Stripe never creates a Subscription
    // object for this mode, so there's nothing to retrieve from `subscription`.
    await createLifetimeSubscription({
      userId: metadata.userId,
      planId: metadata.planId,
      stripeCustomerId: customer as string,
      checkoutSessionId: session.id,
      amountTotal: session.amount_total ?? 0,
      currency: session.currency ?? 'usd',
      paymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : null,
    });
    console.log('Lifetime subscription created for user:', metadata.userId);

    // Send confirmation email fire-and-forget
    sendLifetimeConfirmationEmail(metadata.userId, metadata.planId, session).catch(() => {});
    return;
  }

  if (!subscription) {
    console.log('Missing required data in checkout session');
    return;
  }

  // Fetch full subscription details from Stripe
  const stripeSubscription = await stripe.subscriptions.retrieve(subscription as string);

  // Check if subscription already exists (to avoid duplicates)
  const existingSubscription = await Subscription.findOne({
    stripeSubscriptionId: stripeSubscription.id,
  });

  if (existingSubscription) {
    console.log('Subscription already exists:', existingSubscription._id);
    return;
  }

  // Create subscription in database
  const newSubscription = await Subscription.create({
    userId: new Types.ObjectId(metadata.userId),
    planId: new Types.ObjectId(metadata.planId),
    stripeSubscriptionId: stripeSubscription.id,
    stripeCustomerId: customer as string,
    status: stripeSubscription.status,
    currentPeriodStart: new Date(stripeSubscription.current_period_start * 1000),
    currentPeriodEnd: new Date(stripeSubscription.current_period_end * 1000),
    cancelAtPeriodEnd: stripeSubscription.cancel_at_period_end,
    trialStart: stripeSubscription.trial_start
      ? new Date(stripeSubscription.trial_start * 1000)
      : null,
    trialEnd: stripeSubscription.trial_end ? new Date(stripeSubscription.trial_end * 1000) : null,
  });

  // Update user's stripeCustomerId, currentSubscriptionId, and generate serialKey
  const updateData: any = {
    currentSubscriptionId: newSubscription._id,
    serialKey: generateSerialKey(),
  };

  // Set stripeCustomerId if not already set
  const user = await User.findById(metadata.userId);
  if (user && !user.stripeCustomerId) {
    updateData.stripeCustomerId = customer as string;
  }

  await User.findByIdAndUpdate(metadata.userId, updateData);

  console.log('Subscription created:', newSubscription._id);
  console.log('User updated with subscription:', {
    userId: metadata.userId,
    subscriptionId: newSubscription._id,
    stripeCustomerId: customer,
  });

  // Send confirmation email fire-and-forget
  sendRecurringConfirmationEmail(metadata.userId, metadata.planId, session, stripeSubscription).catch(() => {});
}

async function sendLifetimeConfirmationEmail(userId: string, planId: string, session: any) {
  try {
    const [user, plan] = await Promise.all([
      User.findById(userId).select('username email').lean(),
      SubscriptionPlan.findById(planId).select('name interval').lean(),
    ]);
    if (!user || !plan) return;
    await sendSubscriptionConfirmationEmail({
      username: (user as any).username,
      email: (user as any).email,
      planName: (plan as any).name,
      planInterval: 'lifetime',
      amount: (session.amount_total ?? 0) / 100,
      currency: session.currency ?? 'usd',
    });
  } catch (err: any) {
    console.error('[Email] Lifetime confirmation failed:', err?.message);
  }
}

async function sendRecurringConfirmationEmail(userId: string, planId: string, session: any, stripeSubscription: any) {
  try {
    const [user, plan] = await Promise.all([
      User.findById(userId).select('username email').lean(),
      SubscriptionPlan.findById(planId).select('name interval').lean(),
    ]);
    if (!user || !plan) return;
    const interval = (plan as any).interval === 'year' ? 'yearly' : 'monthly';
    await sendSubscriptionConfirmationEmail({
      username: (user as any).username,
      email: (user as any).email,
      planName: (plan as any).name,
      planInterval: interval,
      amount: (session.amount_total ?? stripeSubscription?.plan?.amount ?? 0) / 100,
      currency: session.currency ?? 'usd',
    });
  } catch (err: any) {
    console.error('[Email] Subscription confirmation failed:', err?.message);
  }
}

/**
 * Handle subscription created
 */
async function handleSubscriptionCreated(stripeSubscription: any) {
  console.log('Subscription created event:', stripeSubscription.id);
  // Usually handled by checkout.session.completed
}

/**
 * Handle subscription updated
 */
async function handleSubscriptionUpdated(stripeSubscription: any) {
  const subscription = await Subscription.findOne({
    stripeSubscriptionId: stripeSubscription.id,
  });

  if (!subscription) {
    console.log('Subscription not found:', stripeSubscription.id);
    return;
  }

  const oldStatus = subscription.status;
  const newStatus = stripeSubscription.status;

  // Update subscription details
  subscription.status = newStatus;
  subscription.currentPeriodStart = new Date(stripeSubscription.current_period_start * 1000);
  subscription.currentPeriodEnd = new Date(stripeSubscription.current_period_end * 1000);
  subscription.cancelAtPeriodEnd = stripeSubscription.cancel_at_period_end;

  if (stripeSubscription.canceled_at) {
    subscription.canceledAt = new Date(stripeSubscription.canceled_at * 1000);
  }

  await subscription.save();

  // Handle status changes that affect user's currentSubscriptionId
  // If subscription becomes inactive, remove from user
  if (
    ['active', 'trialing'].includes(oldStatus) &&
    !['active', 'trialing'].includes(newStatus)
  ) {
    await User.findByIdAndUpdate(subscription.userId, {
      currentSubscriptionId: null,
    });
    console.log('Removed subscription from user due to status change:', newStatus);
  }
  // If subscription becomes active again, set it as current
  else if (
    !['active', 'trialing'].includes(oldStatus) &&
    ['active', 'trialing'].includes(newStatus)
  ) {
    await User.findByIdAndUpdate(subscription.userId, {
      currentSubscriptionId: subscription._id,
    });
    console.log('Set subscription as current due to status change:', newStatus);
  }

  console.log('Subscription updated:', subscription._id, {
    oldStatus,
    newStatus,
  });
}

/**
 * Handle subscription deleted/canceled
 */
async function handleSubscriptionDeleted(stripeSubscription: any) {
  const subscription = await Subscription.findOne({
    stripeSubscriptionId: stripeSubscription.id,
  });

  if (!subscription) {
    console.log('Subscription not found:', stripeSubscription.id);
    return;
  }

  subscription.status = 'canceled';
  subscription.canceledAt = new Date();
  await subscription.save();

  // Remove current subscription, serial key, and plugin token from user
  const user = await User.findById(subscription.userId);
  if (user && user.currentSubscriptionId?.toString() === subscription._id.toString()) {
    await User.findByIdAndUpdate(subscription.userId, {
      currentSubscriptionId: null,
      serialKey: null,
      pluginToken: null,
    });
    console.log('Removed current subscription, serial key, and plugin token from user:', subscription._id);
  }

  console.log('Subscription canceled:', subscription._id);
}

/**
 * Handle successful invoice payment
 */
async function handleInvoicePaid(invoice: any) {
  const subscription = await Subscription.findOne({
    stripeSubscriptionId: invoice.subscription,
  });

  if (!subscription) {
    console.log('Subscription not found for invoice:', invoice.id);
    return;
  }

  // Create payment history record
  await PaymentHistory.create({
    userId: subscription.userId,
    subscriptionId: subscription._id,
    stripeInvoiceId: invoice.id,
    stripePaymentIntentId: invoice.payment_intent,
    amount: invoice.amount_paid / 100, // Convert from cents
    currency: invoice.currency,
    status: 'succeeded',
    paymentMethod: invoice.payment_method_types?.[0] || 'card',
    invoiceUrl: invoice.hosted_invoice_url,
    receiptUrl: invoice.invoice_pdf,
    paidAt: new Date(invoice.status_transitions.paid_at * 1000),
  });

  console.log('Payment recorded for subscription:', subscription._id);
}

/**
 * Handle failed invoice payment
 */
async function handleInvoicePaymentFailed(invoice: any) {
  const subscription = await Subscription.findOne({
    stripeSubscriptionId: invoice.subscription,
  });

  if (!subscription) {
    console.log('Subscription not found for invoice:', invoice.id);
    return;
  }

  // Create failed payment history record
  await PaymentHistory.create({
    userId: subscription.userId,
    subscriptionId: subscription._id,
    stripeInvoiceId: invoice.id,
    stripePaymentIntentId: invoice.payment_intent,
    amount: invoice.amount_due / 100,
    currency: invoice.currency,
    status: 'failed',
    paymentMethod: invoice.payment_method_types?.[0] || 'card',
    invoiceUrl: invoice.hosted_invoice_url,
  });

  // Update subscription status
  subscription.status = 'past_due';
  await subscription.save();

  console.log('Payment failed for subscription:', subscription._id);
}
