import { supabase } from "../../../services/supabase";
import { createClient } from "@supabase/supabase-js";
import multer from "multer";
import multerConfig from "../../../utils/multerConfig";

function getSupabaseClient(token) {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      global: { headers: { Authorization: `Bearer ${token}` } },
    }
  );
}

// ================= GET RECIPES =================
async function handleGet(req, res, supabaseClient) {
  try {
    const { search, categoryId, restaurantId } = req.query;

    let query = supabaseClient
      .from("recipes")
      .select(
        `
        *,
        category:categories(name)
      `
      )
    //   .not("ingredients", "is", null)
    //   .neq("ingredients", "{}") // ✅ only non-empty ingredients
      .order("created_at", { ascending: false });

    // Filter by restaurant
    if (restaurantId) {
      query = query.eq("restaurant_id", restaurantId);
    }

    // Filter by category
    if (categoryId) {
      query = query.eq("category_id", categoryId);
    }

    // Search by name or description (case-insensitive)
    if (search) {
      query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`);
    }

    const { data, error } = await query;

    if (error) {
      return res.status(400).json({ error: error.message });
    }

    return res.status(200).json({ ok: true, recipes: data || [] });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

// ================= ADD / UPDATE RECIPE =================
async function handlePost(req, res, supabaseClient, user) {
  try {
    const {
      recipeId,
      restaurantId,
      name,
      description,
      price,
      ingredients,
      categoryId,
      image_url,
    } = req.body;

    let result;
    if (recipeId) {
      // update existing recipe
      result = await supabaseClient
        .from("recipes")
        .update({
          name,
          description,
          price,
          ingredients,
          category_id: categoryId,
          image_url,
        })
        .eq("id", recipeId)
        .select("*")
        .single();
    } else {
      // insert new recipe
      result = await supabaseClient
        .from("recipes")
        .insert([
          {
            restaurant_id: restaurantId,
            name,
            description,
            price,
            ingredients,
            category_id: categoryId,
            image_url,
            user_id: user.id,
          },
        ])
        .select("*")
        .single();
    }

    if (result.error) {
      return res.status(500).json({ error: result.error.message });
    }

    return res.status(200).json(result.data);
  } catch (error) {
    console.error("POST recipe error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
}

// ================= MAIN HANDLER =================
export default async function handler(req, res) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.split(" ")[1];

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
    case "POST":
      return handlePost(req, res, supabaseClient, user);
    default:
      res.setHeader("Allow", ["GET", "POST"]);
      return res
        .status(405)
        .json({ error: `Method ${req.method} not allowed` });
  }
}
