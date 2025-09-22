// /pages/api/public/menu.js
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function getCategorizedRecipes(restaurantId, search, type) {
  // Step 1: Get restaurant details
  const { data: restaurant, error: restaurantError } = await supabase
    .from("restaurants")
    .select("id, is_mastermind, owner_id")
    .eq("id", restaurantId)
    .single();

  if (restaurantError) throw restaurantError;
  if (!restaurant) {
    const err = new Error("Restaurant not found");
    err.status = 404;
    throw err;
  }

  let baseRestaurantId = restaurantId;

  // If not mastermind, find associated mastermind restaurant
  if (!restaurant.is_mastermind) {
    const { data: mastermindRestaurant, error: mastermindError } = await supabase
      .from("restaurants")
      .select("id")
      .eq("owner_id", restaurant.owner_id)
      .eq("is_mastermind", true)
      .single();

    if (mastermindError) throw mastermindError;
    if (!mastermindRestaurant) {
      const err = new Error("No mastermind restaurant found");
      err.status = 404;
      throw err;
    }
    baseRestaurantId = mastermindRestaurant.id;
  }

  // Step 2: Get base recipes
  let query = supabase
    .from("recipes")
    .select(`
      *,
      category:categories(id, name, type)
    `)
    .eq("restaurant_id", baseRestaurantId)
    .order("name");

  if (search?.trim()) {
    query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`);
  }

  if (type && ["food", "beverage"].includes(type)) {
    query = query.eq("categories.type", type);
  }

  const { data: recipes, error: recipesError } = await query;
  if (recipesError) throw recipesError;

  // Fetch ingredients
  let finalRecipes = [];
  if (recipes?.length > 0) {
    const allIngredientIds = recipes
      .filter(recipe => recipe.ingredient_ids?.length > 0)
      .flatMap(recipe => recipe.ingredient_ids);

    const uniqueIngredientIds = [...new Set(allIngredientIds)];

    let ingredientsMap = {};
    if (uniqueIngredientIds.length > 0) {
      const { data: ingredients, error: ingredientsError } = await supabase
        .from("ingredients")
        .select("*")
        .in("id", uniqueIngredientIds);

      if (ingredientsError) throw ingredientsError;

      ingredientsMap = ingredients.reduce((map, ingredient) => {
        map[ingredient.id] = ingredient;
        return map;
      }, {});
    }

    finalRecipes = recipes.map(recipe => ({
      ...recipe,
      ingredients: (recipe.ingredient_ids || [])
        .map(id => ingredientsMap[id])
        .filter(Boolean)
    }));
  }

  // Step 3: Apply overrides if not mastermind
  if (!restaurant.is_mastermind) {
    const { data: overrides, error: overrideError } = await supabase
      .from("restaurant_recipe_overrides")
      .select("recipe_id, price, availability")
      .eq("restaurant_id", restaurantId);

    if (overrideError) throw overrideError;

    finalRecipes = finalRecipes.map(recipe => {
      const override = overrides?.find(o => o.recipe_id === recipe.id);
      return {
        ...recipe,
        price: override?.price ?? recipe.price,
        availability: override?.availability ?? recipe.availability
      };
    });
  }

  // Step 4: Group by category
  const categoriesMap = {};
  (finalRecipes || []).forEach(recipe => {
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

    const { search, type, restaurantId } = req.query;

    if (!restaurantId) {
      return res.status(400).json({ error: "restaurantId is required" });
    }

    if (type && !["food", "beverage"].includes(type)) {
      return res.status(400).json({
        error: "Invalid type parameter. Must be 'food' or 'beverage'.",
      });
    }

    const result = await getCategorizedRecipes(restaurantId, search, type);
    return res.status(200).json({ ok: true, ...result });
  } catch (err) {
    console.error("API Error:", err);
    return res
      .status(err.status || 500)
      .json({ error: err.message || "Something went wrong" });
  }
}