import { createClient } from "@supabase/supabase-js";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ error: "No authorization token provided" });
    }

    const token = authHeader.replace("Bearer ", "");

    // Verify user from access token
    const {
      data: { user },
      error: userError,
    } = await supabaseAdmin.auth.getUser(token);

    if (userError || !user) {
      console.error("Auth error:", userError);
      return res.status(401).json({ error: "Invalid or expired token" });
    }

    const { organization_name } = req.body;
    if (!organization_name || typeof organization_name !== "string") {
      return res
        .status(400)
        .json({ error: "Invalid or missing organization_name" });
    }

    // Update user metadata with organization name
    const { data, error } = await supabaseAdmin.auth.admin.updateUserById(
      user.id,
      {
        user_metadata: {
          ...user.user_metadata,
          organization_name,
        },
      }
    );

    if (error) {
      console.error("Error updating user metadata:", error);
      return res
        .status(500)
        .json({ error: "Failed to update organization name" });
    }

    return res.status(200).json({
      message: "Organization name updated successfully",
      organization_name: data.user.user_metadata.organization_name,
    });
  } catch (error) {
    console.error("Unexpected error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
}
