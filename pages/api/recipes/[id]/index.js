import { createClient } from "@supabase/supabase-js";
import { isValidCategory } from "../../../../utils/validateEnum";

function getSupabaseClient(token) {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      global: { headers: { Authorization: `Bearer ${token}` } },
    }
  );
}

async function handleGetById(req, res, supabase, id, user) {
  const { data, error } = await supabase
    .from("recipes")
    .select(
      `
      *,
      categories(name)
    `
    )
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (error || !data) {
    return res.status(404).json({ error: "Recipe not found or access denied" });
  }
  return res.status(200).json({ ok: true, recipe: data });
}

async function handleUpdate(req, res, supabase, id, user) {
  const { name, description, price, ingredients, allergens, category_id } =
    req.body;

  if (category_id) {
    const { data: categoryData, error: catError } = await supabase
      .from("categories")
      .select("id")
      .eq("id", category_id)
      .single();

    if (catError || !categoryData) {
      return res.status(400).json({ error: "Invalid category_id" });
    }
  }

  const updateData = {
    ...(name && { name }),
    ...(description !== undefined && { description }),
    ...(price !== undefined && { price }),
    ...(ingredients && { ingredients }),
    ...(allergens && { allergens }),
    ...(category_id && { category_id }),
  };

  const { data, error } = await supabase
    .from("recipes")
    .update(updateData)
    .eq("id", id)
    .eq("user_id", user.id)
    .select()
    .single();

  if (error || !data)
    return res.status(404).json({ error: "Recipe not found or access denied" });

  return res
    .status(200)
    .json({ ok: true, message: "Recipe updated successfully", recipe: data });
}

async function handleDelete(req, res, supabase, id, user) {
  const { error } = await supabase
    .from("recipes")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res
    .status(200)
    .json({ ok: true, message: "Recipe deleted successfully" });
}

export default async function handler(req, res) {
  const { id } = req.query;
  if (!id) return res.status(400).json({ error: "Recipe ID is required" });

  // Extract and validate token
  const authHeader = req.headers.authorization;
  const token = authHeader?.split(" ")[1];
  if (!token) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const supabase = getSupabaseClient(token);

  // Get user - this is where the error likely occurs
  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();


    if (userError) {
      return res
        .status(401)
        .json({ error: "Authentication failed", details: userError.message });
    }

    if (!user) {
      return res.status(401).json({ error: "No user found" });
    }

    // Handle different HTTP methods
    switch (req.method) {
      case "GET":
        return handleGetById(req, res, supabase, id, user);
      case "PUT":
        return handleUpdate(req, res, supabase, id, user);
      case "DELETE":
        return handleDelete(req, res, supabase, id, user);
      default:
        return res.status(405).json({ error: "Method not allowed" });
    }
  } catch (error) {
    return res.status(500).json({ error: "Internal server error" });
  }
}
