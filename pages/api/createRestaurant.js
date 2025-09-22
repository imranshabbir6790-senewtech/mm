import { createClient } from '@supabase/supabase-js';

// Create admin client to bypass RLS
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }
);

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  
  const { name, email, city, street, country, identifier, user_id } = req.body;
  
  // Validate required fields are not empty or whitespace-only
  if (!identifier || !user_id) {
    return res.status(400).json({ error: 'Missing required identifiers' });
  }
  
  const requiredFields = { name, street, city, country };
  const emptyFields = Object.entries(requiredFields).filter(([key, value]) => {
    return !value || typeof value !== 'string' || value.trim().length === 0;
  });
  
  if (emptyFields.length > 0) {
    const fieldNames = emptyFields.map(([key]) => key).join(', ');
    return res.status(400).json({ error: `Required fields cannot be empty: ${fieldNames}` });
  }
  
  // Trim all string values before saving
  const trimmedData = {
    id: identifier,
    name: name.trim(),
    email: email ? email.trim() : null,
    street: street.trim(),
    city: city.trim(),
    country: country.trim(),
    owner_id: user_id
  };
  
  const { error } = await supabaseAdmin.from('restaurants').insert([trimmedData]);
  if (error) {
    return res.status(500).json({ error: error.message });
  }
  res.status(200).json({ ok: true });
}
