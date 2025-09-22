import { supabase } from "../../../services/supabase";
import { createClient } from "@supabase/supabase-js";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authorization token is required" });
  }

  const token = authHeader.split(" ")[1];

  try {
    // 1. Verify token and get user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return res.status(401).json({ error: "Invalid or expired token" });
    }

    // 2. Check if user already has credits
    const { data: existingUserInfo, error: checkError } = await supabaseAdmin
      .from("user_information")
      .select("user_id, credits_remaining")
      .eq("user_id", user.id)
      .single();

    if (checkError && checkError.code !== "PGRST116") throw checkError;

    // 3. Update or insert credits
    if (!existingUserInfo) {
      return res.status(400).json({ error: "User information not found" });
    }

    if (existingUserInfo.credits_remaining > 0) {
      return res.status(400).json({ error: "User already has credits" });
    }

    const { error: updateError } = await supabaseAdmin
      .from("user_information")
      .update({ credits_remaining: 300 })
      .eq("user_id", user.id);

    if (updateError) throw updateError;

    // 4. Fetch updated credits
    const { data: updatedUser, error: fetchCreditsError } = await supabaseAdmin
      .from("user_information")
      .select("credits_remaining")
      .eq("user_id", user.id)
      .single();

    if (fetchCreditsError) throw fetchCreditsError;

    return res.status(200).json({
      message: "Free credits added successfully",
      userId: user.id,
      credits: updatedUser.credits_remaining,
    });
  } catch (error) {
    return res.status(400).json({
      error: error.message || "Something went wrong",
    });
  }
}