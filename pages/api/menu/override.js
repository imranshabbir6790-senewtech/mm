import { createClient } from "@supabase/supabase-js";

function getSupabaseUserClient(token) {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { global: { headers: { Authorization: `Bearer ${token}` } } }
  );
}

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export default async function handler(req, res) {
  try {
    if (!["PATCH", "POST"].includes(req.method)) {
      res.setHeader("Allow", ["PATCH", "POST"]);
      return res.status(405).json({ error: "Method not allowed" });
    }

    const authHeader = req.headers.authorization;
    const token = authHeader?.split(" ")[1];
    if (!token) return res.status(401).json({ error: "Unauthorized" });

    const supabaseUser = getSupabaseUserClient(token);
    const {
      data: { user },
      error: userError,
    } = await supabaseUser.auth.getUser();
    if (userError || !user) return res.status(401).json({ error: "Auth failed" });

    const { restaurantId, overrides } = req.body;
    if (!restaurantId || !Array.isArray(overrides) || overrides.length === 0) {
      return res.status(400).json({ error: "restaurantId and overrides[] required" });
    }

    // ✅ Verify restaurant belongs to this user
    const { data: loc, error: locErr } = await supabaseAdmin
      .from("restaurants")
      .select("id, owner_id, is_mastermind")
      .eq("id", restaurantId)
      .single();

    if (locErr || !loc) return res.status(404).json({ error: "Restaurant not found" });
    if (loc.owner_id !== user.id) {
      return res.status(403).json({ error: "Forbidden: not your restaurant" });
    }

    // ✅ Get mastermind restaurant
    const { data: mastermindRestaurant, error: mmError } = await supabaseAdmin
      .from("restaurants")
      .select("id")
      .eq("owner_id", user.id)
      .eq("is_mastermind", true)
      .single();

    if (mmError || !mastermindRestaurant) {
      return res.status(404).json({ error: "No mastermind restaurant found" });
    }

    const mastermindRestaurantId = mastermindRestaurant.id;

    // ✅ Normalize overrides so they always point to mastermind recipeIds
    const normalizedOverrides = [];
    for (const override of overrides) {
      const { recipeId } = override;

      // Fetch the recipe
      const { data: recipe, error: recipeErr } = await supabaseAdmin
        .from("recipes")
        .select("id, name, restaurant_id")
        .eq("id", recipeId)
        .single();

      if (recipeErr || !recipe) {
        return res.status(400).json({ error: `Invalid recipeId: ${recipeId}` });
      }

      let targetRecipeId = recipe.id;

      // If recipe belongs to a branch, map it back to mastermind recipe
      if (recipe.restaurant_id !== mastermindRestaurantId) {
        const { data: mastermindRecipe } = await supabaseAdmin
          .from("recipes")
          .select("id")
          .eq("restaurant_id", mastermindRestaurantId)
          .eq("name", recipe.name) // 🔑 mapping logic
          .single();

        if (!mastermindRecipe) {
          return res.status(400).json({
            error: `No mastermind recipe found matching ${recipe.name}`,
          });
        }

        targetRecipeId = mastermindRecipe.id;
      }

      // ✅ Only include fields explicitly provided by the client
      const record = {
        recipe_id: targetRecipeId,
        restaurant_id: restaurantId,
      };

      if ("price" in override) {
        record.price = override.price; // can be string or null (reset)
      }

      if ("availability" in override) {
        record.availability = override.availability; // can be true/false/null
      }

      normalizedOverrides.push(record);
    }


    // ✅ Upsert normalized overrides
    const { error: upsertError } = await supabaseAdmin
      .from("restaurant_recipe_overrides")
      .upsert(normalizedOverrides, {
        onConflict: ["restaurant_id", "recipe_id"],
      });

    if (upsertError) {
      console.error("Upsert failed:", upsertError);
      return res.status(400).json({ error: upsertError.message || "Upsert failed" });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Override upsert error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
}
