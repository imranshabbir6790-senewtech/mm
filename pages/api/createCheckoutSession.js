import Stripe from 'stripe';
import { SUBSCRIPTION_PRICE_IDS } from '../../config/stripePrices';
import { createClient } from '@supabase/supabase-js';

const supabaseAdmin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { tier, isSignup, email } = req.body;
  const priceId = SUBSCRIPTION_PRICE_IDS[tier];
  if (!priceId) return res.status(400).json({ error: 'Invalid tier selected' });

  try {
    let userId;
    let metadata = { tier };
    let successUrl = `${req.headers.origin}/dashboard?upgrade=success`;
    let cancelUrl = `${req.headers.origin}/plans?canceled=true`;
    
    // Handle signup flow vs. logged-in user
    if (isSignup) {
      // For signup flow, we don't have a user yet
      if (!email) {
        return res.status(400).json({ error: 'Email is required for signup flow' });
      }
      
      // Set metadata for signup flow
      metadata = {
        ...metadata,
        isSignup: true,
        email: email
      };
      
      // Set different redirect URLs for signup
      successUrl = `${req.headers.origin}/signup/upload?payment=success`;
      cancelUrl = `${req.headers.origin}/signup/plans?canceled=true`;
    } else {
      // For logged-in users, validate their token
      const bearer = req.headers['authorization']?.replace('Bearer ', '');
      if (!bearer) return res.status(401).json({ error: 'No token' });
      const { data: { user }, error: authErr } = await supabaseAdmin.auth.getUser(bearer);
      if (authErr) {
        console.error('Auth error:', authErr);
        return res.status(401).json({ error: 'Auth failed' });
      }
      if (!user) return res.status(401).json({ error: 'Not authenticated' });
      
      // Set user_id in metadata
      userId = user.id;
      metadata.user_id = userId;
    }

    // Create a Stripe Checkout Session
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      metadata: metadata,
      success_url: successUrl,
      cancel_url: cancelUrl,
      ...(email && !userId ? { customer_email: email } : {}),
    });

    return res.status(200).json({ url: session.url });
  } catch (err) {
    console.error('Stripe error', err);
    return res.status(500).json({ error: 'Server error creating session' });
  }
}
