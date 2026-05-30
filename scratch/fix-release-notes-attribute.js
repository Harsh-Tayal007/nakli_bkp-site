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

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function run() {
  try {
    console.log("🔍 Inspecting Appwrite collection 'apk_releases' attributes...");
    
    const collection = await api(`/databases/${DATABASE_ID}/collections/apk_releases`);
    const releaseNotesAttr = collection.attributes.find(attr => attr.key === "releaseNotes");
    
    if (releaseNotesAttr) {
      console.log(`ℹ️ Found releaseNotes attribute: type=${releaseNotesAttr.type}, size=${releaseNotesAttr.size}, status=${releaseNotesAttr.status}`);
      
      if (releaseNotesAttr.size < 5000) {
        console.log(`⚠️ Size is ${releaseNotesAttr.size}, which is too small (requires 5000). Deleting old attribute...`);
        try {
          await api(`/databases/${DATABASE_ID}/collections/apk_releases/attributes/releaseNotes`, "DELETE");
          console.log("✅ Delete request submitted.");
          
          // Wait for delete to propagate
          console.log("⏳ Waiting for deletion to complete...");
          while (true) {
            const coll = await api(`/databases/${DATABASE_ID}/collections/apk_releases`);
            const found = coll.attributes.find(attr => attr.key === "releaseNotes");
            if (!found) break;
            console.log("   └─ Attribute still deleting...");
            await sleep(2000);
          }
          console.log("✅ Attribute successfully deleted.");
        } catch (delErr) {
          console.error("❌ Failed to delete attribute:", delErr.message);
          return;
        }
      } else {
        console.log("✅ Attribute size is already sufficient (>= 5000). No recreation needed.");
        return;
      }
    } else {
      console.log("ℹ️ releaseNotes attribute not found. Will create it fresh.");
    }
    
    // Create attribute fresh
    console.log("➕ Creating string attribute 'releaseNotes' with size 5000...");
    await api(`/databases/${DATABASE_ID}/collections/apk_releases/attributes/string`, "POST", {
      key: "releaseNotes",
      size: 5000,
      required: false
    });
    console.log("✅ Attribute creation request submitted.");
    
    // Wait for attribute to become active
    console.log("⏳ Waiting for attribute to become active...");
    while (true) {
      const coll = await api(`/databases/${DATABASE_ID}/collections/apk_releases`);
      const found = coll.attributes.find(attr => attr.key === "releaseNotes");
      if (found && found.status === "available") break;
      console.log(`   └─ Status: ${found ? found.status : "pending..."}`);
      await sleep(2000);
    }
    
    console.log("🎉 Successfully fixed releaseNotes attribute to size 5000!");
  } catch (err) {
    console.error("❌ Script crashed:", err.message);
  }
}

run();
