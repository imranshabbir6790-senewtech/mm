import fs from "fs";
import path from "path";
import { promisify } from "util";
import OpenAI from "openai";
import mammoth from "mammoth";
import axios from "axios";
import FormData from "form-data";
import { createClient } from "@supabase/supabase-js";
import { CREDIT_COSTS } from "../../../config/credits";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export const config = {
  api: {
    bodyParser: false,
  },
};

// Helper to parse multipart form data
async function parseForm(req) {
  const formidable = (await import("formidable")).default;
  return new Promise((resolve, reject) => {
    const form = formidable();
    form.parse(req, (err, fields, files) => {
      if (err) reject(err);
      else resolve({ fields, files });
    });
  });
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  // Parse multipart form data
  let fields, files;
  try {
    ({ fields, files } = await parseForm(req));
  } catch (err) {
    return res
      .status(400)
      .json({ error: "Upload error", details: err.message });
  }

  // Validate required fields
  const user_id = Array.isArray(fields.user_id)
    ? fields.user_id[0]
    : fields.user_id;
  const restaurant_id = Array.isArray(fields.restaurant_id)
    ? fields.restaurant_id[0]
    : fields.restaurant_id;

  if (!user_id || !restaurant_id) {
    return res
      .status(400)
      .json({ error: "user_id and restaurant_id are required" });
  }

  const uploadedFiles = Array.isArray(files.file)
    ? files.file
    : [files.file].filter(Boolean);
  if (uploadedFiles.length === 0) {
    return res.status(400).json({ error: "No files uploaded" });
  }

  const allMenuItems = [];

  // Fetch existing ingredients for the restaurant
  let existingIngredients = [];
  try {
    const { data, error } = await supabase
      .from("ingredients")
      .select("id, name")
      .eq("restaurant_id", restaurant_id);

    if (error) throw error;
    existingIngredients = data;
  } catch (err) {
    console.error("Error fetching ingredients:", err.message);
    return res
      .status(500)
      .json({ error: "Failed to fetch ingredients", details: err.message });
  }

  for (const file of uploadedFiles) {
    let text = "";
    let ext = "";

    if (file.originalFilename) {
      ext = file.originalFilename.split(".").pop().toLowerCase();
    } else if (file.mimetype === "application/pdf") {
      ext = "pdf";
    } else if (
      file.mimetype ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      ext = "docx";
    } else if (file.mimetype === "text/plain") {
      ext = "txt";
    }

    try {
      if (ext === "txt") {
        text = fs.readFileSync(file.filepath, "utf8");
      } else if (ext === "docx") {
        const dataBuffer = fs.readFileSync(file.filepath);
        const result = await mammoth.extractRawText({ buffer: dataBuffer });
        text = result.value;
      } else if (["pdf", "png", "jpg", "jpeg"].includes(ext)) {
        const formData = new FormData();
        formData.append(
          "file",
          fs.createReadStream(file.filepath),
          file.originalFilename || file.newFilename || "upload"
        );
        formData.append(
          "original_filename",
          file.originalFilename || file.newFilename || "upload"
        );

        try {
          const TEXTRACT_URL =
            process.env.TEXTRACT_SERVICE_URL ||
            process.env.NEXT_PUBLIC_TEXTRACT_URL ||
            "http://localhost:5002";
          console.log("TEXTRACT_URL resolved to:", TEXTRACT_URL);
          const response = await axios.post(
            `${TEXTRACT_URL}/extract`,
            formData,
            {
              headers: formData.getHeaders(),
              maxBodyLength: Infinity,
            }
          );
          if (response.data.error) throw new Error(response.data.error);
          text = response.data.text;
          if (!text) throw new Error("No text extracted from file");
        } catch (err) {
          throw new Error("Textract service failed: " + err.message);
        }
      } else {
        return res.status(400).json({
          error: "Unsupported file type. Upload .txt, .pdf, .docx, or image.",
        });
      }
    } catch (ex) {
      console.error("File extraction error:", ex);
      return res
        .status(400)
        .json({ error: "File extraction failed", details: ex.message });
    }

    // AI prompt to extract menu items
    const prompt = `You are a menu extraction expert. Extract all menu items from the following text and return them as a JSON array. 

Each item should have these exact fields:
- name: dish/drink name (string)
- description: dish description (string)
- price: price as number (not string)
- category: food category like "Starters", "Main Course", "Desserts", "Drinks" (string)
- ingredients: array of main ingredients (array of strings)
- sub_recipes: array of sub-components (array of strings, empty if none)
- allergens: array of allergens mentioned (array of strings, empty if none)
- substitutions: substitution options (string, empty if none)
- wine_beer_pairing: pairing suggestions (string, empty if none)

IMPORTANT: Extract EVERY menu item you can find. Return only the JSON array, no other text.

Text:
${text}`;

    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content:
              "You are a menu extraction expert that extracts structured menu data from unstructured text.",
          },
          { role: "user", content: prompt },
        ],
        temperature: 0.2,
        max_tokens: 4000,
      });

      const raw = completion.choices[0].message.content;
      let menuItems = [];

      try {
        menuItems = JSON.parse(raw);
      } catch (e) {
        const match =
          raw.match(/```json\s*([\s\S]*?)```/i) ||
          raw.match(/```\s*([\s\S]*?)```/i);
        if (match) {
          try {
            menuItems = JSON.parse(match[1]);
          } catch (inner) {
            console.error(
              "AI response is not valid JSON (even after extracting from code block)",
              raw
            );
            continue;
          }
        } else {
          console.error("AI response is not valid JSON", raw);
          continue;
        }
      }

      if (Array.isArray(menuItems)) {
        // Process ingredients for all menu items
        for (const item of menuItems) {
          const ingredientIds = [];
          if (Array.isArray(item.ingredients) && item.ingredients.length > 0) {
            for (const ingredientName of item.ingredients) {
              // Normalize ingredient name for comparison
              const normalizedName = ingredientName.trim().toLowerCase();

              // Check if ingredient exists
              const existingIngredient = existingIngredients.find(
                (ing) => ing.name.toLowerCase() === normalizedName
              );

              if (existingIngredient) {
                ingredientIds.push(existingIngredient.id);
              } else {
                // Insert new ingredient
                const { data: newIngredient, error } = await supabase
                  .from("ingredients")
                  .insert({
                    name: ingredientName,
                    restaurant_id: restaurant_id,
                    user_id: user_id,
                    allergens: item.allergens || [],
                    notes: "",
                  })
                  .select("id")
                  .single();

                if (error) {
                  console.error("Error inserting ingredient:", error.message);
                  continue;
                }

                ingredientIds.push(newIngredient.id);
                existingIngredients.push({
                  id: newIngredient.id,
                  name: ingredientName,
                });
              }
            }
          }

          // Format menu item with ingredient IDs
          allMenuItems.push({
            name: item.name || "",
            description: item.description || "",
            price: parseFloat(item.price) || 0,
            category: item.category || "",
            ingredients: Array.isArray(item.ingredients)
              ? item.ingredients
              : [],
            sub_recipes: Array.isArray(item.sub_recipes)
              ? item.sub_recipes
              : [],
            allergens: Array.isArray(item.allergens) ? item.allergens : [],
            substitutions: item.substitutions || "",
            wine_beer_pairing: item.wine_beer_pairing || "",
            ingredient_ids: ingredientIds,
          });
        }
      }
    } catch (e) {
      console.error("AI parsing failed:", e.message);
      return res
        .status(500)
        .json({ error: "AI parsing failed", details: e.message });
    }
  }

  // Deduct credits for file upload
  try {
    await supabase.rpc("deduct_credits", {
      user_id_param: user_id,
      amount: CREDIT_COSTS.fileUpload * uploadedFiles.length,
    });
  } catch (creditErr) {
    console.error("Credit deduction failed:", creditErr.message);
  }

  // Return response
  return res.status(200).json({
    message: "Menu processed successfully",
    menuItems: allMenuItems,
  });
}
