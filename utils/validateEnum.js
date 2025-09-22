import { supabase } from "../services/supabase";

export async function getCategories() {
  const { data, error } = await supabase
    .from("categories")
    .select("name");

  if (error) throw new Error(error.message);
  return data.map(c => c.name);
}

export async function isValidCategory(category) {
  const categories = await getCategories();
  return categories.includes(category);
}
