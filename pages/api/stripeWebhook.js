import Stripe from "stripe";
import { buffer } from "micro";
import { createClient } from "@supabase/supabase-js";
import { TIERS } from "../../config/tiers";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export const config = {
  api: {
    bodyParser: false, // Stripe requires the raw body to verify signature
  },
};

// Minimal Supabase service role client – use env var
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end("Method Not Allowed");

  const sig = req.headers["stripe-signature"];
  const rawBody = await buffer(req);

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    console.error("⚠️  Webhook signature verification failed.", err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      const userId = session.metadata?.user_id;
      const tierNumber = parseInt(session.metadata?.tier, 10);
      const isSignup = session.metadata?.isSignup === "true";
      const email = session.metadata?.email;

      // Handle signup flow payments - we don't have a user yet
      if (isSignup && email && !Number.isNaN(tierNumber)) {
        console.log(`Storing payment info for signup user with email ${email}`);
        // Store the payment information in a temporary table or somewhere it can be retrieved
        // during the actual signup process
        await supabase.from("pending_signups").upsert({
          email: email,
          tier: `Tier ${tierNumber}`,
          credits: TIERS[tierNumber] ? TIERS[tierNumber].monthlyCredits : 0,
          stripe_customer_id: session.customer,
          created_at: new Date().toISOString(),
        });
        break;
      }

      // Handle regular user payment
      if (!userId || Number.isNaN(tierNumber)) break;

      // Update user_information.tier and optionally monthly credits
      const tierLabel = `Tier ${tierNumber}`;
      const tierInfo = TIERS[tierNumber];
      const { data, error } = await supabase
        .from("user_information")
        .update({
          tier: tierLabel,
          credits_remaining: tierInfo ? tierInfo.monthlyCredits : undefined,
          stripe_customer_id: session.customer,
        })
        .eq("user_id", userId)
        .select();
      if (error || !data || data.length === 0) {
        console.log("User row not found, inserting new row");
        await supabase.from("user_information").upsert({
          user_id: userId,
          tier: tierLabel,
          credits_remaining: tierInfo ? tierInfo.monthlyCredits : null,
          stripe_customer_id: session.customer,
        });
      }
      break;
    }
    case "invoice.payment_succeeded": {
      const invoice = event.data.object;
      const customerId = invoice.customer;
      if (!customerId) break;

      // Find user by stripe_customer_id
      const { data: row, error: findErr } = await supabase
        .from("user_information")
        .select("user_id, tier")
        .eq("stripe_customer_id", customerId)
        .maybeSingle();

      if (findErr || !row) break;

      // Parse tier number
      const tierNumber = parseInt(row.tier?.replace(/[^0-9]/g, ""), 10) || 0;
      const tierInfo = TIERS[tierNumber];

      if (tierInfo) {
        // Reset credits to monthly limit (not cumulative)
        await supabase
          .from("user_information")
          .update({
            credits_remaining: tierInfo.monthlyCredits,
            updated_at: new Date().toISOString(),
          })
          .eq("user_id", row.user_id);
      }
      break;
    }

    case "customer.subscription.deleted": {
      const subscription = event.data.object;
      const customerId = subscription.customer;
      if (!customerId) break;

      const { data: row } = await supabase
        .from("user_information")
        .select("user_id")
        .eq("stripe_customer_id", customerId)
        .maybeSingle();

      if (row) {
        await supabase
          .from("user_information")
          .update({
            tier: "0", // downgrade to free tier
            credits_remaining: 0,
            subscription_status: "canceled",
            updated_at: new Date().toISOString(),
          })
          .eq("user_id", row.user_id);
      }
      break;
    }
    default:
      // Unhandled event
      break;
  }

  res.json({ received: true });
}
