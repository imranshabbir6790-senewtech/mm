// pages/api/stripe/verifySubscription.js
import { createClient } from "@supabase/supabase-js";
import Stripe from "stripe";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2023-08-16",
});

export default async function handler(req, res) {
  try {
    const { session_id } = req.query;
    if (!session_id) {
      return res
        .status(400)
        .json({ success: false, error: "Missing session_id" });
    }

    // 1. Get Stripe session
    const session = await stripe.checkout.sessions.retrieve(session_id);
    if (!session || session.payment_status !== "paid") {
      return res
        .status(400)
        .json({ success: false, error: "Payment not completed" });
    }

    // 2. Extract metadata
    const userId = session.metadata.user_id;
    const tier = session.metadata.tier;

    // 3. Fetch existing credits
    const { data: userInfo, error: fetchError } = await supabaseAdmin
      .from("user_information")
      .select("credits_remaining")
      .eq("user_id", userId)
      .single();

    if (fetchError || !userInfo) {
      return res
        .status(404)
        .json({ success: false, error: "User not found" });
    }

    const currentCredits = userInfo.credits_remaining || 0;
    const newCredits = currentCredits + getTierCredits(tier);

    // 4. Update tier & credits
    const { data, error } = await supabaseAdmin
      .from("user_information")
      .update({
        tier,
        credits_remaining: newCredits,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", userId)
      .select()
      .single();

    if (error) throw error;

    return res.status(200).json({ success: true, data });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}

function getTierCredits(tier) {
  switch (tier) {
    case "Tier 0":
      return 200;
    case "Tier 1":
      return 500;
    case "Tier 2":
      return 2500;
    default:
      return 0;
  }
}
