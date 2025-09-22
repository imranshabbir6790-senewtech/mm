import { createClient } from "@supabase/supabase-js";

function getSupabaseClient(token) {
    return createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
        {
            global: { headers: { Authorization: `Bearer ${token}` } },
        }
    );
}

async function handleToggle(req, res, supabase, user) {
    const { recipeId } = req.body;

    if (!recipeId) {
        return res.status(400).json({ error: "recipeId is required" });
    }

    // Get current availability
    const { data: recipe, error: fetchError } = await supabase
        .from("recipes")
        .select("id, availability, restaurant_id, name")
        .eq("id", recipeId)
        .maybeSingle(); // ✅ safer fetch

    if (fetchError) {
        return res.status(400).json({ error: fetchError.message });
    }

    if (!recipe) {
        return res.status(404).json({ error: "Recipe not found" });
    }

    // Ownership check (optional)
    //   if (recipe.restaurant_id !== user.id) {
    //     return res.status(403).json({ error: "Forbidden: Not your recipe" });
    //   }

    const newStatus = !recipe.availability;

    // ✅ no need for .limit(1) since id is unique
    const { data: updatedRows, error } = await supabase
        .from("recipes")
        .update({ availability: newStatus })
        .eq("id", recipeId)
        .select("id, name, availability");

    if (error) {
        return res.status(400).json({ error: error.message });
    }

    const updatedRecipe = updatedRows?.[0];

    return res.status(200).json({
        ok: true,
        message: "Recipe availability updated successfully",
        recipe: updatedRecipe,
    });
}

async function handleMultipleToggle(req, res, supabase, user) {
    const { recipeIds, availability } = req.body

    // Validate input
    if (!Array.isArray(recipeIds) || recipeIds.length === 0 || typeof availability !== 'boolean') {
        return res.status(400).json({
            error: 'Invalid input: recipeIds must be a non-empty array and availability must be a boolean'
        })
    }

    // Update recipe availability
    const { data, error } = await supabase
        .from('recipes')
        .update({
            availability: availability,
        })
        .in('id', recipeIds)
        .eq('user_id', user.id) // Ensure users can only update their own recipes
        .select()

    if (error) {
        console.error('Error updating recipes:', error)
        return res.status(500).json({ error: error.message })
    }

    return res.status(200).json({
        message: `Recipes availability set to ${availability}`,
        updatedRecipes: data
    })
}

export default async function handler(req, res) {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(" ")[1];

    if (!token) {
        return res.status(401).json({ error: "Unauthorized" });
    }

    let supabaseClient;
    let user;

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

    switch (req.method) {
        case "PATCH":
            return handleToggle(req, res, supabaseClient, user);
        case "PUT":
            return handleMultipleToggle(req, res, supabaseClient, user);
        default:
            res.setHeader("Allow", ["PATCH", "PUT"]);
            return res
                .status(405)
                .json({ error: `Method ${req.method} not allowed` });
    }
}
