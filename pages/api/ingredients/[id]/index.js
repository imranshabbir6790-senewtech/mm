import { supabase } from "../../../../services/supabase";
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

// GET by ID
async function handleGet(req, res, supabase) {
  const { id } = req.query;

  if (!id) {
    return res.status(400).json({ error: "Ingredient ID is required" });
  }

  const { data, error } = await supabase
    .from("ingredients")
    .select("*, categories(name, type)")
    .eq("id", id)
    .single();

  if (error) {
    return res.status(404).json({ error: "Ingredient not found" });
  }

  return res.status(200).json({ ok: true, ingredient: data });
}

// PUT - Update ingredient
async function handlePut(req, res, supabase, user) {
  const { id } = req.query;

  if (!id) {
    return res.status(400).json({ error: "Ingredient ID is required" });
  }

  try {
    const { name, ingredients, allergens, notes, category_id } = req.body;

    // 🔍 Get existing ingredient to verify ownership
    const { data: existingIngredient, error: ingredientError } = await supabase
      .from("ingredients")
      .select("id, restaurant_id")
      .eq("id", id.toString())
      .single();

    if (ingredientError || !existingIngredient) {
      console.error("Ingredient fetch error:", ingredientError, "ID:", id);
      return res.status(404).json({ error: "Ingredient not found" });
    }

    // 🔍 Verify user owns the restaurant
    const { data: restaurant, error: restaurantError } = await supabase
      .from("restaurants")
      .select("owner_id")
      .eq("id", existingIngredient.restaurant_id)
      .single();

    if (restaurantError || !restaurant) {
      return res.status(404).json({ error: "Restaurant not found" });
    }

    if (restaurant.owner_id !== user.id) {
      return res.status(403).json({ error: "You do not own this restaurant" });
    }

    // ✅ Uniqueness check only if name is being updated
    if (name) {
      const { data: duplicate, error: checkError } = await supabase
        .from("ingredients")
        .select("id")
        .eq("restaurant_id", existingIngredient.restaurant_id)
        .ilike("name", name.trim());

      if (checkError) {
        return res.status(500).json({ error: "Error checking uniqueness" });
      }

      if (
        duplicate &&
        duplicate.length > 0 &&
        String(duplicate[0].id) !== String(existingIngredient.id)
      ) {
        return res.status(400).json({
          error: "Ingredient name already exists for this restaurant",
        });
      }
    }

    // ✅ Build update object
    const updates = {
      ...(name && { name: name.trim() }),
      ...(ingredients && {
        ingredients: Array.isArray(ingredients)
          ? ingredients
          : ingredients
              .split(",")
              .map((i) => i.trim())
              .filter(Boolean),
      }),
      ...(allergens && {
        allergens: Array.isArray(allergens)
          ? allergens
          : allergens
              .split(",")
              .map((a) => a.trim())
              .filter(Boolean),
      }),
      ...(notes !== undefined && { notes }),
      ...(category_id !== undefined && { category_id }),
    };

    // 🔄 Update ingredient
    const { data, error: updateError } = await supabase
      .from("ingredients")
      .update(updates)
      .eq("id", id.toString())
      .select("*, categories(name, type)") // also return category like GET API
      .single();

    if (updateError) {
      return res.status(400).json({ error: updateError.message });
    }

    return res.status(200).json({
      ok: true,
      message: "Ingredient updated successfully",
      ingredient: data,
    });
  } catch (error) {
    console.error("PUT /ingredients error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
}

// DELETE
async function handleDelete(req, res, supabase, user) {
  const { id } = req.query;

  if (!id) {
    return res.status(400).json({ error: "Ingredient ID is required" });
  }

  // Get ingredient to verify ownership
  const { data: ingredient, error: ingredientError } = await supabase
    .from("ingredients")
    .select("restaurant_id")
    .eq("id", id)
    .single();

  if (ingredientError || !ingredient) {
    return res.status(404).json({ error: "Ingredient not found" });
  }

  // Verify user owns the restaurant
  const { data: restaurant, error: restaurantError } = await supabase
    .from("restaurants")
    .select("owner_id")
    .eq("id", ingredient.restaurant_id)
    .single();

  if (restaurantError || !restaurant) {
    return res.status(404).json({ error: "Restaurant not found" });
  }

  if (restaurant.owner_id !== user.id) {
    return res.status(403).json({ error: "You do not own this restaurant" });
  }

  // Delete ingredient
  const { error: deleteError } = await supabase
    .from("ingredients")
    .delete()
    .eq("id", id);

  if (deleteError) {
    return res.status(400).json({ error: deleteError.message });
  }

  return res.status(200).json({
    ok: true,
    message: "Ingredient deleted successfully",
  });
}

export default async function handler(req, res) {
  const { id } = req.query;
  const authHeader = req.headers.authorization;
  const token = authHeader?.split(" ")[1];

  // GET doesn't require auth, but PUT/DELETE do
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
    supabaseClient = supabase;
  }

  switch (req.method) {
    case "GET":
      return handleGet(req, res, supabaseClient);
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
