/**
 * add-edited-attribute.js — Add is_edited boolean attribute to artworks collection
 * Run: node scripts/scraper/add-edited-attribute.js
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

async function addAttribute() {
  console.log("Adding 'is_edited' attribute to 'artworks' collection...\n");
  try {
    await databases.createBooleanAttribute(
      DB_ID,
      "artworks",
      "is_edited",
      false, // required: false
      false  // default: false
    );
    console.log("✅ Successfully created 'is_edited' attribute!");
    console.log("Please wait 15-30 seconds for Appwrite to apply the index modifications.");
  } catch (err) {
    if (err.code === 409) {
      console.log("⚠️ Attribute 'is_edited' already exists!");
    } else {
      console.error("❌ Failed to create attribute:", err.message);
    }
  }
}

addAttribute();
