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
const COLL_ID = "artist_profile";

async function addAttribute() {
  console.log("Adding show_upcoming_shows boolean to artist_profile...");
  try {
    await databases.createBooleanAttribute(
      DB_ID,
      COLL_ID,
      "show_upcoming_shows",
      false, // required
      false  // default
    );
    console.log("✅ Successfully created 'show_upcoming_shows' boolean attribute.");
  } catch (err) {
    if (err.code === 409) {
      console.log("⚠️ Attribute 'show_upcoming_shows' already exists.");
    } else {
      console.error("❌ Failed to create attribute:", err.message);
    }
  }
}

addAttribute();
