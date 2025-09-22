import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const { job_id } = req.query;
  if (!job_id) return res.status(400).json({ error: 'job_id required' });

  const { data: job, error } = await supabase.from('url_parse_jobs').select('*').eq('id', job_id).maybeSingle();
  if (error) return res.status(500).json({ error: error.message });
  if (!job) return res.status(404).json({ error: 'Job not found' });
  return res.status(200).json({ status: job.status, result: job.result, error: job.error });
}
