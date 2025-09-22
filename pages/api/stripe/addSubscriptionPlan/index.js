import { createClient } from "@supabase/supabase-js";
import Stripe from "stripe";
const origin = process.env.BASE_URL || "http://localhost:3027";
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2023-08-16",
});
const requireUser = async (req) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) throw new Error("Missing Authorization header");
  const token = authHeader.replace("Bearer ", "");
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);
  if (error || !user) throw new Error("Unauthorized");
  return user;
};
const TIERS = {
  0: { name: "Essential", pricePerMonth: 19, monthlyCredits: 200 },
  1: { name: "Pro", pricePerMonth: 39, monthlyCredits: 500 },
  2: { name: "Enterprise", pricePerMonth: 149, monthlyCredits: 2500 },
};
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
  try {
    const user = await requireUser(req);
    const { tier } = req.body;
    if (!(tier in TIERS)) {
      return res.status(400).json({ success: false, error: "Invalid tier" });
    }
    const { data: userInfo, error: fetchError } = await supabaseAdmin
      .from("user_information")
      .select("stripe_customer_id, tier")
      .eq("user_id", user.id)
      .single();
    if (fetchError || !userInfo) {
      return res.status(404).json({ success: false, error: "User not found" });
    }
    let customerId = userInfo.stripe_customer_id;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        metadata: { user_id: user.id },
      });
      customerId = customer.id;
      await supabaseAdmin
        .from("user_information")
        .update({ stripe_customer_id: customerId })
        .eq("user_id", user.id);
    }
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: TIERS[tier].name,
            },
            unit_amount: TIERS[tier].pricePerMonth * 100,
            recurring: { interval: "month" },
          },
          quantity: 1,
        },
      ],
      mode: "subscription",
      customer: customerId,
      success_url: `${origin}/dashboard?session_id={CHECKOUT_SESSION_ID}&type=subscription`,
      cancel_url: `${origin}/manage-plans`,
      metadata: { user_id: user.id, tier: `Tier ${tier}` },
    });
    return res.status(200).json({ success: true, url: session.url });
  } catch (err) {
    res.status(403).json({ success: false, error: err.message });
  }
}





