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

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const authHeader = req.headers.authorization;
  const token = authHeader?.split(" ")[1];

  if (!token) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const supabaseClient = getSupabaseClient(token);

  try {
    // 1. Get logged-in user
    const {
      data: { user },
      error: userError,
    } = await supabaseClient.auth.getUser();
    if (userError || !user) throw userError || new Error("User not found");

    // 2. Fetch restaurants owned by this user
    const { data: restaurants, error: restError } = await supabaseClient
      .from("restaurants")
      .select("id")
      .eq("owner_id", user.id);
    if (restError) throw restError;

    const restaurantIds = restaurants.map((r) => r.id);
    if (restaurantIds.length === 0) {
      return res.status(200).json({ faqs: [] });
    }

    // 3. Fetch all recipes + categories for these restaurants
    const { data: recipes, error: recipeError } = await supabaseClient
      .from("recipes")
      .select("*, category:categories(name)")
      .in("restaurant_id", restaurantIds);
    if (recipeError) throw recipeError;

    // 4. Fetch all ingredients for these restaurants
    const { data: ingredients, error: ingredientsError } = await supabaseClient
      .from("ingredients")
      .select("*")
      .in("restaurant_id", restaurantIds);
    if (ingredientsError) throw ingredientsError;

    // Helper: map ingredient IDs to ingredient objects (updated to match chatbot API)
    function mapIngredients(ids) {
      if (!ids || !Array.isArray(ids)) return [];
      return ids
        .map((id) => ingredients.find((ing) => ing.id === id))
        .filter(Boolean)
        .map((ing) => ({
          id: ing.id,
          name: ing.name,
          allergens: ing.allergens,
          notes: ing.notes,
          sub_ingredients: ing.ingredients || [],
          created_at: ing.created_at,
          updated_at: ing.updated_at,
        }));
    }

    // Format recipes (updated to match chatbot API structure)
    const formattedRecipes = recipes.map((recipe) => ({
      id: recipe.id,
      name: recipe.name,
      description: recipe.description,
      price: recipe.price,
      ingredients: mapIngredients(recipe.ingredient_ids),
      allergens: recipe.allergens,
      category: recipe.category?.name,
      availability: recipe.availability,
      dietary_tags: recipe.dietary_tags || [],
    }));

    // 5. Build menu context for AI (updated to match chatbot API format)
    const menuContext = `
MENU DATA:
Menu:\n${JSON.stringify(formattedRecipes, null, 2)}

Ingredients:\n${JSON.stringify(ingredients, null, 2)}
`;

    const systemPrompt = `You are MenuMind, a helpful restaurant assistant. 
You must answer ONLY using the provided menu and ingredient data below. 

- If the user asks about a menu item → answer using the menu details (ingredients, allergens, category, dietary tags, description, price, availability).
- If the user asks about a recipe → answer using the recipe details (name, allergens, notes, sub-ingredients). 
- If a recipe is part of a menu item, you may mention which menu items use it.
- If an ingredient is part of a recipe, you may mention which recipes use it.
- If the answer is not present, say "I don't have that information."
- Do NOT use outside knowledge, except you may deduce likely allergens or pairing suggestions. 
- Keep answers concise (max ~512 tokens). 
- Never list more than 30 recipes or ingredients at once.

${menuContext}`;

    // 6. Fetch existing FAQs across all restaurants
    const { data: faqs, error: faqError } = await supabaseClient
      .from("faqs")
      .select("*")
      .in("restaurant_id", restaurantIds)
      .order("frequency", { ascending: false })
      .limit(10);
    if (faqError) throw faqError;

    // 7. Update answers if menu data changed
    for (const faq of faqs) {
      const openaiRes = await fetch(
        "https://api.openai.com/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "gpt-4o",
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: faq.question },
            ],
            max_tokens: 1024,
            temperature: 0.2,
          }),
        }
      );

      const data = await openaiRes.json();
      const newAnswer =
        data.choices?.[0]?.message?.content || "I don't have that information.";

      if (newAnswer !== faq.answer) {
        await supabaseClient
          .from("faqs")
          .update({ answer: newAnswer, updated_at: new Date() })
          .eq("id", faq.id);
      }
    }

    return res.status(200).json({ faqs });
  } catch (err) {
    console.error("faqs error:", err.message);
    return res.status(500).json({ error: "Internal server error" });
  }
}