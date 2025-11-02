# User Subscription Fields Management

This document explains how user subscription-related fields (`stripeCustomerId` and `currentSubscriptionId`) are managed throughout the subscription lifecycle.

## User Fields

### `stripeCustomerId` (String)
- **Purpose**: Links user account to Stripe customer
- **Type**: String (Stripe customer ID, e.g., `cus_xxxxxxxxxxxxx`)
- **Set Once**: Yes, once set it should not change
- **Nullable**: Yes, only set when user creates first subscription

### `currentSubscriptionId` (ObjectId)
- **Purpose**: Quick reference to user's active subscription
- **Type**: ObjectId (reference to Subscription model)
- **Dynamic**: Yes, changes based on subscription status
- **Nullable**: Yes, null when no active subscription

---

## Field Management Lifecycle

### 1. When User Creates Checkout Session

**File**: `Backend/src/usecase/User/subscription.usecase.ts`
**Method**: `createCheckoutSession()`

#### Actions:
1. **Check if user has `stripeCustomerId`**:
   - ✅ If exists → Use existing customer ID
   - ❌ If not exists → Create new Stripe customer and set `stripeCustomerId`

2. **Validation**:
   - Check if user already has active subscription
   - Prevent multiple active subscriptions

```typescript
// Create Stripe customer if needed
if (!user.stripeCustomerId) {
  const customer = await stripe.customers.create({
    email: user.email,
    name: user.username,
    metadata: { userId: userId },
  });
  await ensureStripeCustomerId(userId, customer.id);
}
```

---

### 2. When Checkout Session Completes (Payment Success)

**File**: `Backend/src/controller/User/Subscription/webhook.ts`
**Event**: `checkout.session.completed`

#### Actions:
1. **Create Subscription in Database**
2. **Update User Fields**:
   - Set `currentSubscriptionId` → New subscription ID
   - Set `stripeCustomerId` → If not already set

```typescript
const updateData: any = {
  currentSubscriptionId: newSubscription._id,
};

// Set stripeCustomerId if not already set
if (!user.stripeCustomerId) {
  updateData.stripeCustomerId = customer as string;
}

await User.findByIdAndUpdate(userId, updateData);
```

#### Important:
- Prevents duplicate subscriptions
- Only sets `stripeCustomerId` once
- Always sets `currentSubscriptionId` for new active subscription

---

### 3. When Subscription Status Changes

**File**: `Backend/src/controller/User/Subscription/webhook.ts`
**Event**: `customer.subscription.updated`

#### Actions Based on Status Change:

**From Active → Inactive** (active/trialing → past_due/canceled/unpaid):
- Set `currentSubscriptionId` → `null`
- Keep `stripeCustomerId` unchanged

**From Inactive → Active** (past_due/canceled → active/trialing):
- Set `currentSubscriptionId` → Subscription ID
- Keep `stripeCustomerId` unchanged

```typescript
// If subscription becomes inactive
if (['active', 'trialing'].includes(oldStatus) &&
    !['active', 'trialing'].includes(newStatus)) {
  await User.findByIdAndUpdate(userId, {
    currentSubscriptionId: null,
  });
}

// If subscription becomes active again
else if (!['active', 'trialing'].includes(oldStatus) &&
         ['active', 'trialing'].includes(newStatus)) {
  await User.findByIdAndUpdate(userId, {
    currentSubscriptionId: subscription._id,
  });
}
```

---

### 4. When Subscription is Canceled/Deleted

**File**: `Backend/src/controller/User/Subscription/webhook.ts`
**Event**: `customer.subscription.deleted`

#### Actions:
1. **Update Subscription Status** → 'canceled'
2. **Update User Fields**:
   - Set `currentSubscriptionId` → `null` (only if this was the current subscription)
   - Keep `stripeCustomerId` unchanged

```typescript
const user = await User.findById(subscription.userId);
if (user && user.currentSubscriptionId?.toString() === subscription._id.toString()) {
  await User.findByIdAndUpdate(userId, {
    currentSubscriptionId: null,
  });
}
```

#### Why Keep stripeCustomerId?
- User might resubscribe later
- Maintains payment method history
- Enables faster checkout on next subscription

---

### 5. When User Manually Cancels Subscription

**File**: `Backend/src/usecase/User/subscription.usecase.ts`
**Method**: `cancelSubscription()`

#### Actions:
1. **Cancel in Stripe** → Set `cancel_at_period_end: true`
2. **Update Database** → Set `cancelAtPeriodEnd: true`
3. **User Fields**:
   - Keep `currentSubscriptionId` → Unchanged (subscription still active until period end)
   - Keep `stripeCustomerId` → Unchanged

#### Important:
- Subscription remains active until end of billing period
- `currentSubscriptionId` only removed when subscription actually ends (via webhook)

---

### 6. When User Reactivates Subscription

**File**: `Backend/src/usecase/User/subscription.usecase.ts`
**Method**: `reactivateSubscription()`

#### Actions:
1. **Reactivate in Stripe** → Set `cancel_at_period_end: false`
2. **Update Database** → Set `cancelAtPeriodEnd: false`
3. **User Fields**:
   - Keep `currentSubscriptionId` → Already set (subscription was still active)
   - Keep `stripeCustomerId` → Unchanged

---

## Helper Functions

**File**: `Backend/src/utils/subscriptionHelper.ts`

### `syncUserSubscriptionState(userId)`
Ensures `currentSubscriptionId` matches actual active subscription.

**Use Case**: Manual sync after data inconsistencies

```typescript
const activeSubscription = await Subscription.findOne({
  userId,
  status: { $in: ['active', 'trialing'] },
  deletedAt: null,
});

await User.findByIdAndUpdate(userId, {
  currentSubscriptionId: activeSubscription?._id || null,
});
```

### `ensureStripeCustomerId(userId, stripeCustomerId)`
Sets `stripeCustomerId` only if not already set.

**Use Case**: Creating first Stripe customer for user

### `cleanupUserSubscriptionReferences(userId)`
Removes `currentSubscriptionId` if subscription is not active.

**Use Case**: Data cleanup, consistency checks

### `getUserActiveSubscription(userId)`
Gets active subscription with auto-sync of `currentSubscriptionId`.

**Use Case**: Getting user subscription with validation

---

## Status-Based Field States

| Subscription Status | currentSubscriptionId | stripeCustomerId | Notes |
|--------------------|-----------------------|------------------|-------|
| No subscription yet | `null` | `null` | New user |
| active | Subscription ID | Customer ID | Active subscription |
| trialing | Subscription ID | Customer ID | In trial period |
| past_due | `null` | Customer ID | Payment failed |
| canceled | `null` | Customer ID | Subscription ended |
| incomplete | `null` | Customer ID | Payment incomplete |
| unpaid | `null` | Customer ID | Unpaid invoice |

---

## Important Rules

### ✅ DO:
1. **Always use helper functions** when updating user subscription fields
2. **Check existing values** before setting `stripeCustomerId`
3. **Validate subscription status** before setting `currentSubscriptionId`
4. **Use webhook events** as source of truth for status changes
5. **Keep stripeCustomerId** even after subscription cancellation

### ❌ DON'T:
1. **Never overwrite** existing `stripeCustomerId`
2. **Never set** `currentSubscriptionId` to inactive subscription
3. **Never delete** user's `stripeCustomerId` (keep for future subscriptions)
4. **Never bypass** webhook handlers for status updates
5. **Never allow** multiple active subscriptions per user

---

## Validation Queries

### Check User Subscription Consistency
```javascript
// Find users with currentSubscriptionId but no active subscription
db.users.aggregate([
  {
    $lookup: {
      from: 'subscriptions',
      localField: 'currentSubscriptionId',
      foreignField: '_id',
      as: 'subscription'
    }
  },
  {
    $match: {
      currentSubscriptionId: { $ne: null },
      'subscription.status': { $nin: ['active', 'trialing'] }
    }
  }
]);
```

### Check Stripe Customer ID Consistency
```javascript
// Find users with multiple Stripe customer IDs
db.users.aggregate([
  {
    $group: {
      _id: '$stripeCustomerId',
      count: { $sum: 1 },
      users: { $push: '$email' }
    }
  },
  {
    $match: {
      count: { $gt: 1 },
      _id: { $ne: null }
    }
  }
]);
```

---

## Troubleshooting

### Problem: User has `currentSubscriptionId` but subscription is canceled
**Solution**: Run `cleanupUserSubscriptionReferences(userId)`

### Problem: User has multiple active subscriptions
**Prevention**: Validation in `createCheckoutSession()` prevents this
**Fix**: Manually cancel duplicates, keep most recent

### Problem: User's `stripeCustomerId` is missing but has subscription
**Solution**: Get from subscription record and run `ensureStripeCustomerId()`

### Problem: Webhook not updating user fields
**Check**:
1. Webhook signature verification
2. Stripe webhook is configured correctly
3. Server logs for errors
4. Database connection

---

## Testing Checklist

- [ ] New user subscribes → Both fields set correctly
- [ ] User with existing customer subscribes again → Customer ID unchanged
- [ ] Subscription expires → `currentSubscriptionId` set to null
- [ ] User cancels subscription → Fields correct until period end
- [ ] User reactivates subscription → Fields restored correctly
- [ ] Payment fails → `currentSubscriptionId` set to null
- [ ] User resubscribes after cancellation → Uses same customer ID

---

## Summary

The key principles:

1. **stripeCustomerId** = Set once, keep forever (for payment history)
2. **currentSubscriptionId** = Dynamic, reflects current active subscription only
3. **Webhooks** = Source of truth for all subscription state changes
4. **Helper functions** = Ensure consistency and prevent errors
5. **Validation** = Prevent invalid states before they happen
