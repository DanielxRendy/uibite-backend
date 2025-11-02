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

    const plans = [
      {
        name: 'Screenboard Pro',
        slug: 'pro',
        description: 'Perfect for individual designers and small teams',
        price: 19.99, // $19.99/month
        currency: 'usd',
        interval: 'month',
        stripePriceId: 'price_XXXXXXXXXXXXXXXXX', // Replace with actual Stripe Price ID
        stripeProductId: 'prod_XXXXXXXXXXXXXXXXX', // Replace with actual Stripe Product ID
        features: [
          'Unlimited screen designs',
          'Up to 10 projects',
          'Component library',
          'Export to PNG/SVG',
          'Basic analytics',
          'Email support',
        ],
        isActive: true,
      },
      {
        name: 'Screenboard Business',
        slug: 'business',
        description: 'For growing teams and agencies',
        price: 49.99, // $49.99/month
        currency: 'usd',
        interval: 'month',
        stripePriceId: 'price_YYYYYYYYYYYYYYYYY', // Replace with actual Stripe Price ID
        stripeProductId: 'prod_YYYYYYYYYYYYYYYYY', // Replace with actual Stripe Product ID
        features: [
          'Everything in Pro',
          'Unlimited projects',
          'Advanced component library',
          'Team collaboration',
          'Priority support',
          'Advanced analytics',
          'Custom branding',
          'API access',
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
