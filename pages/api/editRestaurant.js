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
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  
  const { id, name, email, street, city, country } = req.body;
  
  // Validate required fields are not empty or whitespace-only
  if (!id) return res.status(400).json({ error: 'Restaurant ID is required' });
  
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
    name: name.trim(),
    email: email ? email.trim() : null,
    street: street.trim(),
    city: city.trim(),
    country: country.trim()
  };
  
  const { error } = await supabaseAdmin
    .from('restaurants')
    .update(trimmedData)
    .eq('id', id);
    
  if (error) return res.status(500).json({ error: error.message });
  res.status(200).json({ ok: true });
}
