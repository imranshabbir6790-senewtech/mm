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

  const { companyName } = req.body;
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authorization token is required" });
  }

  const token = authHeader.split(" ")[1];

  if (!companyName) {
    return res.status(400).json({ error: "Company name is required" });
  }

  try {
    // 1. Verify token and get user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return res.status(401).json({ error: "Invalid or expired token" });
    }

    // 2. Update using Admin API
    const { data: updatedUser, error: updateError } =
      await supabaseAdmin.auth.admin.updateUserById(user.id, {
        user_metadata: {
          ...user.user_metadata,
          organization_name: companyName,
        },
      });

    if (updateError) throw updateError;

    return res.status(200).json({
      message: "Company name updated successfully",
      userId: updatedUser.user.id,
      companyName: updatedUser.user.user_metadata.organization_name,
    });
  } catch (error) {
    return res.status(400).json({
      error: error.message || "Something went wrong",
    });
  }
}
