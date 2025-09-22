// Required dependencies:
// npm install pdf-parse mammoth
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import OpenAI from 'openai';
import mammoth from 'mammoth';
import axios from 'axios';
import FormData from 'form-data';
import * as cheerio from 'cheerio';
import { createClient } from '@supabase/supabase-js';
import { CREDIT_COSTS } from '../../config/credits';

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

export const config = {
  api: {
    bodyParser: false,
  },
};

// Helper to parse multipart form data
async function parseForm(req) {
  const formidable = (await import('formidable')).default;
  return new Promise((resolve, reject) => {
    const form = formidable();
    form.parse(req, (err, fields, files) => {
      if (err) reject(err);
      else resolve({ fields, files });
    });
  });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  // Debug: check if env variable is loaded
  console.log('Loaded OpenAI key:', process.env.OPENAI_API_KEY ? 'YES' : 'NO');

  // Handle URL parsing
  if (req.headers['content-type']?.includes('application/json')) {
    let body;
    try {
      // Parse JSON body manually
      const chunks = [];
      for await (const chunk of req) {
        chunks.push(chunk);
      }
      body = JSON.parse(Buffer.concat(chunks).toString());
    } catch (error) {
      return res.status(400).json({ error: 'Invalid JSON body' });
    }
    
    // Only support texts array here; URL scraping moved to background function
    if (!Array.isArray(body.texts)) {
      return res.status(400).json({ error: 'URL parsing moved to /api/startUrlParse background job' });
    }
    // New branch: direct texts array (after client-side textract)
    if (Array.isArray(body.texts)) {
      const { texts, restaurant_id, user_id } = body;
      if (!texts || !Array.isArray(texts) || texts.length === 0 || !restaurant_id || !user_id) {
        return res.status(400).json({ error: 'texts array, restaurant_id and user_id required' });
      }
      const allRecipes = [];
      const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
      for (const text of texts) {
        const prompt = `You are a chef assistant. Extract all recipes or menu items from the following text. For each, return a JSON object with these fields: Category, Name, Description, Price, Ingredients, Sub-Recipes, Allergens, Substitutions, Wine/Beer Pairing. If a field is missing, use an empty string or empty array. If the text is a menu, treat each dish as a recipe. If no recipes or menu items are found, return an empty array. Output a JSON array and nothing else.\n\nText:\n${text}`;
        try {
          const completion = await openai.chat.completions.create({
            model: 'gpt-3.5-turbo',
            messages: [
              { role: 'system', content: 'You are a chef assistant that extracts structured recipe data from unstructured text.' },
              { role: 'user', content: prompt },
            ],
            temperature: 0.2,
            max_tokens: 2000,
          });
          const raw = completion.choices[0].message.content;
          let recipes = [];
          try {
            recipes = JSON.parse(raw);
          } catch (e) {
            const match = raw.match(/```json\s*([\s\S]*?)```/i) || raw.match(/```\s*([\s\S]*?)```/i);
            if (match) {
              try { recipes = JSON.parse(match[1]); } catch {}
            }
          }
          if (Array.isArray(recipes)) allRecipes.push(...recipes);
        } catch (e) {
          console.error('AI parse error:', e);
        }
      }
      // deduct credits
      await supabase.rpc('deduct_credits', { user_id_param: user_id, amount: CREDIT_COSTS.fileUpload * texts.length });
      return res.status(200).json({ recipes: allRecipes, source: 'texts' });
    }

    const { url, restaurant_id, user_id } = body;
    if (!url || !restaurant_id || !user_id) {
      return res.status(400).json({ error: 'URL, restaurant_id, and user_id required' });
    }

    try {
      // Scrape the website
      const response = await axios.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        },
        timeout: 10000,
        httpsAgent: new (require('https').Agent)({
          rejectUnauthorized: false
        })
      });

      // Parse HTML and extract text
      const $ = cheerio.load(response.data, { decodeEntities: true });
      
      // Remove irrelevant elements
      $('script, style, nav, header, footer, noscript, iframe, svg, form, link, meta, aside, picture').remove();
      // Remove hidden elements
      $('[aria-hidden="true"]').remove();
      
      // Try to find menu-specific content
      let menuText = '';
      const menuSelectors = [
        '[class*="menu"]',
        '[id*="menu"]',
        '[class*="food"]',
        '[class*="dish"]',
        '[class*="item"]',
        'main',
        '.content',
        '#content'
      ];

      for (const selector of menuSelectors) {
        const elements = $(selector);
        if (elements.length > 0) {
          menuText = elements.text().trim();
          if (menuText.length > 200) break; // Found substantial content
        }
      }

      // Fallback to body text if no menu-specific content found
      if (!menuText || menuText.length < 100) {
        menuText = $('body').text().trim();
      }

      // Clean up the text
      menuText = menuText
        .replace(/\s+/g, ' ')
        .replace(/\n+/g, '\n')
        .trim();

      if (!menuText || menuText.length < 50) {
        return res.status(400).json({ error: 'Could not extract meaningful content from URL' });
      }

      console.log(`Extracted ${menuText.length} characters from URL`);

      // Split text into chunks with overlap
      const chunkSize = 6000;
      const overlap = 100;
      const chunks = [];
      
      for (let i = 0; i < menuText.length; i += chunkSize - overlap) {
        const chunk = menuText.slice(i, i + chunkSize);
        if (chunk.trim().length > 100) { // Only process meaningful chunks
          chunks.push(chunk);
        }
      }

      console.log(`Processing ${chunks.length} chunks`);

      // Process all chunks in parallel
      const systemPrompt = `You are a menu extraction expert. Extract ALL menu items from the provided restaurant website text and return them as a JSON array. 

Each item should have these fields:
- name: dish/drink name
- category: food category (appetizer, main, dessert, etc.)
- description: dish description
- price: price as string (include currency symbol if present)
- ingredients: array of main ingredients
- sub-recipes: array of sub-components (empty if none)
- allergens: array of allergens mentioned (empty if none)
- substitutions: string of substitution options (empty if none)
- wine/beer pairing: pairing suggestions (empty if none)

IMPORTANT: Extract EVERY menu item you can find, not just a few examples. Include appetizers, mains, desserts, drinks, etc. Return only the JSON array, no other text.`;

      const processChunk = async (chunk, i) => {
        try {
          console.log(`Processing chunk ${i + 1}/${chunks.length}`);
          
          const aiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: 'gpt-4o',
              messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: `Extract ALL menu items from this restaurant website content (chunk ${i + 1}/${chunks.length}):\n\n${chunk}` }
              ],
              max_tokens: 4000,
              temperature: 0.3,
            }),
          });

          const aiData = await aiResponse.json();
          if (!aiResponse.ok) {
            console.error(`Chunk ${i + 1} failed:`, aiData.error?.message);
            return [];
          }

          try {
            const content = aiData.choices[0].message.content.trim();
            let chunkRecipes = [];

            // Try multiple parsing strategies
            const parseStrategies = [
              // Strategy 1: Direct parse
              () => JSON.parse(content),
              
              // Strategy 2: Extract JSON array
              () => {
                const jsonMatch = content.match(/\[[\s\S]*\]/);
                return jsonMatch ? JSON.parse(jsonMatch[0]) : null;
              },
              
              // Strategy 3: Fix common JSON issues and parse
              () => {
                let fixed = content
                  .replace(/```json\s*/, '') // Remove markdown
                  .replace(/```\s*$/, '')
                  .replace(/,\s*[}\]]/g, '$1') // Remove trailing commas
                  .replace(/([{,]\s*)(\w+):/g, '$1"$2":') // Quote unquoted keys
                  .trim();
                
                const jsonMatch = fixed.match(/\[[\s\S]*\]/);
                return jsonMatch ? JSON.parse(jsonMatch[0]) : JSON.parse(fixed);
              },
              
              // Strategy 4: Extract multiple objects and wrap in array
              () => {
                const objects = content.match(/\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g);
                if (objects && objects.length > 0) {
                  const validObjects = objects.map(obj => {
                    try {
                      return JSON.parse(obj);
                    } catch {
                      return null;
                    }
                  }).filter(Boolean);
                  return validObjects.length > 0 ? validObjects : null;
                }
                return null;
              }
            ];

            // Try each strategy until one works
            for (let strategyIndex = 0; strategyIndex < parseStrategies.length; strategyIndex++) {
              try {
                const result = parseStrategies[strategyIndex]();
                if (result && Array.isArray(result)) {
                  chunkRecipes = result;
                  console.log(`Chunk ${i + 1} parsed with strategy ${strategyIndex + 1}`);
                  break;
                }
              } catch (strategyError) {
                console.log(`Chunk ${i + 1} strategy ${strategyIndex + 1} failed:`, strategyError.message);
                continue;
              }
            }

            // If all strategies failed, log the content for debugging
            if (chunkRecipes.length === 0) {
              console.log(`All parsing strategies failed for chunk ${i + 1}. Content:`, content.slice(0, 500));
            }
            
            if (Array.isArray(chunkRecipes)) {
              console.log(`Chunk ${i + 1} extracted ${chunkRecipes.length} recipes`);
              return chunkRecipes;
            }
            return [];
          } catch (parseError) {
            console.error(`JSON parse error for chunk ${i + 1}:`, parseError);
            return [];
          }
        } catch (error) {
          console.error(`Error processing chunk ${i + 1}:`, error);
          return [];
        }
      };

      // Run all chunk requests in parallel
      const results = await Promise.all(chunks.map((chunk, i) => processChunk(chunk, i)));
      const allRecipes = results.flat();

      // Remove duplicates based on name (case-insensitive)
      const uniqueRecipes = [];
      const seenNames = new Set();
      
      for (const recipe of allRecipes) {
        const normalizedName = (recipe.name || '').toLowerCase().trim();
        if (normalizedName && !seenNames.has(normalizedName)) {
          seenNames.add(normalizedName);
          uniqueRecipes.push(recipe);
        }
      }

      console.log(`Total recipes extracted: ${allRecipes.length}, unique: ${uniqueRecipes.length}`);
      const recipes = uniqueRecipes;

      // Deduct credits for website scrape (ignore failure)
      try {
        await supabase.rpc('deduct_credits', { user_id_param: user_id, amount: CREDIT_COSTS.websiteUpload });
      } catch (creditErr) {
        console.error('Credit deduction failed:', creditErr.message);
      }
      return res.status(200).json({ recipes, source: 'url', url });
    } catch (error) {
      console.error('URL parsing error:', error);
      return res.status(500).json({ 
        error: error.message.includes('timeout') 
          ? 'Website took too long to respond' 
          : 'Failed to parse URL: ' + error.message 
      });
    }
  }

  // Parse multipart form data
  let fields, files;
  let user_id_upload = null;
  try {
    ({ fields, files } = await parseForm(req));
  } catch (err) {
    return res.status(400).json({ error: 'Upload error', details: err.message });
  }

  const uploadedFiles = Array.isArray(files.file) ? files.file : [files.file].filter(Boolean);
  if (uploadedFiles.length === 0) return res.status(400).json({ error: 'No files uploaded' });

  // Get user_id from fields
  if (fields && fields.user_id) {
    user_id_upload = fields.user_id;
  }

  const allRecipes = [];

  for (const file of uploadedFiles) {
    let text = '';
    let ext = '';
    if (file.originalFilename) {
      ext = file.originalFilename.split('.').pop().toLowerCase();
    } else if (file.mimetype === 'application/pdf') {
      ext = 'pdf';
    } else if (file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      ext = 'docx';
    } else if (file.mimetype === 'text/plain') {
      ext = 'txt';
    }

    try {
      if (ext === 'txt') {
        text = fs.readFileSync(file.filepath, 'utf8');
      } else if (ext === 'docx') {
        const dataBuffer = fs.readFileSync(file.filepath);
        const result = await mammoth.extractRawText({ buffer: dataBuffer });
        text = result.value;
      } else if (['pdf', 'png', 'jpg', 'jpeg'].includes(ext)) {
        // Use textract microservice for PDFs and images
        const formData = new FormData();
        formData.append('file', fs.createReadStream(file.filepath), file.originalFilename || file.newFilename || 'upload');
        formData.append('original_filename', file.originalFilename || file.newFilename || 'upload');
        try {
          const TEXTRACT_URL = process.env.TEXTRACT_SERVICE_URL || process.env.NEXT_PUBLIC_TEXTRACT_URL || 'http://localhost:5002';
          console.log('TEXTRACT_URL resolved to:', TEXTRACT_URL);
          const response = await axios.post(`${TEXTRACT_URL}/extract`, formData, {
            headers: formData.getHeaders(),
            maxBodyLength: Infinity,
          });
          if (response.data.error) throw new Error(response.data.error);
          text = response.data.text;
          if (!text) throw new Error('No text extracted from file');
        } catch (err) {
          throw new Error('Textract service failed: ' + err.message);
        }
      } else {
        return res.status(400).json({ error: 'Unsupported file type. Upload .txt, .pdf, .docx, or image.' });
      }
    } catch (ex) {
      console.error('File extraction error:', ex);
      return res.status(400).json({ error: 'File extraction failed', details: ex.message });
    }

    // Compose the AI prompt
    const prompt = `You are a chef assistant. Extract all recipes or menu items from the following text. For each, return a JSON object with these fields: Category, Name, Description, Price, Ingredients, Sub-Recipes, Allergens, Substitutions, Wine/Beer Pairing. If a field is missing, use an empty string or empty array. If the text is a menu, treat each dish as a recipe. If no recipes or menu items are found, return an empty array. Output a JSON array and nothing else.\n\nText:\n${text}`;

    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    try {
      const completion = await openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          { role: 'system', content: 'You are a chef assistant that extracts structured recipe data from unstructured text.' },
          { role: 'user', content: prompt },
        ],
        temperature: 0.2,
        max_tokens: 2000,
      });
      const raw = completion.choices[0].message.content;
      let recipes = [];
      try {
        recipes = JSON.parse(raw);
      } catch (e) {
        // Try to extract JSON from markdown code block
        const match = raw.match(/```json\s*([\s\S]*?)```/i) || raw.match(/```\s*([\s\S]*?)```/i);
        if (match) {
          try {
            recipes = JSON.parse(match[1]);
          } catch (inner) {
            return res.status(400).json({ error: 'AI response is not valid JSON (even after extracting from code block)', raw, extractedText: text });
          }
        } else {
          return res.status(400).json({ error: 'AI response is not valid JSON', raw, extractedText: text });
        }
      }
      allRecipes.push(...recipes);
    } catch (e) {
      res.status(500).json({ error: 'AI parsing failed', details: e.message });
    }
  }

  // Return combined recipes list
  // Deduct credits for file upload (1 per file)
  if (user_id_upload) {
    await supabase.rpc('deduct_credits', { user_id_param: user_id_upload, amount: CREDIT_COSTS.fileUpload * uploadedFiles.length });
  }
  return res.status(200).json({ recipes: allRecipes, source: 'file' });
}
