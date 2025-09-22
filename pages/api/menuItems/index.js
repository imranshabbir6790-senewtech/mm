import { supabase } from "../../../services/supabase";
import { createClient } from "@supabase/supabase-js";
import multer from "multer";
import multerConfig from "../../../utils/multerConfig";

const upload = multer(multerConfig);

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
  api: { bodyParser: false },
};

async function handleGet(req, res, supabase) {
  const { restaurantId, search, categoryId } = req.query;

  let query = supabase
    .from("recipes")
    .select(
      `
      *,
      category:categories(name),
      ingredients:ingredients!ingredient_ids(*)  -- join with ingredient details
    `
    )
    .order("created_at", { ascending: false });

  if (restaurantId && restaurantId !== "undefined") {
    query = query.eq("restaurant_id", restaurantId);
  }

  if (search && search.trim() !== "") {
    query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`);
  }

  if (categoryId) {
    query = query.eq("category_id", categoryId);
  }

  const { data, error } = await query;

  if (error) {
    return res.status(400).json({ error: error.message });
  }

  return res.status(200).json({ ok: true, recipes: data || [] });
}

async function handlePost(req, res, supabase, user) {
  // Use a promise wrapper to handle multer processing
  return new Promise((resolve, reject) => {
    upload.single("image")(req, res, async (err) => {
      try {
        if (err) {
          return res.status(500).json({ error: err.message });
        }

        // Check if body exists and fallback to empty object
        const body = req.body || {};

        const {
          restaurantId,
          name,
          description,
          price,
          ingredientIds,
          allergens,
          substitutions,
          wineBeerPairing,
          categoryId,
          dietaryTags,
        } = body;

        // Validate required fields
        if (!restaurantId || !name || !price || !categoryId) {
          return res.status(400).json({ error: "Missing required fields" });
        }

        // Validate category
        const { data: category, error: categoryError } = await supabase
          .from("categories")
          .select("id")
          .eq("id", categoryId)
          .single();

        if (categoryError || !category) {
          return res.status(400).json({ error: "Invalid category_id" });
        }

        // Verify user owns the restaurant
        const { data: restaurant, error: restaurantError } = await supabase
          .from("restaurants")
          .select("owner_id")
          .eq("id", restaurantId)
          .single();

        if (restaurantError || !restaurant) {
          return res.status(404).json({ error: "Restaurant not found" });
        }

        if (restaurant.owner_id !== user.id) {
          return res
            .status(403)
            .json({ error: "You do not own this restaurant" });
        }

        // Check if menu item with same name already exists in this restaurant
        const { data: existingItem, error: checkError } = await supabase
          .from("recipes")
          .select("id")
          .eq("restaurant_id", restaurantId)
          .eq("name", name)
          .maybeSingle();

        if (checkError) {
          return res
            .status(500)
            .json({ error: "Error checking for duplicates" });
        }

        if (existingItem) {
          return res.status(409).json({
            error:
              "A menu item with this name already exists in your restaurant",
          });
        }

        // Handle image upload
        const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;

        // Insert new menu item
        const { data, error: insertError } = await supabase
          .from("recipes")
          .insert([
            {
              restaurant_id: restaurantId,
              name,
              description,
              price: parseFloat(price).toFixed(2),
              ingredient_ids:
                ingredientIds?.split(",").map((id) => id.trim()) || [],
              allergens: allergens?.split(",").map((a) => a.trim()) || [],
              substitutions,
              wine_beer_pairing: wineBeerPairing,
              category_id: categoryId,
              image_url: imageUrl,
              user_id: user.id,
              dietary_tags: dietaryTags?.split(",").map((d) => d.trim()) || [],
            },
          ]).select(`
          *,
          category:categories(name),
          ingredients:recipe_ingredients(ingredient:ingredients(*))
        `);

        if (insertError) {
          return res.status(400).json({ error: insertError.message });
        }

        return res.status(201).json({
          ok: true,
          message: "Menu item created successfully",
          recipe: data[0],
        });
      } catch (error) {
        console.error("Unexpected error:", error);
        return res.status(500).json({ error: "Internal server error" });
      }
    });
  });
}

export default async function handler(req, res) {
  // Extract and validate token
  const authHeader = req.headers.authorization;
  const token = authHeader?.split(" ")[1];

  // GET doesn't require auth, but POST does
  if (req.method !== "GET" && !token) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  let supabaseClient;
  let user = null;

  // For authenticated routes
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

  // Route requests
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
