// /pages/api/uploadIngredients/index.js
import fs from "fs";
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

// Deduplicate ingredients by name
function dedupeIngredients(ingredients) {
  const seen = new Set();
  return ingredients.filter((ing) => {
    const key = ing.name.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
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

  const allRecipes = [];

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
        // Use textract microservice for PDFs and images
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

    // Improved AI prompt for table extraction
    const prompt = `You are a recipe extraction expert. Extract all recipes from the following text and return them as a JSON array.

The text may contain tables with these columns: ID, Name, Ingredients, Allergens, Notes.

Each recipe must have these exact fields:
- recipeName: name of the recipe (string)
- ingredients: array of ingredient objects, each with:
  - name (string)
  - ingredients: always an empty array (no sub-ingredients in this format)
  - allergens: always an empty array (allergens are at recipe level)
  - notes: always an empty string (notes are at recipe level)
- allergens: array of allergens mentioned for the recipe (empty if none)
- notes: general recipe notes that apply to the whole recipe (string, empty if none)

Rules:
- For ingredients: Split comma-separated lists into individual ingredients
- For allergens: Split comma-separated lists into individual allergens
- Do NOT invent allergens. Only include them if explicitly mentioned in the text.
- Do NOT duplicate ingredients. Keep each unique only once per recipe.
- Notes tied to the recipe overall go in "notes", not inside individual ingredients.
- Return only the JSON array, no extra text.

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
              "You are a recipe extraction expert that extracts structured recipe data from tables and unstructured text.",
          },
          { role: "user", content: prompt },
        ],
        temperature: 0,
        max_tokens: 4000,
      });

      const raw = completion.choices[0].message.content;
      let recipes = [];

      try {
        recipes = JSON.parse(raw);
      } catch (e) {
        // Try to extract JSON from markdown code block
        const match = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
        if (match) {
          try {
            recipes = JSON.parse(match[1]);
          } catch (inner) {
            console.error("AI response invalid JSON (after code block)", raw);
            continue;
          }
        } else {
          console.error("AI response invalid JSON", raw);
          continue;
        }
      }

      if (Array.isArray(recipes)) {
        const formattedRecipes = recipes.map((recipe) => ({
          recipeName: recipe.recipeName || "",
          ingredients: dedupeIngredients(
            Array.isArray(recipe.ingredients) ? recipe.ingredients : []
          ).map((ing) => ing.name),
          allergens: Array.isArray(recipe.allergens) ? recipe.allergens : [],
          notes: recipe.notes || "",
        }));
        allRecipes.push(...formattedRecipes);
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
    message: "Recipes processed successfully",
    recipes: allRecipes,
  });
}
