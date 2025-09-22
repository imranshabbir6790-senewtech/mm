import { supabase } from "../../../../services/supabase";
import { createClient } from "@supabase/supabase-js";
import multer from "multer";
import multerConfig from "../../../../utils/multerConfig";
import fs from "fs";
import path from "path";
import { isValidCategory } from "../../../../utils/validateEnum";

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

// GET by ID
async function handleGet(req, res, supabase) {
  const { id } = req.query;

  if (!id) {
    return res.status(400).json({ error: "Recipe ID is required" });
  }

  const { data, error } = await supabase
    .from("recipes")
    .select(
      `
      *,
      category:categories(name),
      ingredients:ingredients!ingredient_ids(*)
    `
    )
    .eq("id", id)
    .single();

  if (error) {
    return res.status(404).json({ error: "Recipe not found" });
  }

  return res.status(200).json({ ok: true, recipe: data });
}

// PUT
async function handlePut(req, res, supabase, user) {
  const { id } = req.query;

  if (!id) {
    return res.status(400).json({ error: "Recipe ID is required" });
  }

  return upload.single("image")(req, res, async (err) => {
    try {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      // Parse body (JSON or form-data)
      let body = {};
      if (req.headers["content-type"]?.includes("application/json")) {
        const buffers = [];
        for await (const chunk of req) buffers.push(chunk);
        body = JSON.parse(Buffer.concat(buffers).toString() || "{}");
      } else {
        body = req.body || {};
      }

      const {
        name,
        description,
        price,
        ingredient_ids,
        allergens,
        substitutions,
        wineBeerPairing,
        categoryId,
        dietary_tags,
      } = body;

      // ✅ Normalize arrays/strings
      const normalizeField = (field) =>
        Array.isArray(field)
          ? field.map((v) => v.trim())
          : typeof field === "string"
          ? field
              .split(",")
              .map((v) => v.trim())
              .filter(Boolean)
          : [];

      // Verify recipe exists
      const { data: existingRecipe, error: recipeError } = await supabase
        .from("recipes")
        .select("restaurant_id, image_url")
        .eq("id", id)
        .single();

      if (recipeError || !existingRecipe) {
        return res.status(404).json({ error: "Recipe not found" });
      }

      // Verify ownership
      const { data: restaurant, error: restaurantError } = await supabase
        .from("restaurants")
        .select("owner_id")
        .eq("id", existingRecipe.restaurant_id)
        .single();

      if (restaurantError || !restaurant) {
        return res.status(404).json({ error: "Restaurant not found" });
      }

      if (restaurant.owner_id !== user.id) {
        return res
          .status(403)
          .json({ error: "You do not own this restaurant" });
      }

      // Handle image update
      let imageUrl = existingRecipe.image_url;
      if (req.file) {
        if (existingRecipe.image_url) {
          const oldImagePath = path.join(
            process.cwd(),
            "public",
            existingRecipe.image_url
          );
          if (fs.existsSync(oldImagePath)) {
            fs.unlinkSync(oldImagePath);
          }
        }
        imageUrl = `/uploads/${req.file.filename}`;
      }

      // Updates object
      const updates = {
        ...(name && { name }),
        ...(description && { description }),
        ...(price && { price: parseFloat(price).toFixed(2) }),
        ...(ingredient_ids && {
          ingredient_ids: normalizeField(ingredient_ids),
        }),
        ...(allergens && { allergens: normalizeField(allergens) }),
        ...(substitutions && { substitutions }),
        ...(wineBeerPairing && { wine_beer_pairing: wineBeerPairing }),
        ...(categoryId && { category_id: categoryId }),
        ...(dietary_tags && { dietary_tags: normalizeField(dietary_tags) }),
        image_url: imageUrl,
      };

      const { data, error: updateError } = await supabase
        .from("recipes")
        .update(updates)
        .eq("id", id)
        .select("*, category:categories(name)")
        .single();

      if (updateError) {
        if (
          updateError.message.includes(
            'duplicate key value violates unique constraint "recipes_restaurant_name_key"'
          )
        ) {
          return res.status(400).json({
            error: "This Dish name already exists for this restaurant",
          });
        }

        return res.status(400).json({ error: updateError.message });
      }

      return res.status(200).json({
        ok: true,
        message: "Recipe updated successfully",
        recipe: data,
      });
    } catch (error) {
      console.error("PUT /menuItems error:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });
}

// DELETE
async function handleDelete(req, res, supabase, user) {
  const { id } = req.query;

  if (!id) {
    return res.status(400).json({ error: "Recipe ID is required" });
  }

  // Get recipe to verify ownership
  const { data: recipe, error: recipeError } = await supabase
    .from("recipes")
    .select("restaurant_id, image_url")
    .eq("id", id)
    .single();

  if (recipeError || !recipe) {
    return res.status(404).json({ error: "Recipe not found" });
  }

  // Verify user owns the restaurant
  const { data: restaurant, error: restaurantError } = await supabase
    .from("restaurants")
    .select("owner_id")
    .eq("id", recipe.restaurant_id)
    .single();

  if (restaurantError || !restaurant) {
    return res.status(404).json({ error: "Restaurant not found" });
  }

  if (restaurant.owner_id !== user.id) {
    return res.status(403).json({ error: "You do not own this restaurant" });
  }

  // Delete associated image if exists
  if (recipe.image_url) {
    const imagePath = path.join(process.cwd(), "public", recipe.image_url);

    if (fs.existsSync(imagePath)) {
      fs.unlink(imagePath, (err) => {
        if (err) console.error("Error deleting image:", err);
      });
    }
  }

  // Delete recipe
  const { error: deleteError } = await supabase
    .from("recipes")
    .delete()
    .eq("id", id);

  if (deleteError) {
    return res.status(400).json({ error: deleteError.message });
  }

  return res.status(200).json({
    ok: true,
    message: "Recipe deleted successfully",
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
