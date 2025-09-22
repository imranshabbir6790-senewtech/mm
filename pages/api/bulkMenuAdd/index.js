// /pages/api/recipes/bulkAdd.js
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
    const { restaurantId, menuItems } = req.body;

    if (!restaurantId || !menuItems || !Array.isArray(menuItems)) {
      return res.status(400).json({
        error: "restaurantId and menuItems array are required",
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

    // Validate categories exist for all menuItems
    const categoryIds = [...new Set(menuItems.map((item) => item.categoryId))];
    const { data: categories, error: categoriesError } = await supabase
      .from("categories")
      .select("id")
      .in("id", categoryIds);

    if (categoriesError) {
      return res.status(400).json({ error: "Category validation failed" });
    }

    const validCategoryIds = categories.map((c) => c.id);
    const invalidCategory = categoryIds.find(
      (cid) => !validCategoryIds.includes(cid)
    );

    if (invalidCategory) {
      return res.status(400).json({
        error: `Invalid categoryId: ${invalidCategory}`,
      });
    }

    // -------------------------------
    // ✅ Duplicate Name Validation
    // -------------------------------

    // 1. Check for duplicates within the request body
    const names = menuItems.map((item) => item.name.trim().toLowerCase());
    const duplicatesInRequest = names.filter(
      (name, idx) => names.indexOf(name) !== idx
    );

    if (duplicatesInRequest.length > 0) {
      const uniqueDuplicates = [...new Set(duplicatesInRequest)];
      return res.status(400).json({
        error: `Duplicate menu item (${uniqueDuplicates.join(
          ", "
        )}) detected. Each item must have a unique name within your restaurant. Please rename duplicate items and try again.`,
      });
    }

    // 2. Check against existing recipes in DB for this restaurant
    const { data: existingRecipes, error: existingError } = await supabase
      .from("recipes")
      .select("name")
      .eq("restaurant_id", restaurantId);

    if (existingError) {
      return res
        .status(500)
        .json({ error: "Failed to validate existing recipes" });
    }

    const existingNames = new Set(
      existingRecipes.map((r) => r.name.trim().toLowerCase())
    );

    const duplicatesWithDB = names.filter((n) => existingNames.has(n));

    if (duplicatesWithDB.length > 0) {
      const uniqueDuplicates = [...new Set(duplicatesWithDB)];
      return res.status(400).json({
        error: `Duplicate menu item (${uniqueDuplicates.join(
          ", "
        )}) detected. Each item must have a unique name within your restaurant. Please rename duplicate items and try again.`,
      });
    }

    // Transform menuItems for insertion
    const insertData = menuItems.map((item) => ({
      restaurant_id: restaurantId,
      name: item.name,
      description: item.description || "",
      price: parseFloat(item.price).toFixed(2),
      ingredient_ids: item.ingredient_ids || [],
      sub_recipes: item.sub_recipes || [],
      allergens: item.allergens || [],
      substitutions: item.substitutions || "",
      wine_beer_pairing: item.wine_beer_pairing || "",
      category_id: item.categoryId,
      user_id: user.id,
      image_url: item.image_url || null,
      dietary_tags: item.dietary_tags || [],
    }));

    // Insert all in one query
    const { data, error: insertError } = await supabase
      .from("recipes")
      .insert(insertData).select(`
        *,
        category:categories(name),
        ingredients:recipe_ingredients(ingredient:ingredients(*))
      `);

    if (insertError) {
      return res.status(400).json({ error: insertError.message });
    }

    return res.status(201).json({
      ok: true,
      message: "Menu items created successfully",
      recipes: data,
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
