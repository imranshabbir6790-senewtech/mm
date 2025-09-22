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

// GET all ingredients for a restaurant
async function handleGet(req, res, supabase) {
  const { restaurantId } = req.query;

  if (!restaurantId) {
    return res.status(400).json({ error: "Restaurant ID is required" });
  }

  const { data, error } = await supabase
    .from("ingredients")
    .select("*, categories(name, type)")
    .eq("restaurant_id", restaurantId);

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.status(200).json({ ok: true, ingredients: data });
}

// POST - Create new ingredient
async function handlePost(req, res, supabase, user) {
  try {
    const { name, ingredients, allergens, restaurant_id, notes, category_id } =
      req.body;

    if (!restaurant_id) {
      return res.status(400).json({ error: "Restaurant ID is required" });
    }

    // Verify user owns the restaurant
    const { data: restaurant, error: restaurantError } = await supabase
      .from("restaurants")
      .select("owner_id")
      .eq("id", restaurant_id)
      .single();

    if (restaurantError || !restaurant) {
      return res.status(404).json({ error: "Restaurant not found" });
    }

    if (restaurant.owner_id !== user.id) {
      return res.status(403).json({ error: "You do not own this restaurant" });
    }

    // ✅ Uniqueness check (case-insensitive within restaurant)
    const { data: existingIngredient, error: checkError } = await supabase
      .from("ingredients")
      .select("id")
      .eq("restaurant_id", restaurant_id)
      .ilike("name", name.trim()); // case-insensitive match

    if (checkError) {
      return res.status(500).json({ error: "Error checking uniqueness" });
    }

    if (existingIngredient && existingIngredient.length > 0) {
      return res
        .status(400)
        .json({ error: "Ingredient name already exists for this restaurant" });
    }

    const { data, error: insertError } = await supabase
      .from("ingredients")
      .insert({
        name,
        ingredients: Array.isArray(ingredients)
          ? ingredients
          : ingredients
              ?.split(",")
              .map((i) => i.trim())
              .filter(Boolean) || [],
        allergens: Array.isArray(allergens)
          ? allergens
          : allergens
              ?.split(",")
              .map((a) => a.trim())
              .filter(Boolean) || [],
        restaurant_id,
        notes: notes || "",
        category_id: category_id || null,
        user_id: user.id,
      })
      .select()
      .single();

    if (insertError) {
      return res.status(400).json({ error: insertError.message });
    }

    return res.status(201).json({
      ok: true,
      message: "Ingredient created successfully",
      ingredient: data,
    });
  } catch (error) {
    console.error("POST /ingredients error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
}

export default async function handler(req, res) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.split(" ")[1];

  // POST requires auth
  if (req.method !== "GET" && !token) {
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

      if (error) {
        return res.status(401).json({ error: "Authentication failed" });
      }

      if (!authUser) {
        return res.status(401).json({ error: "User not found" });
      }

      user = authUser;
    } catch (err) {
      return res.status(500).json({ error: "Internal server error" });
    }
  } else {
    // For public GET requests
    supabaseClient = supabase;
  }

  switch (req.method) {
    case "GET":
      return handleGet(req, res, supabaseClient);
    case "POST":
      return handlePost(req, res, supabaseClient, user);
    default:
      res.setHeader("Allow", ["GET", "POST"]);
      return res
        .status(405)
        .json({ error: `Method ${req.method} not allowed` });
  }
}
