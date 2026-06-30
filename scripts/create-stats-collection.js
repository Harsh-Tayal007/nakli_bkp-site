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
const COLLECTION_ID = "operation_stats";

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

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitAttributesActive() {
  console.log(`⏳ Waiting for attributes in collection '${COLLECTION_ID}' to become active...`);
  while (true) {
    const coll = await api(`/databases/${DATABASE_ID}/collections/${COLLECTION_ID}`);
    const pending = coll.attributes.filter(attr => attr.status !== "available");
    if (pending.length === 0) break;
    console.log(`   └─ Still processing ${pending.length} attribute(s)...`);
    await sleep(2000);
  }
}

async function createCollection(collectionId, name, permissions = []) {
  try {
    console.log(`🤖 Creating Collection '${name}' (${collectionId})...`);
    await api(`/databases/${DATABASE_ID}/collections`, "POST", {
      collectionId,
      name,
      permissions,
    });
    console.log(`✅ Collection '${collectionId}' created.`);
  } catch (error) {
    if (error.message.includes("already exists")) {
      console.log(`   └─ Collection '${collectionId}' already exists. Updating permissions...`);
      await api(`/databases/${DATABASE_ID}/collections/${collectionId}`, "PUT", {
        name,
        permissions,
      });
      console.log(`   └─ Permissions updated successfully.`);
    } else {
      throw error;
    }
  }
}

async function createStringAttribute(key, size, required = false) {
  try {
    await api(`/databases/${DATABASE_ID}/collections/${COLLECTION_ID}/attributes/string`, "POST", {
      key,
      size,
      required,
    });
    console.log(`   └─ Attribute String: '${key}' added.`);
  } catch (error) {
    if (error.message.includes("already exists")) return;
    console.error(`   ❌ Failed to add string attribute '${key}':`, error.message);
  }
}

async function createIntegerAttribute(key, required = false, min = null, max = null, defaultValue = 0) {
  try {
    await api(`/databases/${DATABASE_ID}/collections/${COLLECTION_ID}/attributes/integer`, "POST", {
      key,
      required,
      min,
      max,
      default: defaultValue,
    });
    console.log(`   └─ Attribute Integer: '${key}' added.`);
  } catch (error) {
    if (error.message.includes("already exists")) return;
    console.error(`   ❌ Failed to add integer attribute '${key}':`, error.message);
  }
}

async function createIndex(key, type, attributes, orders = []) {
  try {
    await api(`/databases/${DATABASE_ID}/collections/${COLLECTION_ID}/indexes`, "POST", {
      key,
      type,
      attributes,
      orders,
    });
    console.log(`   └─ Index '${key}' (${type}) created.`);
  } catch (error) {
    if (error.message.includes("already exists")) return;
    console.error(`   ❌ Failed to create index '${key}':`, error.message);
  }
}

async function run() {
  try {
    console.log("🚀 Starting Stats Database Bootstrap...");

    const permissions = [
      "read(\"any\")",
    ];

    await createCollection(COLLECTION_ID, "Operation Stats", permissions);
    await createStringAttribute("date", 50, true);
    await createIntegerAttribute("active_users", false, 0, 99999999, 0);
    await createIntegerAttribute("new_signups", false, 0, 99999999, 0);
    await createIntegerAttribute("page_views", false, 0, 99999999, 0);
    await createIntegerAttribute("resend_emails_sent", false, 0, 99999999, 0);

    console.log("⏳ Processing attribute creations. Waiting for completions to build indexes...");
    await waitAttributesActive();

    await createIndex("stats_date_idx", "key", ["date"], ["DESC"]);

    console.log("\n💥 SUCCESS! Stats database collection initialized! 💥");
  } catch (error) {
    console.error("❌ Fatal Bootstrapping Error:", error.message);
  }
}

run();
