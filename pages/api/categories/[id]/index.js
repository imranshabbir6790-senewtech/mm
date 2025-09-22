import { createClient } from "@supabase/supabase-js";
import { validateAndFormatName } from "../../../../utils/validateNameFormat.js";

export function getSupabaseAuthClient(token) {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      global: { headers: { Authorization: `Bearer ${token}` } },
    }
  );
}

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function getCategoryById(id) {
  const { data, error } = await supabaseAdmin
    .from("categories")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    const err = new Error("Category not found");
    err.status = 404;
    throw err;
  }
  return data;
}

// =============== UPDATE =================
async function updateCategory(id, name, type) {
  const formattedName = validateAndFormatName(name);

  // Duplicate check (case-insensitive, excluding self)
  const { data: existing, error: dupError } = await supabaseAdmin
    .from("categories")
    .select("id")
    .ilike("name", formattedName);

  if (dupError) throw dupError;
  if (existing && existing.length > 0 && existing[0].id !== id) {
    const err = new Error("Category name already exists");
    err.status = 409;
    throw err;
  }

  const { data, error } = await supabaseAdmin
    .from("categories")
    .update({ name: formattedName, type })
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw error;
  if (!data) {
    const err = new Error("Category not found or not updated");
    err.status = 404;
    throw err;
  }

  return data;
}

// =============== DELETE =================
async function deleteCategory(id) {
  const { count, error: countError } = await supabaseAdmin
    .from("recipes")
    .select("*", { count: "exact", head: true })
    .eq("category_id", id);

  if (countError) throw countError;
  if (count > 0) {
    const err = new Error(
      `Cannot delete category — there are ${count} recipes against this category`
    );
    err.status = 400;
    throw err;
  }

  const { data, error } = await supabaseAdmin
    .from("categories")
    .delete()
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  if (!data) {
    const err = new Error(`Category not found for id: ${id}`);
    err.status = 404;
    throw err;
  }

  return { message: "Category deleted successfully", deleted: data };
}

// =============== Handler =================
export default async function handler(req, res) {
  const { id } = req.query;

  try {
    if (req.method === "GET") {
      const data = await getCategoryById(id);
      return res.status(200).json(data);
    }

    // PUT & DELETE require auth
    if (req.method === "PUT" || req.method === "DELETE") {
      const authHeader = req.headers.authorization;
      const token = authHeader?.split(" ")[1];
      if (!token) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const supabase = getSupabaseAuthClient(token);
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        return res.status(401).json({ error: "Authentication failed" });
      }

      if (req.method === "PUT") {
        const { name, type } = req.body;
        const data = await updateCategory(id, name, type);
        return res.status(200).json(data);
      }

      if (req.method === "DELETE") {
        const data = await deleteCategory(id);
        return res.status(200).json(data);
      }
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    console.error(err);
    return res
      .status(err.status || 500)
      .json({ error: err.message || "Something went wrong" });
  }
}
