import { createClient } from "@supabase/supabase-js";

// Anonymous client (for public GET)
const supabaseAnon = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

function getSupabaseClient(token) {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      global: { headers: { Authorization: `Bearer ${token}` } },
    }
  );
}

// GET by ID (token optional)
async function handleGet(req, res, supabase, user) {
  const { id } = req.query;

  if (!id) {
    return res.status(400).json({ error: "Restaurant ID is required" });
  }

  let query = supabase.from("restaurants").select("*").eq("id", id);

  // If authenticated, enforce ownership (like before)
  if (user) {
    query = query.eq("owner_id", user.id);
  }

  const { data, error } = await query.single();

  if (error || !data) {
    return res.status(404).json({ error: "Restaurant not found" });
  }

  return res.status(200).json({ ok: true, restaurant: data });
}

// PUT (requires auth + ownership)
async function handlePut(req, res, supabase, user) {
  const { id } = req.query;

  if (!id) {
    return res.status(400).json({ error: "Restaurant ID is required" });
  }

  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const { name, street, city, country, email } = req.body;

  const { data: existingRestaurant, error: restaurantError } = await supabase
    .from("restaurants")
    .select("owner_id")
    .eq("id", id)
    .single();

  if (restaurantError || !existingRestaurant) {
    return res.status(404).json({ error: "Restaurant not found" });
  }

  if (existingRestaurant.owner_id !== user.id) {
    return res.status(403).json({ error: "You do not own this restaurant" });
  }

  const updates = {
    ...(name && { name }),
    ...(street && { street }),
    ...(city && { city }),
    ...(country && { country }),
    ...(email !== undefined && { email }),
  };

  const { data, error: updateError } = await supabase
    .from("restaurants")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (updateError) {
    return res.status(400).json({ error: updateError.message });
  }

  return res.status(200).json({
    ok: true,
    message: "Restaurant updated successfully",
    restaurant: data,
  });
}

// DELETE (requires auth + ownership)
async function handleDelete(req, res, supabase, user) {
  const { id } = req.query;

  if (!id) {
    return res.status(400).json({ error: "Restaurant ID is required" });
  }

  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const { data: restaurant, error: restaurantError } = await supabase
    .from("restaurants")
    .select("owner_id")
    .eq("id", id)
    .single();

  if (restaurantError || !restaurant) {
    return res.status(404).json({ error: "Restaurant not found" });
  }

  if (restaurant.owner_id !== user.id) {
    return res.status(403).json({ error: "You do not own this restaurant" });
  }

  const { error: deleteError } = await supabase
    .from("restaurants")
    .delete()
    .eq("id", id);

  if (deleteError) {
    return res.status(400).json({ error: deleteError.message });
  }

  return res.status(200).json({
    ok: true,
    message: "Restaurant deleted successfully",
  });
}

export default async function handler(req, res) {
  const { id } = req.query;
  const authHeader = req.headers.authorization;
  const token = authHeader?.split(" ")[1];

  let supabaseClient = supabaseAnon; // Default: public client
  let user = null;

  if (token) {
    try {
      supabaseClient = getSupabaseClient(token);
      const {
        data: { user: authUser },
        error,
      } = await supabaseClient.auth.getUser();

      if (!error && authUser) {
        user = authUser;
      }
    } catch (err) {
      // Fail silently for GET (optional auth)
      if (req.method !== "GET") {
        return res.status(500).json({ error: "Internal server error" });
      }
    }
  }

  switch (req.method) {
    case "GET":
      return handleGet(req, res, supabaseClient, user);
    case "PUT":
      return handlePut(req, res, supabaseClient, user);
    case "DELETE":
      return handleDelete(req, res, supabaseClient, user);
    default:
      res.setHeader("Allow", ["GET", "PUT", "DELETE"]);
      return res
        .status(405)
        .json({ error: `Method ${req.method} not allowed` });
  }
}
