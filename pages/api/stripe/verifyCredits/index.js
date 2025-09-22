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

    const session = await stripe.checkout.sessions.retrieve(session_id);
    if (!session || session.payment_status !== "paid") {
      return res
        .status(400)
        .json({ success: false, error: "Payment not completed" });
    }

    const userId = session.metadata.user_id;
    const credits = parseInt(session.metadata.credits);

    if (!userId || !credits) {
      return res
        .status(400)
        .json({ success: false, error: "Invalid metadata" });
    }

    const { data: userInfo, error: fetchError } = await supabaseAdmin
      .from("user_information")
      .select("credits_remaining")
      .eq("user_id", userId)
      .single();

    if (fetchError || !userInfo) {
      return res.status(404).json({ success: false, error: "User not found" });
    }

    const newCredits = (userInfo.credits_remaining || 0) + credits;

    const { data, error } = await supabaseAdmin
      .from("user_information")
      .update({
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
