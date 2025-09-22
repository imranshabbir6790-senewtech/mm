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
    // 1. Get logged in user
    const {
      data: { user },
      error: userError,
    } = await supabaseClient.auth.getUser();
    if (userError || !user) throw userError || new Error("User not found");

    // 2. Fetch all restaurants owned by user
    const { data: restaurants, error: restError } = await supabaseClient
      .from("restaurants")
      .select("id")
      .eq("owner_id", user.id);
    if (restError) throw restError;

    const restaurantIds = restaurants.map((r) => r.id);
    if (restaurantIds.length === 0) {
      return res.status(200).json({ categories: [] });
    }

    // 3. Fetch FAQs across all restaurants
    const { data: faqs, error: faqError } = await supabaseClient
      .from("faqs")
      .select("question, frequency")
      .in("restaurant_id", restaurantIds);
    if (faqError) throw faqError;

    // 4. Categorize questions
    const categories = faqs.reduce((acc, faq) => {
      const question = faq.question.toLowerCase();
      let category = "Other";
      if (
        question.includes("allergen") ||
        question.includes("sesame") ||
        question.includes("shellfish")
      ) {
        category = "Allergens";
      } else if (
        question.includes("ingredient") ||
        question.includes("made of")
      ) {
        category = "Ingredients";
      } else if (question.includes("pair") || question.includes("with")) {
        category = "Pairing";
      } else if (
        question.includes("upsell") ||
        question.includes("extra") ||
        question.includes("add")
      ) {
        category = "Upsell";
      }

      acc[category] = (acc[category] || 0) + faq.frequency;
      return acc;
    }, {});

    // 5. Convert to percentage
    const totalFrequency = Object.values(categories).reduce(
      (sum, freq) => sum + freq,
      0
    );

    const categoryData = Object.entries(categories).map(
      ([name, frequency]) => ({
        name,
        percentage: ((frequency / totalFrequency) * 100).toFixed(1),
      })
    );

    return res.status(200).json({ categories: categoryData });
  } catch (err) {
    console.error("faq categories error:", err.message);
    return res.status(500).json({ error: "Internal server error" });
  }
}
