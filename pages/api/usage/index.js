import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// Helper: generate all dates between from → to
function generateDateRange(start, end) {
  const dates = [];
  const current = new Date(start);
  const last = new Date(end);

  while (current <= last) {
    dates.push(current.toISOString().split("T")[0]); // YYYY-MM-DD
    current.setDate(current.getDate() + 1);
  }
  return dates;
}

export default async function handler(req, res) {
  try {
    if (req.method !== "GET") {
      return res.status(405).json({ error: "Method not allowed" });
    }

    const token = req.headers.authorization?.replace("Bearer ", "");
    if (!token) {
      return res.status(401).json({ error: "Unauthorized: No token provided" });
    }

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser(token);

    if (userError || !user) {
      return res.status(401).json({ error: "Unauthorized: Invalid token" });
    }

    const { from, to } = req.query;
    if (!from || !to) {
      return res.status(400).json({ error: "from and to dates are required" });
    }

    // ✅ Fetch raw rows for user in range
    const { data, error } = await supabase
      .from("credit_usage")
      .select("*")
      .eq("user_id", user.id)
      .gte("created_at", from)
      .lte("created_at", to)
      .order("created_at", { ascending: true });

    if (error) {
      console.error("Database error:", error);
      return res.status(500).json({ error: "Database error" });
    }

    // ✅ Group transactions by date
    const grouped = data.reduce((acc, row) => {
      const date = row.created_at.split("T")[0];
      if (!acc[date]) {
        acc[date] = { date, total_change: 0, actions: [] };
      }
      acc[date].total_change += row.credit_change;
      acc[date].actions.push(row);
      return acc;
    }, {});

    // ✅ Ensure full date range with zero-filled days
    const allDates = generateDateRange(from, to);
    const result = allDates.map((date) => {
      if (grouped[date]) return grouped[date];
      return { date, total_change: 0, actions: [] };
    });

    return res.status(200).json(result);
  } catch (err) {
    console.error("API error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
}
