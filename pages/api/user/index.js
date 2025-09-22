import { createClient } from "@supabase/supabase-js";

const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

// ✅ Middleware to check auth + role = Admin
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

    // check role in user_information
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
    try {
        await requireAdmin(req);

        if (req.method === "POST") {
            const { fullName, email, role, locations } = req.body;

            if (!fullName || !email || !role) {
                return res.status(400).json({
                    success: false,
                    error: "fullName, email, and role are required",
                });
            }

            // 1️⃣ Check if user already exists in auth by email
            const { data: existingUser, error: fetchError } =
                await supabaseAdmin.auth.admin.listUsers();
            if (fetchError) throw fetchError;

            const foundUser = existingUser.users.find((u) => u.email === email);

            let user_id;

            if (foundUser) {
                // User already exists in auth.users
                user_id = foundUser.id;
            } else {
                // 2️⃣ Create user in Supabase Auth
                const { data: authUser, error: authError } =
                    await supabaseAdmin.auth.admin.createUser({
                        email,
                        email_confirm: true,
                        user_metadata: { display_name: fullName },
                    });

                if (authError) throw authError;
                user_id = authUser.user.id;
            }

            // 4️⃣ Safe insert into user_information
            const { data, error } = await supabaseAdmin
                .from("user_information")
                .upsert(
                    {
                        user_id,
                        role,
                        tier: "Tier 1",
                        locations: locations || [],
                    },
                    { onConflict: "user_id" }
                )
                .select()
                .single();

            if (error) throw error;

            return res.status(201).json({ success: true, data });
        }


        if (req.method === "GET") {
            const { page = 1, limit = 10, role, search } = req.query;
            const offset = (page - 1) * limit;

            let query = supabaseAdmin
                .from("user_with_auth")
                .select("*", { count: "exact" })
                .range(offset, offset + limit - 1);

            if (role) query = query.eq("role", role);
            if (search) query = query.ilike("auth.email", `%${search}%`);

            const { data, count, error } = await query;
            if (error) throw error;

            return res.status(200).json({
                success: true,
                data,
                page: Number(page),
                limit: Number(limit),
                total: count,
            });
        }

        res.setHeader("Allow", ["POST", "GET"]);
        res.status(405).end(`Method ${req.method} Not Allowed`);
    } catch (err) {
        res.status(403).json({ success: false, error: err.message });
    }
}



