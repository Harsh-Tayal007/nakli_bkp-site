import { Client, Databases } from "node-appwrite";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const client = new Client()
  .setEndpoint(process.env.VITE_APPWRITE_ENDPOINT || "https://sfo.cloud.appwrite.io/v1")
  .setProject(process.env.VITE_APPWRITE_PROJECT_ID)
  .setKey(process.env.APPWRITE_API_KEY);

const databases = new Databases(client);
const DB_ID = process.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";

async function addAttribute() {
  console.log("Adding 'artist_credit_link' attribute to 'artworks' collection...\n");
  try {
    await databases.createStringAttribute(
      DB_ID,
      "artworks",
      "artist_credit_link",
      1000,
      false,
      "",
      false
    );
    console.log("✅ Successfully created 'artist_credit_link' attribute!");
  } catch (err) {
    if (err.code === 409) {
      console.log("⚠️ Attribute 'artist_credit_link' already exists!");
    } else {
      console.error("❌ Failed to create attribute:", err.message);
    }
  }
}

addAttribute();
