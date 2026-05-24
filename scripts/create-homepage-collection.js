import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Simple parser for .env file
function loadEnv() {
  const envPath = path.resolve(__dirname, "../.env");
  if (!fs.existsSync(envPath)) {
    console.error("❌ .env file not found at the root.");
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
const COLLECTION_ID = "homepage_config";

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
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || `HTTP ${response.status}`);
  }
  return data;
}

const sleep = (ms) => new Promise((resolve) => resolve(setTimeout(resolve, ms)));

async function waitAttributesActive(collectionId) {
  console.log(`⏳ Waiting for attributes in collection '${collectionId}' to become active...`);
  while (true) {
    const coll = await api(`/databases/${DATABASE_ID}/collections/${collectionId}`);
    const pending = coll.attributes.filter(attr => attr.status !== "available");
    if (pending.length === 0) break;
    console.log(`   └─ Still processing ${pending.length} attribute(s)...`);
    await sleep(2000);
  }
}

async function run() {
  try {
    console.log(`🤖 Creating Collection 'homepage_config'...`);
    try {
      await api(`/databases/${DATABASE_ID}/collections`, "POST", {
        collectionId: COLLECTION_ID,
        name: "Homepage Config",
        permissions: ["read(\"any\")", "write(\"users\")"],
      });
      console.log(`✅ Collection '${COLLECTION_ID}' created.`);
    } catch (error) {
      if (error.message.includes("already exists")) {
        console.log(`   └─ Collection '${COLLECTION_ID}' already exists. Continuing...`);
      } else {
        throw error;
      }
    }

    // Add string attribute 'config' of size 9999
    try {
      await api(`/databases/${DATABASE_ID}/collections/${COLLECTION_ID}/attributes/string`, "POST", {
        key: "config",
        size: 9999,
        required: true,
      });
      console.log(`   └─ Attribute 'config' added.`);
    } catch (error) {
      if (!error.message.includes("already exists")) {
        console.error(`   ❌ Failed to add attribute 'config':`, error.message);
      }
    }

    await waitAttributesActive(COLLECTION_ID);
    console.log("✅ Collection homepage_config is fully initialized and active!");
  } catch (err) {
    console.error("❌ Failed to initialize homepage config collection:", err.message);
  }
}

run();
