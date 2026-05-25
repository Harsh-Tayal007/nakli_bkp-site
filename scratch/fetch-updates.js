import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadEnv() {
  const envPath = path.resolve(__dirname, "../.env");
  if (!fs.existsSync(envPath)) {
    console.error("❌ .env file not found.");
    process.exit(1);
  }
  
  const envContent = fs.readFileSync(envPath, "utf-8");
  const env = {};
  envContent.split("\n").forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#")) {
      const parts = trimmed.split("=");
      if (parts.length >= 2) {
        const key = parts[0].trim();
        let val = parts.slice(1).join("=").trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.substring(1, val.length - 1);
        }
        env[key] = val;
      }
    }
  });
  return env;
}

const env = loadEnv();
const ENDPOINT = env.VITE_APPWRITE_ENDPOINT || "https://cloud.appwrite.io/v1";
const PROJECT_ID = env.VITE_APPWRITE_PROJECT_ID;
const API_KEY = env.APPWRITE_API_KEY;
const DATABASE_ID = "nakli_bkp_db";
const COLLECTION_ID = "update_logs";

async function run() {
  const url = `${ENDPOINT}/databases/${DATABASE_ID}/collections/${COLLECTION_ID}/documents`;
  const response = await fetch(url, {
    headers: {
      "X-Appwrite-Project": PROJECT_ID,
      "X-Appwrite-Key": API_KEY,
    }
  });
  const data = await response.json();
  if (!response.ok) {
    console.error("Error:", data);
    return;
  }
  
  console.log("--- DOCUMENTS ---");
  data.documents.forEach(doc => {
    console.log({
      id: doc.$id,
      title: doc.title,
      version: doc.version,
      pinned: doc.pinned,
      isPublished: doc.isPublished,
      publishedAt: doc.publishedAt,
      created_at: doc.created_at,
      $createdAt: doc.$createdAt,
    });
  });
}

run();
