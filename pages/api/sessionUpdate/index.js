import { createClient } from "@supabase/supabase-js";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ error: "No authorization token provided" });
    }

    const token = authHeader.replace("Bearer ", "");

    // Verify user from access token
    const {
      data: { user },
      error: userError,
    } = await supabaseAdmin.auth.getUser(token);

    if (userError || !user) {
      console.error("Auth error:", userError);
      return res.status(401).json({ error: "Invalid or expired token" });
    }

    const { active_restaurant_id } = req.body;
    if (!active_restaurant_id || typeof active_restaurant_id !== "string") {
      return res
        .status(400)
        .json({ error: "Invalid or missing active_restaurant_id" });
    }

    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    // if (!uuidRegex.test(active_restaurant_id)) {
    //   return res
    //     .status(400)
    //     .json({ error: "Invalid active_restaurant_id format" });
    // }

    // ✅ Update user metadata (this updates session.user.user_metadata)
    const { data, error } = await supabaseAdmin.auth.admin.updateUserById(
      user.id,
      {
        user_metadata: {
          ...user.user_metadata,
          active_restaurant_id,
        },
      }
    );

    if (error) {
      console.error("Error updating user metadata:", error);
      return res
        .status(500)
        .json({ error: "Failed to update active restaurant" });
    }

    return res.status(200).json({
      message: "Active restaurant updated successfully",
      active_restaurant_id: data.user.user_metadata.active_restaurant_id,
    });
  } catch (error) {
    console.error("Unexpected error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
}
