import { createClient } from "@supabase/supabase-js";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ error: "No authorization token provided" });
    }

    const token = authHeader.replace("Bearer ", "");

    // ✅ Verify user from access token
    const {
      data: { user },
      error: userError,
    } = await supabaseAdmin.auth.getUser(token);

    if (userError || !user) {
      console.error("Auth error:", userError);
      return res.status(401).json({ error: "Invalid or expired token" });
    }

    const activeRestaurantId = user.user_metadata?.active_restaurant_id || null;

    // ✅ Fetch restaurants belonging to this user
    const { data: restaurants, error } = await supabaseAdmin
      .from("restaurants")
      .select("*")
      .eq("owner_id", user.id);

    if (error) {
      console.error("DB error:", error);
      return res.status(500).json({ error: "Failed to fetch restaurants" });
    }

    // ✅ Add isActive flag
    const restaurantsWithFlag = restaurants.map((r) => ({
      ...r,
      isActive: r.id === activeRestaurantId,
    }));

    return res.status(200).json({ restaurants: restaurantsWithFlag });
  } catch (error) {
    console.error("Unexpected error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
}
