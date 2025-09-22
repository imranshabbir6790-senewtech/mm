import { createClient } from "@supabase/supabase-js";
import { validateAndFormatName } from "../../../utils/validateNameFormat";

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

// =============== GET all categories =================
async function getAllCategories(restaurantId) {
  let query;
  if (restaurantId) {
    query = supabaseAdmin
      .from("categories")
      .select("id, name, type, recipes!inner(restaurant_id)")
      .eq("recipes.restaurant_id", restaurantId)
      .order("name", { ascending: true });
  } else {
    query = supabaseAdmin
      .from("categories")
      .select("id, name, type")
      .order("name", { ascending: true });
  }

  const { data, error } = await query;
  if (error) throw error;

  return [
    ...new Map(
      data.map((cat) => [cat.id, { id: cat.id, name: cat.name, type: cat.type }])
    ).values(),
  ];
}

// =============== CREATE category =================
async function createCategory(supabase, name, type, userId) {
  if (!name || !type) {
    const err = new Error("Category name and type are required");
    err.status = 400;
    throw err;
  }

  const formattedName = validateAndFormatName(name);

  // Duplicate check (case-insensitive)
  const { data: existing, error: dupError } = await supabaseAdmin
    .from("categories")
    .select("id")
    .ilike("name", formattedName);

  if (dupError) throw dupError;
  if (existing && existing.length > 0) {
    const err = new Error("Category name already exists");
    err.status = 409;
    throw err;
  }

  const { data, error } = await supabaseAdmin
    .from("categories")
    .insert([{ name: formattedName, type}])
    .select()
    .single();

  if (error) throw error;
  return data;
}

// =============== Handler =================
export default async function handler(req, res) {
  try {
    if (req.method === "GET") {
      const { restaurantId } = req.query;
      const data = await getAllCategories(restaurantId);
      return res.status(200).json(data);
    }

    // POST requires auth
    if (req.method === "POST") {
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

      const { name, type } = req.body;
      const data = await createCategory(supabase, name, type, user.id);
      return res.status(201).json(data);
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    console.error(err);
    return res
      .status(err.status || 500)
      .json({ error: err.message || "Something went wrong" });
  }
}

