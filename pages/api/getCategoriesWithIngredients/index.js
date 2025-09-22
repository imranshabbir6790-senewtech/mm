import { createClient } from "@supabase/supabase-js";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// Helper: user-scoped Supabase client
function getSupabaseClient(token) {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      global: { headers: { Authorization: `Bearer ${token}` } },
    }
  );
}

async function getCategorizedIngredients(userId, search, type, restaurantId) {
  // Step 1: Find mastermind restaurant for this user
  const { data: mastermindRestaurant, error: mastermindError } =
    await supabaseAdmin
      .from("restaurants")
      .select("id")
      .eq("owner_id", userId)
      .eq("is_mastermind", true)
      .single();

  if (mastermindError) throw mastermindError;
  if (!mastermindRestaurant) {
    const err = new Error("No mastermind restaurant found for this user");
    err.status = 404;
    throw err;
  }

  const mastermindRestaurantId = mastermindRestaurant.id;

  // Step 2: Get ingredients from mastermind restaurant
  let query = supabaseAdmin
    .from("ingredients")
    .select(
      `
      *,
      category:categories(id, name, type)
    `
    )
    .eq("restaurant_id", mastermindRestaurantId)
    .order("name");

  if (search && search.trim() !== "") {
    query = query.ilike("name", `%${search}%`);
  }

  if (type && ["food", "beverage"].includes(type)) {
    query = query.eq("category.type", type);
  }

  const { data: ingredients, error: ingredientsError } = await query;
  if (ingredientsError) throw ingredientsError;

  // Step 3: If restaurantId provided, verify ownership
  if (restaurantId) {
    const { data: restaurant, error: locErr } = await supabaseAdmin
      .from("restaurants")
      .select("id, owner_id")
      .eq("id", restaurantId)
      .single();

    if (locErr) throw locErr;
    if (!restaurant) {
      const err = new Error("Restaurant not found");
      err.status = 404;
      throw err;
    }
    if (restaurant.owner_id !== userId) {
      const err = new Error("Forbidden: not your restaurant");
      err.status = 403;
      throw err;
    }

    // 🔹 (Optional) Apply ingredient overrides per restaurant if needed later
  }

  // Step 4: Group by category
  const categoriesMap = {};
  (ingredients || []).forEach((ingredient) => {
    if (!ingredient.category) return;
    if (type && ingredient.category.type !== type) return;

    const catId = ingredient.category.id;
    if (!categoriesMap[catId]) {
      categoriesMap[catId] = {
        id: ingredient.category.id,
        name: ingredient.category.name,
        type: ingredient.category.type,
        ingredients: [],
      };
    }
    categoriesMap[catId].ingredients.push(ingredient);
  });

  return { categories: Object.values(categoriesMap) };
}

export default async function handler(req, res) {
  try {
    if (req.method !== "GET") {
      return res.status(405).json({ error: "Method not allowed" });
    }

    // ✅ Extract token
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(" ")[1];
    if (!token) {
      return res.status(401).json({ error: "Unauthorized: Token required" });
    }

    // ✅ Verify user
    const supabaseClient = getSupabaseClient(token);
    const {
      data: { user },
      error: userError,
    } = await supabaseClient.auth.getUser();

    if (userError || !user) {
      return res.status(401).json({ error: "Authentication failed" });
    }

    const { search, type, restaurantId } = req.query;

    if (type && !["food", "beverage"].includes(type)) {
      return res.status(400).json({
        error: "Invalid type parameter. Must be 'food' or 'beverage'.",
      });
    }

    // ✅ Fetch categorized ingredients
    const result = await getCategorizedIngredients(
      user.id,
      search,
      type,
      restaurantId
    );

    return res.status(200).json({
      ok: true,
      ...result,
    });
  } catch (err) {
    console.error("API Error:", err);
    return res
      .status(err.status || 500)
      .json({ error: err.message || "Something went wrong" });
  }
}
