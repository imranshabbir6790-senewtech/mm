import { createClient } from "@supabase/supabase-js";
const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);
// :white_check_mark: Middleware
const requireAdmin = async (req) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) throw new Error("Missing Authorization header");
    const token = authHeader.replace("Bearer ", "");
    const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    );
    const { data: { user }, error } = await supabase.auth.getUser(token);
    if (error || !user) throw new Error("Unauthorized");
    const { data: info, error: infoError } = await supabaseAdmin
        .from("user_information")
        .select("role")
        .eq("user_id", user.id)
        .single();
    if (infoError || !info || info.role !== "Admin") {
        throw new Error("Forbidden: Admins only");
    }
    return user;
};
export default async function handler(req, res) {
    const { id } = req.query;
    try {
        if (req.method === "GET") {
            try {
                // :white_check_mark: No admin check for GET
                const { data, error } = await supabaseAdmin
                    .from("user_with_auth")
                    .select("*")
                    .eq("user_id", id)
                    .single();
                if (error) throw error;
                return res.status(200).json({ success: true, data });
            } catch (err) {
                return res.status(404).json({ success: false, error: err.message });
            }
        }
        // :white_check_mark: Require admin for PUT and DELETE
        await requireAdmin(req);
        if (req.method === "PUT") {
            try {
                const updates = req.body;
                updates.updated_at = new Date().toISOString();
                const { data, error } = await supabaseAdmin
                    .from("user_information")
                    .update(updates)
                    .eq("user_id", id)
                    .select()
                    .single();
                if (error) throw error;
                return res.status(200).json({ success: true, data });
            } catch (err) {
                return res.status(400).json({ success: false, error: err.message });
            }
        }
        if (req.method === "DELETE") {
            const { error: infoError } = await supabaseAdmin
                .from("user_information")
                .delete()
                .eq("user_id", id);
            if (infoError) throw infoError;
            const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(id);
            if (authError) throw authError;
            return res.status(200).json({ success: true, message: "User deleted" });
        }
        res.setHeader("Allow", ["GET", "PUT", "DELETE"]);
        res.status(405).end(`Method ${req.method} Not Allowed`);
    } catch (err) {
        res.status(403).json({ success: false, error: err.message });
    }
}