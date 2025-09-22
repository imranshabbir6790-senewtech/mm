import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { url, restaurant_id, user_id: bodyUserId } = req.body || {};
  if (!url || !restaurant_id) return res.status(400).json({ error: 'url and restaurant_id required' });

  let userId = bodyUserId;
  if (!userId) {
    // Fallback: try to get user from Authorization header if present
    const { data: { user } } = await supabase.auth.getUser(req.headers.authorization?.replace('Bearer ', ''));
    if (user) userId = user.id;
  }
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  // Insert job row
  const { data: job, error: insertErr } = await supabase.from('url_parse_jobs').insert({
    user_id: userId,
    restaurant_id,
    url,
    status: 'processing',
  }).select().single();

  if (insertErr) return res.status(500).json({ error: insertErr.message });

  // Fire background function (fire-and-forget)
  try {
    await fetch(`${req.headers.origin}/.netlify/functions/parseRecipes-background`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, restaurant_id, user_id: userId, job_id: job.id }),
    });
  } catch (e) {
    // Still return job id; background function may still run when deployed
    console.error('Trigger background failed', e);
  }

  return res.status(200).json({ job_id: job.id });
}
