import axios from 'axios';
import * as cheerio from 'cheerio';
import { createClient } from '@supabase/supabase-js';
import https from 'https';
import { CREDIT_COSTS } from '../../config/credits.js';

// Supabase admin client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export async function handler(event, _context) {
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return { statusCode: 400, body: JSON.stringify({ error: 'Invalid JSON body' }) };
  }

  const { url, restaurant_id, user_id, job_id } = body;
  if (!url || !restaurant_id || !user_id) {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: 'url, restaurant_id and user_id required' }),
    };
  }

  console.log('BG parseRecipes – scraping URL', url);

  try {
    let response;
    try {
      response = await axios.get(url, { timeout: 15000 });
    } catch (err) {
      if (err.code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' || err.message?.includes('certificate')) {
        const agent = new https.Agent({ rejectUnauthorized: false });
        console.warn('Retrying with insecure TLS');
        response = await axios.get(url, { timeout: 15000, httpsAgent: agent });
      } else {
        throw err;
      }
    }

    // Parse HTML and extract text
    const $ = cheerio.load(response.data, { decodeEntities: true });
    $('script, style, nav, header, footer, noscript, iframe, svg, form, link, meta, aside, picture').remove();
    $('[aria-hidden="true"]').remove();

    // Attempt menu-specific selectors first
    const selectors = [
      '[class*="menu"]',
      '[id*="menu"]',
      '[class*="food"]',
      '[class*="dish"]',
      '[class*="item"]',
      'main',
      '.content',
      '#content',
    ];
    let menuText = '';
    for (const sel of selectors) {
      const txt = $(sel).text().trim();
      if (txt.length > 200) {
        menuText = txt; break;
      }
    }
    if (!menuText || menuText.length < 100) menuText = $('body').text().trim();
    menuText = menuText.replace(/\s+/g, ' ').replace(/\n+/g, '\n').trim();

    if (!menuText || menuText.length < 50) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Could not extract meaningful content from URL' }),
      };
    }

    console.log(`Extracted ${menuText.length} chars`);

    // Split into chunks with overlap
    const chunkSize = 6000;
    const overlap = 100;
    const chunks = [];
    for (let i = 0; i < menuText.length; i += chunkSize - overlap) {
      const chunk = menuText.slice(i, i + chunkSize);
      if (chunk.trim().length > 100) chunks.push(chunk);
    }
    console.log(`Processing ${chunks.length} chunks`);

    const systemPrompt = `You are a menu extraction expert. Extract ALL menu items from the provided restaurant website text and return them as a JSON array.\n\nEach item should have these fields:\n- name\n- category\n- description\n- price\n- ingredients (array)\n- sub-recipes (array)\n- allergens (array)\n- substitutions\n- wine/beer pairing\n\nReturn ONLY the JSON array.`;

    async function processChunk(chunk, idx) {
      console.log(`Chunk ${idx + 1}/${chunks.length}`);
      const aiRes = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gpt-3.5-turbo-0125',
          messages: [
            { role: 'system', content: systemPrompt },
            {
              role: 'user',
              content: `Extract ALL menu items from this restaurant website content (chunk ${idx + 1}/${chunks.length}):\n\n${chunk}`,
            },
          ],
          max_tokens: 4000,
          temperature: 0.3,
        }),
      });
      const data = await aiRes.json();
      if (!aiRes.ok) {
        console.error('OpenAI error', data.error?.message);
        return [];
      }
      const content = data.choices[0].message.content.trim();
      // naive JSON array extraction
      const match = content.match(/\[[\s\S]*\]/);
      if (!match) return [];
      try {
        return JSON.parse(match[0]);
      } catch {
        return [];
      }
    }

    const results = await Promise.all(chunks.map(processChunk));
    const allRecipes = results.flat();

    // deduplicate by name
    const unique = [];
    const seen = new Set();
    for (const r of allRecipes) {
      const n = (r.name || '').toLowerCase().trim();
      if (n && !seen.has(n)) { seen.add(n); unique.push(r); }
    }

    // Deduct credits but don’t fail if it errors
    try {
      await supabase.rpc('deduct_credits', { user_id_param: user_id, amount: CREDIT_COSTS.websiteUpload });
    } catch (e) {
      console.error('Credit deduction failed', e.message);
    }

    // Update job row if provided
    if (job_id) {
      const { error: updErr } = await supabase.from('url_parse_jobs').update({ status: 'done', result: unique }).eq('id', job_id);
      if (updErr) console.error('job update error', updErr.message);
    }
    return { statusCode: 200 };
  } catch (err) {
    console.error('BG parseRecipes error', err);
    if (job_id) {
      await supabase.from('url_parse_jobs').update({ status: 'error', error: err.message }).eq('id', job_id);
    }
    return { statusCode: 500 };
  }
}
