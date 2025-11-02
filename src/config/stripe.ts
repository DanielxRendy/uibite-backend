import Stripe from "stripe";
import sanitizedConfig from "../config";

if (!sanitizedConfig.STRIPE_SECRET_KEY) {
  throw new Error("STRIPE_SECRET_KEY is not defined in environment variables");
}

// Initialize Stripe with your secret key
const stripe = new Stripe(sanitizedConfig.STRIPE_SECRET_KEY, {
  // apiVersion: "2024-12-18.acacia",
  typescript: true,
});

export default stripe;
