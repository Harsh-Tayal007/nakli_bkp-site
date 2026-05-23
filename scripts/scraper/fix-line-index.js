/**
 * fix-line-index.js — Create line_index integer attribute in lyric_annotations collection
 * Run: node scripts/scraper/fix-line-index.js
 */
import { Client, Databases } from "node-appwrite";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const client = new Client()
  .setEndpoint(process.env.VITE_APPWRITE_ENDPOINT)
  .setProject(process.env.VITE_APPWRITE_PROJECT_ID)
  .setKey(process.env.APPWRITE_API_KEY);

const databases = new Databases(client);
const DB_ID = process.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";

async function fix() {
  console.log("Creating 'line_index' attribute in 'lyric_annotations' collection...\n");
  try {
    await databases.createIntegerAttribute(
      DB_ID,
      "lyric_annotations",
      "line_index",
      true, // required: true
      0,    // min
      999999, // max
      null // default (must be null for required attributes)
    );
    console.log("✅ Successfully created 'line_index' attribute!");
  } catch (err) {
    if (err.code === 409) {
      console.log("⚠️ Attribute 'line_index' already exists.");
    } else {
      console.error("❌ Failed to create attribute:", err.message);
    }
  }
}

fix();
