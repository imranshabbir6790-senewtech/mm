import { createClient } from "@supabase/supabase-js";
import { CREDIT_COSTS, MIN_STARTING_CREDITS } from "../../config/credits";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { messages, restaurant_id, user_id } = req.body;
  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: "No messages provided" });
  }
  if (!user_id) {
    return res.status(400).json({ error: "No user_id provided" });
  }

  try {
    // --- Ensure user record exists with starting credits ---
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        user_id
      );

    if (isUuid) {
      const { data: existingRow, error: fetchUserError } = await supabase
        .from("user_information")
        .select("user_id")
        .eq("user_id", user_id)
        .maybeSingle();

      if (fetchUserError) throw fetchUserError;

      if (!existingRow) {
        const { error: insertError } = await supabase
          .from("user_information")
          .insert({
            user_id,
            credits_remaining: MIN_STARTING_CREDITS,
            tier: "Tier 0",
          });
        if (insertError) throw insertError;
      }
    }

    // --- Find active restaurant ---
    let activeRestaurantId = restaurant_id;
    if (!activeRestaurantId) {
      const token = req.headers["authorization"]?.replace("Bearer ", "");
      if (token) {
        const { data: userData, error: userErr } = await supabase.auth.getUser(
          token
        );
        if (userErr) throw userErr;
        if (userData?.user?.user_metadata?.active_restaurant_id) {
          activeRestaurantId = userData.user.user_metadata.active_restaurant_id;
        }
      }
    }

    if (!activeRestaurantId) {
      return res
        .status(400)
        .json({ error: "No active restaurant found for this user." });
    }

    // --- Get restaurant owner ---
    const { data: restaurant, error: restaurantError } = await supabase
      .from("restaurants")
      .select("owner_id, is_mastermind")
      .eq("id", activeRestaurantId)
      .single();

    if (restaurantError || !restaurant) {
      return res.status(400).json({ error: "Restaurant not found" });
    }

    // --- Find mastermind restaurant for this owner ---
    let mastermindRestaurantId;
    if (restaurant.is_mastermind) {
      mastermindRestaurantId = activeRestaurantId;
    } else {
      const { data: mastermindRestaurant, error: mastermindError } =
        await supabase
          .from("restaurants")
          .select("id")
          .eq("owner_id", restaurant.owner_id)
          .eq("is_mastermind", true)
          .single();

      if (mastermindError || !mastermindRestaurant) {
        return res
          .status(400)
          .json({ error: "Mastermind restaurant not found" });
      }
      mastermindRestaurantId = mastermindRestaurant.id;
    }

    // --- Get base recipes from mastermind ---
    const { data: recipes, error: recipeError } = await supabase
      .from("recipes")
      .select(
        `
        *,
        category:categories(name),
        dietary_tags 
      `
      )
      .eq("restaurant_id", mastermindRestaurantId);

    if (recipeError) {
      console.error("recipe fetch error:", recipeError.message);
      return res.status(500).json({ error: "DB error" });
    }

    // --- Fetch all ingredients for this restaurant ---
    const { data: ingredients, error: ingredientsError } = await supabase
      .from("ingredients")
      .select("*")
      .eq("restaurant_id", mastermindRestaurantId);

    if (ingredientsError) {
      console.error("ingredients fetch error:", ingredientsError.message);
      return res.status(500).json({ error: "DB error" });
    }

    // --- Helper: map ingredient IDs → ingredient objects ---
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

    // --- Apply overrides if restaurant is not the mastermind ---
    let finalRecipes = recipes;
    if (activeRestaurantId !== mastermindRestaurantId) {
      const { data: overrides, error: overrideError } = await supabase
        .from("restaurant_recipe_overrides")
        .select("recipe_id, price, availability")
        .eq("restaurant_id", activeRestaurantId);

      if (overrideError) {
        console.error("override fetch error:", overrideError.message);
        return res.status(500).json({ error: "DB error" });
      }

      finalRecipes = recipes.map((recipe) => {
        const override = overrides?.find((o) => o.recipe_id === recipe.id);
        return {
          ...recipe,
          price:
            override?.price !== null && override?.price !== undefined
              ? override.price
              : recipe.price,
          availability:
            override?.availability !== null &&
            override?.availability !== undefined
              ? override.availability
              : recipe.availability,
        };
      });

      finalRecipes = finalRecipes.filter((r) => r.availability !== false);
    }

    // --- Format recipes for AI context ---
    const formattedRecipes = finalRecipes.map((recipe) => ({
      id: recipe.id,
      name: recipe.name,
      description: recipe.description,
      price: recipe.price,
      ingredients: mapIngredients(recipe.ingredient_ids), // ✅ mapped with sub-ingredients
      allergens: recipe.allergens,
      category: recipe.category?.name,
      availability: recipe.availability,
      dietary_tags: recipe.dietary_tags || [],
    }));

    // --- Deduct credits + log usage ---
    const { error: deductErr } = await supabase.rpc("deduct_credits", {
      user_id_param: user_id,
      amount: CREDIT_COSTS.chatInteraction,
      action_type_param: "chat",
      metadata_param: { restaurant_id: activeRestaurantId },
    });

    if (deductErr) {
      console.error("deduct credits error:", deductErr.message);
      return res.status(400).json({ error: "Insufficient credits" });
    }

    // --- AI system prompt ---
const menuContext = `
MENU DATA:
Menu:\n${JSON.stringify(formattedRecipes, null, 2)}

Recipes:\n${JSON.stringify(ingredients, null, 2)}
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

    // --- Call OpenAI ---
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
          messages: [{ role: "system", content: systemPrompt }, ...messages],
          max_tokens: 1024,
          temperature: 0.2,
        }),
      }
    );

    const data = await openaiRes.json();
    if (!openaiRes.ok) {
      return res
        .status(500)
        .json({ error: data.error?.message || "OpenAI error" });
    }

    const reply =
      data.choices?.[0]?.message?.content || "Sorry, I could not answer that.";

    // Record user question and dedupe (FAQ functionality from new version)
    const userQuestion = messages[messages.length - 1]?.content || "";
    if (userQuestion) {
      const embeddingRes = await fetch("https://api.openai.com/v1/embeddings", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "text-embedding-ada-002",
          input: userQuestion,
        }),
      });
      const embeddingData = await embeddingRes.json();
      const embedding = embeddingData.data[0].embedding;

      const { data: existingFaqs, error: fetchFaqError } = await supabase.rpc(
        "match_similar_question",
        {
          query_embedding: embedding,
          restaurant_id_param: activeRestaurantId,
          similarity_threshold: 0.9,
        }
      );
      if (fetchFaqError) throw fetchFaqError;

      if (existingFaqs && existingFaqs.length > 0) {
        const existingFaq = existingFaqs[0];
        await supabase
          .from("faqs")
          .update({
            frequency: existingFaq.frequency + 1,
            updated_at: new Date(),
          })
          .eq("id", existingFaq.id);
      } else {
        await supabase.from("faqs").insert({
          question: userQuestion,
          embedding,
          answer: reply,
          restaurant_id: activeRestaurantId,
        });
      }
    }

    return res.status(200).json({ reply });
  } catch (err) {
    console.error("chatbot error:", err.message);
    return res.status(500).json({ error: "Internal server error" });
  }
}
