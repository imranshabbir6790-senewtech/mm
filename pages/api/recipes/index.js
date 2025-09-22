import { supabase } from "../../../services/supabase";
import { createClient } from "@supabase/supabase-js";

async function handlePostRecipe(req, res) {
  const {
    restaurant_id,
    name,
    description,
    price,
    ingredients,
    allergens,
    category_id,
  } = req.body;

  // Validate required fields
  if (!name || !category_id) {
    return res.status(400).json({ error: "name and category_id are required" });
  }

  // Extract token
  const authHeader = req.headers.authorization;
  const token = authHeader?.split(" ")[1];
  if (!token) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  // Supabase client with RLS auth
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      global: { headers: { Authorization: `Bearer ${token}` } },
    }
  );

  // Check if category exists
  const { data: categoryData, error: catError } = await supabase
    .from("categories")
    .select("id")
    .eq("id", category_id)
    .single();

  if (catError || !categoryData) {
    return res.status(400).json({ error: "Invalid category_id" });
  }

  // Insert into Supabase
  const { error } = await supabase.from("recipes").insert([
    {
      restaurant_id,
      name,
      description: description || "",
      price: price || null,
      ingredients: ingredients || [],
      allergens: allergens || [],
      category_id,
    },
  ]);

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.status(200).json({
    ok: true,
    message: "Recipe created successfully",
    recipe: {
      restaurant_id,
      name,
      description,
      price,
      ingredients,
      allergens,
      category_id,
    },
  });
}

async function handleGetRecipes(req, res) {
  const { search, category_id, myRecipes } = req.query;

  const authHeader = req.headers.authorization;
  const token = authHeader?.split(" ")[1];
  if (!token) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  // Supabase client with RLS auth
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      global: { headers: { Authorization: `Bearer ${token}` } },
    }
  );

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return res.status(401).json({ error: "Invalid user" });
  }

  let query = supabase
    .from("recipes")
    .select(
      `
      *,
      categories(name)
    `
    )
    .order("created_at", { ascending: false });

  if (myRecipes === "true") {
    query = query.eq("user_id", user.id);
  }

  if (category_id) {
   query.eq("category_id", category_id);
  }

  if (search) {
    query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`);
  }

  const { data, error } = await query;

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.status(200).json({ ok: true, recipes: data });
}

export default async function handler(req, res) {
  if (req.method === "POST") {
    return handlePostRecipe(req, res);
  } else if (req.method === "GET") {
    return handleGetRecipes(req, res);
  } else {
    return res.status(405).json({ error: "Method not allowed" });
  }
}
