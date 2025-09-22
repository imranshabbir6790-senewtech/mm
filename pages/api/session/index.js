// pages/api/user/info.js
import { createClient } from "@supabase/supabase-js";
import { supabase } from "../../../services/supabase.js";

// ✅ Create a temporary client for a given token
function getSupabaseClient(token) {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { global: { headers: { Authorization: `Bearer ${token}` } } }
  );
}

export default async function handler(req, res) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.split(" ")[1];

  if (!token) {
    return res.status(401).json({ error: "Unauthorized - Missing token" });
  }

  try {
    // ✅ Verify user with Supabase using provided token
    const supabaseClient = getSupabaseClient(token);
    const {
      data: { user },
      error: userError,
    } = await supabaseClient.auth.getUser();

    if (userError || !user) {
      return res.status(401).json({ error: "Invalid or expired token" });
    }

    // ✅ Extract fields from user_metadata
    const {
      active_restaurant_id,
      email_verified,
      organization_name,
      display_name,
      companyName,
    } = user.user_metadata || {};

    // ✅ Fetch additional user profile info from your own table
    const { data: profile, error: profileError } = await supabase
      .from("user_information")
      .select(
        "credits_remaining, tier, stripe_customer_id, subscription_status, role, locations"
      )
      .eq("user_id", user.id)
      .maybeSingle();

    if (profileError) {
      return res.status(500).json({ error: profileError.message });
    }

    return res.status(200).json({
      ok: true,
      userSession: {
        id: user.id,
        email: user.email,
        phone: user.phone || null,
        display_name: display_name || null, 
        companyName: companyName || organization_name || null,
        providers: user.app_metadata?.providers || [],
        provider_type: user.app_metadata?.provider || null,
        created_at: user.created_at,
        last_sign_in_at: user.last_sign_in_at,
        email_verified: email_verified || false,
      },
    });
  } catch (err) {
    console.error("User info error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
}
