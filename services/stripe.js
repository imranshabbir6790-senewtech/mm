// Minimal Stripe SDK integration for Next.js backend (API routes)
// You must set STRIPE_SECRET_KEY in your .env.local for real API usage

import Stripe from 'stripe';

const stripeSecretKey = process.env.STRIPE_SECRET_KEY || '';

export const stripe = new Stripe(stripeSecretKey, {
  apiVersion: '2023-08-16', // Use latest stable or your required version
});
