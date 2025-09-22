import { supabase } from "../../../services/supabase";
import { createClient } from "@supabase/supabase-js";

function getSupabaseClient(token) {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      global: { headers: { Authorization: `Bearer ${token}` } },
    }
  );
}

export const config = {
  api: { bodyParser: true },
};

async function handleBulkInsert(req, res, supabase, user) {
  try {
    const { restaurantId, ingredients } = req.body;

    if (!restaurantId || !ingredients || !Array.isArray(ingredients)) {
      return res.status(400).json({
        error: "restaurantId and ingredients array are required",
      });
    }

    // Verify restaurant ownership
    const { data: restaurant, error: restaurantError } = await supabase
      .from("restaurants")
      .select("owner_id")
      .eq("id", restaurantId)
      .single();

    if (restaurantError || !restaurant) {
      return res.status(404).json({ error: "Restaurant not found" });
    }

    if (restaurant.owner_id !== user.id) {
      return res.status(403).json({
        error: "You do not own this restaurant",
      });
    }

    // Check for duplicates within the request body
    const names = ingredients.map((item) => item.name.trim().toLowerCase());
    const duplicatesInRequest = names.filter(
      (name, idx) => names.indexOf(name) !== idx
    );

    if (duplicatesInRequest.length > 0) {
      const uniqueDuplicates = [...new Set(duplicatesInRequest)];
      return res.status(400).json({
        error: `Duplicate ingredient (${uniqueDuplicates.join(
          ", "
        )}) detected. Each ingredient must have a unique name within your restaurant. Please rename duplicate items and try again.`,
      });
    }

    // Check against existing ingredients in DB for this restaurant
    const { data: existingIngredients, error: existingError } = await supabase
      .from("ingredients")
      .select("name")
      .eq("restaurant_id", restaurantId);

    if (existingError) {
      return res
        .status(500)
        .json({ error: "Failed to validate existing ingredients" });
    }

    const existingNames = new Set(
      existingIngredients.map((r) => r.name.trim().toLowerCase())
    );

    const duplicatesWithDB = names.filter((n) => existingNames.has(n));

    if (duplicatesWithDB.length > 0) {
      const uniqueDuplicates = [...new Set(duplicatesWithDB)];
      return res.status(400).json({
        error: `Duplicate ingredient (${uniqueDuplicates.join(
          ", "
        )}) detected. Each ingredient must have a unique name within your restaurant. Please rename duplicate items and try again.`,
      });
    }

    // Transform ingredients for insertion
    const insertData = ingredients.map((item) => ({
      restaurant_id: restaurantId,
      name: item.name,
      ingredients: item.ingredients || [],
      allergens: item.allergens || [],
      notes: item.notes || "",
      user_id: user.id,
      category_id: item.category_id
    }));

    // Insert all in one query
    const { data, error: insertError } = await supabase
      .from("ingredients")
      .insert(insertData)
      .select();

    if (insertError) {
      return res.status(400).json({ error: insertError.message });
    }

    return res.status(201).json({
      ok: true,
      message: "Ingredients created successfully",
      ingredients: data,
    });
  } catch (err) {
    console.error("Unexpected error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
}

export default async function handler(req, res) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.split(" ")[1];

  if (req.method === "POST" && !token) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  let supabaseClient;
  let user = null;

  if (token) {
    try {
      supabaseClient = getSupabaseClient(token);
      const {
        data: { user: authUser },
        error,
      } = await supabaseClient.auth.getUser();

      if (error || !authUser) {
        return res.status(401).json({ error: "Authentication failed" });
      }
      user = authUser;
    } catch (err) {
      return res.status(500).json({ error: "Internal server error" });
    }
  } else {
    supabaseClient = supabase;
  }

  switch (req.method) {
    case "POST":
      return handleBulkInsert(req, res, supabaseClient, user);
    default:
      res.setHeader("Allow", ["POST"]);
      return res
        .status(405)
        .json({ error: `Method ${req.method} not allowed` });
  }
}
