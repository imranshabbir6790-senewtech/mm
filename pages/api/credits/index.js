import { createClient } from "@supabase/supabase-js";
import { getTier } from "../../../config/tiers";

export default async function handler(req, res) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    const token = req.headers.authorization?.replace("Bearer ", "");

    if (!token) {
      return res.status(401).json({ error: "Unauthorized: No token provided" });
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: { Authorization: `Bearer ${token}` },
      },
    });

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return res.status(401).json({ error: "Unauthorized: Invalid token" });
    }

    const { data: userInfo, error: infoError } = await supabase
      .from("user_information")
      .select("*")
      .eq("user_id", user.id)
      .single();

    if (infoError || !userInfo) {
      return res.status(404).json({ error: "User information not found" });
    }

    const tierNumber = parseInt(userInfo.tier.replace("Tier ", "")) || 0;
    const tier = getTier(tierNumber);

    if (!tier) {
      return res.status(400).json({ error: "Invalid tier" });
    }

    const totalCredits =
      (userInfo.credits_remaining || 0) + (tier.monthlyCredits || 0);

    return res.status(200).json({
      user: {
        id: user.id,
        email: user.email,
        fullName: userInfo.full_name,
        role: userInfo.role,
        tier: tier.name,
      },
      credits: {
        remaining: userInfo.credits_remaining,
        monthly: tier.monthlyCredits,
        total: totalCredits,
      },
      tierDetails: {
        pricePerMonth: tier.pricePerMonth,
        extraCreditsBundle: tier.extraCreditsBundle,
        extraBundlePrice: tier.extraBundlePrice,
      },
    });
  } catch (error) {
    console.error("Error fetching credits:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
}
