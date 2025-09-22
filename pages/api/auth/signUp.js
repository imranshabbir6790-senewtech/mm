import { supabase } from "../../../services/supabase";
import { createClient } from "@supabase/supabase-js";

export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { name, email, password, companyName } = req.body;

  try {
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    // 1. Check if email already exists
    const { data: existingAuthUser, error: fetchError } =
      await supabaseAdmin.auth.admin.listUsers();

    if (fetchError) throw fetchError;

    const emailExists = existingAuthUser?.users?.some(
      (u) => u.email?.toLowerCase() === email.toLowerCase()
    );

    if (emailExists) {
      return res.status(400).json({ error: "This email already exists" });
    }

    // 2. Register user
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          display_name: name || email.split("@")[0],
          organization_name: companyName || null,
        },
      },
    });

    if (authError) throw authError;
    const user = authData.user;
    if (!user) {
      return res.status(400).json({ error: "User not found after signup" });
    }

    // 3. Mark email confirmed manually
    const { error: updateError } =
      await supabaseAdmin.auth.admin.updateUserById(user.id, {
        email_confirm: true,
        email_confirmed_at: new Date().toISOString(),
      });
    if (updateError) throw updateError;

    // 4. Insert user_information (without credits)
    const { data: existingUserInfo, error: checkError } = await supabaseAdmin
      .from("user_information")
      .select("user_id")
      .eq("user_id", user.id)
      .single();

    if (checkError && checkError.code !== "PGRST116") throw checkError;

    if (!existingUserInfo) {
      const { error: insertError } = await supabaseAdmin
        .from("user_information")
        .insert({
          user_id: user.id,
          tier: "Tier 0",
          stripe_customer_id: null,
          subscription_status: null,
          role: "User",
          locations: [],
        });
      if (insertError) throw insertError;
    }

    // 5. Sign the user in to generate an access token
    const { data: signInData, error: signInError } =
      await supabase.auth.signInWithPassword({ email, password });

    if (signInError) throw signInError;

    // ✅ Success response
    return res.status(201).json({
      message: "User registered successfully",
      userId: user.id,
      email: user.email,
      displayName: user.user_metadata?.display_name || null,
      accessToken: signInData.session?.access_token,
      refreshToken: signInData.session?.refresh_token,
    });
  } catch (error) {
    return res.status(400).json({
      error: error.message || "Something went wrong",
    });
  }
}