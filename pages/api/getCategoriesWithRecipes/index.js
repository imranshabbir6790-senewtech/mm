// /pages/api/menu/index.js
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

async function getCategorizedRecipes(userId, search, type, restaurantId) {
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

  // Step 2: Get base recipes (from mastermind)
  let query = supabaseAdmin
    .from("recipes")
    .select(
      `
      *,
      category:categories(id, name, type)
    `
    )
    .eq("restaurant_id", mastermindRestaurantId)
    .order("name");

  if (search && search.trim() !== "") {
    query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%}`);
  }

  if (type && ["food", "beverage"].includes(type)) {
    query = query.eq("categories.type", type);
  }

  const { data: recipes, error: recipesError } = await query;
  if (recipesError) throw recipesError;

  // Step 2.5: Fetch ingredients for all recipes
  let finalRecipes = [];
  if (recipes && recipes.length > 0) {
    // Collect all unique ingredient IDs from all recipes
    const allIngredientIds = recipes
      .filter(
        (recipe) => recipe.ingredient_ids && recipe.ingredient_ids.length > 0
      )
      .flatMap((recipe) => recipe.ingredient_ids);

    const uniqueIngredientIds = [...new Set(allIngredientIds)];

    // Fetch all ingredients in a single query
    let ingredientsMap = {};
    if (uniqueIngredientIds.length > 0) {
      const { data: ingredients, error: ingredientsError } = await supabaseAdmin
        .from("ingredients")
        .select("*")
        .in("id", uniqueIngredientIds);

      if (ingredientsError) throw ingredientsError;

      // Create a map for quick lookup
      ingredientsMap = ingredients.reduce((map, ingredient) => {
        map[ingredient.id] = ingredient;
        return map;
      }, {});
    }

    // Populate ingredients array for each recipe
    finalRecipes = recipes.map((recipe) => {
      const recipeIngredients = [];
      if (recipe.ingredient_ids && recipe.ingredient_ids.length > 0) {
        recipe.ingredient_ids.forEach((ingredientId) => {
          if (ingredientsMap[ingredientId]) {
            recipeIngredients.push(ingredientsMap[ingredientId]);
          }
        });
      }

      return {
        ...recipe,
        ingredients: recipeIngredients,
      };
    });
  }

  // Step 3: If restaurantId provided → apply overrides
  if (restaurantId) {
    // First: verify restaurant ownership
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

    // Fetch overrides
    const { data: overrides, error: overrideError } = await supabaseAdmin
      .from("restaurant_recipe_overrides")
      .select("recipe_id, price, availability")
      .eq("restaurant_id", restaurantId);

    if (overrideError) throw overrideError;

    // Merge overrides into recipes
    finalRecipes = finalRecipes.map((recipe) => {
      const override = overrides?.find((o) => o.recipe_id === recipe.id);
      return {
        ...recipe,
        price: override?.price ?? recipe.price,
        availability:
          override?.availability !== null &&
          override?.availability !== undefined
            ? override.availability
            : recipe.availability,
      };
    });

    // Filter out items explicitly unavailable for this restaurant
    // finalRecipes = finalRecipes.filter((r) => r.availability !== false);
  }

  // Step 4: Group recipes by category
  const categoriesMap = {};
  (finalRecipes || []).forEach((recipe) => {
    if (!recipe.category) return;
    if (type && recipe.category.type !== type) return;

    const catId = recipe.category.id;
    if (!categoriesMap[catId]) {
      categoriesMap[catId] = {
        id: recipe.category.id,
        name: recipe.category.name,
        type: recipe.category.type,
        recipes: [],
      };
    }
    categoriesMap[catId].recipes.push(recipe);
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

    const { search, type, restaurantId, dietaryTag } = req.query;

    if (type && !["food", "beverage"].includes(type)) {
      return res.status(400).json({
        error: "Invalid type parameter. Must be 'food' or 'beverage'.",
      });
    }

    // ✅ Fetch recipes with overrides if restaurantId provided
    const result = await getCategorizedRecipes(
      user.id,
      search,
      type,
      restaurantId,
      dietaryTag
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
