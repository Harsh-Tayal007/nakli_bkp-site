import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Simple parser for .env file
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
const DATABASE_ID = env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";

if (!PROJECT_ID || !API_KEY) {
  console.error("❌ Appwrite credentials missing in .env file.");
  process.exit(1);
}

const headers = {
  "Content-Type": "application/json",
  "X-Appwrite-Project": PROJECT_ID,
  "X-Appwrite-Key": API_KEY,
};

async function api(path, method = "GET", body = null) {
  const url = `${ENDPOINT}${path}`;
  const options = { method, headers };
  if (body) options.body = JSON.stringify(body);
  const response = await fetch(url, options);
  
  let data = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }
  
  if (!response.ok) {
    throw new Error((data && data.message) || `HTTP ${response.status}`);
  }
  return data;
}

async function run() {
  try {
    console.log("🚀 Starting Update Logs Migration Script...");
    
    // Fetch all logs
    const response = await api(`/databases/${DATABASE_ID}/collections/update_logs/documents?limit=100`);
    const documents = response.documents || [];
    
    console.log(`🔍 Found ${documents.length} update logs in database.`);
    
    let migratedCount = 0;
    for (const doc of documents) {
      if (!doc.type) {
        console.log(`➡️ Migrating document '${doc.title}' (ID: ${doc.$id}) to type="site"...`);
        
        await api(`/databases/${DATABASE_ID}/collections/update_logs/documents/${doc.$id}`, "PATCH", {
          data: {
            type: "site"
          }
        });
        
        migratedCount++;
      } else {
        console.log(`✅ Document '${doc.title}' already has type="${doc.type}".`);
      }
    }
    
    console.log(`\n🎉 Migration completed. Updated ${migratedCount} documents!`);
  } catch (err) {
    console.error("❌ Migration failed:", err.message);
  }
}

run();
