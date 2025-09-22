import { supabase } from "../../../services/supabase";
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

// Fetch all restaurants for logged-in user
async function handleGet(req, res, supabase, user) {
  const { search } = req.query;

  let query = supabase
    .from("restaurants")
    .select("id, name, street, city, country, email, last_activity")
    .eq("owner_id", user.id)
    .order("name", { ascending: true });

  if (search && search.trim() !== "") {
    query = query.or(
      `name.ilike.%${search}%,city.ilike.%${search}%,street.ilike.%${search}%`
    );
  }

  const { data, error } = await query;

  if (error) {
    return res.status(400).json({ error: error.message });
  }

  return res.status(200).json({ ok: true, restaurants: data || [] });
}

// Create new restaurant
async function handlePost(req, res, supabase, user) {
  const { id, name, street, city, country, email } = req.body;

  // Validate required fields
  if (!name || !street || !city || !country) {
    return res
      .status(400)
      .json({ error: "Missing required fields: name, street, city, country" });
  }

  const { data, error } = await supabase
    .from("restaurants")
    .insert([{ id, name, street, city, country, email, owner_id: user.id }])
    .select("*");

  if (error) throw error;

  return res.status(201).json({
    ok: true,
    message: "Restaurant created successfully",
    restaurant: data,
  });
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

  // Route requests
  switch (req.method) {
    case "GET":
      return handleGet(req, res, supabaseClient, user);
    case "POST":
      return handlePost(req, res, supabaseClient, user);
    default:
      res.setHeader("Allow", ["GET", "POST"]);
      return res
        .status(405)
        .json({ error: `Method ${req.method} not allowed` });
  }
}
