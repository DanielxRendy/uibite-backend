import SubscriptionPlan from '../../models/subscriptionPlan';

/**
 * Create subscription plan seeds
 *
 * IMPORTANT: Before running this seed, you need to:
 * 1. Create products in Stripe Dashboard
 * 2. Create prices for each product
 * 3. Copy the Price IDs and Product IDs from Stripe
 * 4. Update the stripePriceId and stripeProductId in the data below
 *
 * To create products and prices in Stripe:
 * - Go to https://dashboard.stripe.com/products
 * - Click "Add product"
 * - Fill in the product details
 * - Add a recurring price with monthly billing
 * - Copy the Price ID (starts with price_) and Product ID (starts with prod_)
 */
export const createSubscriptionPlanSeeds = async () => {
  try {
    // Check if plans already exist
    const existingPlans = await SubscriptionPlan.find();
    if (existingPlans.length > 0) {
      console.log('Subscription plans already exist, skipping seed...');
      return;
    }

    // NOTE: 'pro' is the plan UIBite actually sells today (see WebApp/src/pages/Pricing).
    // 'business' is a placeholder tier for future team/agency seats — not yet on the live
    // pricing page. Update price/features here to match whatever is live before re-seeding.
    const plans = [
      {
        name: 'UIBite Pro',
        slug: 'pro',
        description: 'Unlimited access to the UIBite screen library, Figma plugin, and weekly design digest',
        price: 8, // $8/month (promo) — see WebApp/src/pages/Pricing for current live price
        currency: 'usd',
        interval: 'month',
        stripePriceId: 'price_XXXXXXXXXXXXXXXXX', // Replace with actual Stripe Price ID
        stripeProductId: 'prod_XXXXXXXXXXXXXXXXX', // Replace with actual Stripe Product ID
        features: [
          'Unlimited app & screen browsing (no monthly cap)',
          'Save unlimited screens per bookmark folder',
          'Add notes to saved screens',
          'Download screens in original resolution',
          'Figma plugin access with your serial key',
          'Compare up to 5 apps side-by-side',
          '2 app screen requests per month with full flow',
          'Weekly best app digest email',
        ],
        isActive: true,
      },
      {
        name: 'UIBite Business',
        slug: 'business',
        description: 'Everything in Pro, built for design teams',
        price: 49.99, // placeholder — not sold on the live pricing page yet
        currency: 'usd',
        interval: 'month',
        stripePriceId: 'price_YYYYYYYYYYYYYYYYY', // Replace with actual Stripe Price ID
        stripeProductId: 'prod_YYYYYYYYYYYYYYYYY', // Replace with actual Stripe Product ID
        features: [
          'Everything in Pro',
          'Multiple team seats',
          'Centralized billing',
          'Priority support',
        ],
        isActive: true,
      },
      {
        name: 'UIBite Lifetime',
        slug: 'lifetime',
        description: 'Pay once, own it forever — everything in Pro, no recurring billing',
        price: 55, // one-time — see WebApp/src/pages/Pricing for current live price
        currency: 'usd',
        interval: 'lifetime',
        stripePriceId: 'price_ZZZZZZZZZZZZZZZZZ', // Replace with a one-time (non-recurring) Stripe Price ID
        stripeProductId: 'prod_ZZZZZZZZZZZZZZZZZ', // Replace with actual Stripe Product ID
        features: [
          'Everything in Pro',
          'One-time payment, no renewal',
          'All future updates included',
        ],
        isActive: true,
      },
    ];

    await SubscriptionPlan.insertMany(plans);
    console.log('Subscription plan seeds created successfully!');
  } catch (error) {
    console.error('Error creating subscription plan seeds:', error);
    throw error;
  }
};
