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

// Match UI packages
const CREDIT_PACKS = {
  100: { name: "100 Credits", price: 9.99, credits: 100 },
  500: { name: "500 Credits + 50 Bonus", price: 39.99, credits: 550 },
  1000: { name: "1,000 Credits + 150 Bonus", price: 69.99, credits: 1150 },
  2500: { name: "2,500 Credits + 500 Bonus", price: 149.99, credits: 3000 },
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  try {
    const user = await requireUser(req);
    const { pack } = req.body;

    if (!pack || !CREDIT_PACKS[pack]) {
      return res
        .status(400)
        .json({ success: false, error: "Invalid credit pack" });
    }

    const { data: userInfo, error: fetchError } = await supabaseAdmin
      .from("user_information")
      .select("stripe_customer_id")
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
            product_data: { name: CREDIT_PACKS[pack].name },
            unit_amount: Math.round(CREDIT_PACKS[pack].price * 100),
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      customer: customerId,
      success_url: `${origin}/dashboard?session_id={CHECKOUT_SESSION_ID}&type=credits`,
      cancel_url: `${origin}/manage-plans`,
      metadata: {
        user_id: user.id,
        credits: CREDIT_PACKS[pack].credits,
      },
    });

    return res.status(200).json({ success: true, url: session.url });
  } catch (err) {
    return res.status(403).json({ success: false, error: err.message });
  }
}
