import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadEnv() {
  const envPath = path.resolve(__dirname, "../../.env");
  if (!fs.existsSync(envPath)) {
    console.error("❌ .env file not found.");
    process.exit(1);
  }
  const env = {};
  fs.readFileSync(envPath, "utf-8")
    .split("\n")
    .forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) return;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx === -1) return;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      env[key] = val;
    });
  return env;
}

const env = loadEnv();

const ENDPOINT    = env.VITE_APPWRITE_ENDPOINT || "https://cloud.appwrite.io/v1";
const PROJECT_ID  = env.VITE_APPWRITE_PROJECT_ID;
const API_KEY     = env.APPWRITE_API_KEY;
const DATABASE_ID = env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";

if (!PROJECT_ID) { console.error("❌ VITE_APPWRITE_PROJECT_ID missing"); process.exit(1); }
if (!API_KEY)    { console.error("❌ APPWRITE_API_KEY missing"); process.exit(1); }

const headers = {
  "Content-Type":      "application/json",
  "X-Appwrite-Project": PROJECT_ID,
  "X-Appwrite-Key":    API_KEY,
};

async function api(urlPath, method = "GET", body = null) {
  const options = { method, headers };
  if (body) options.body = JSON.stringify(body);
  const res  = await fetch(`${ENDPOINT}${urlPath}`, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
  return data;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitAttributesActive(collectionId) {
  console.log(`⏳ Waiting for attributes in collection '${collectionId}' to become active...`);
  while (true) {
    const coll = await api(`/databases/${DATABASE_ID}/collections/${collectionId}`);
    const pending = coll.attributes.filter(attr => attr.status !== "available");
    if (pending.length === 0) {
      break;
    }
    console.log(`   └─ Still processing ${pending.length} attribute(s)...`);
    await sleep(2000);
  }
  console.log(`✅ All attributes in '${collectionId}' are active.`);
}

async function createStringAttribute(collectionId, key, size, required = false, isArray = false, defaultValue = null) {
  try {
    await api(`/databases/${DATABASE_ID}/collections/${collectionId}/attributes/string`, "POST", {
      key, size, required, array: isArray, default: defaultValue,
    });
    console.log(`✅ Created string attribute '${key}' in collection '${collectionId}'`);
  } catch (err) {
    if (err.message.includes("already exists")) {
      console.log(`⚠️ String attribute '${key}' already exists in '${collectionId}'.`);
    } else {
      console.error(`❌ Failed to create string attribute '${key}' in '${collectionId}':`, err.message);
    }
  }
}

async function createDatetimeAttribute(collectionId, key, required = false) {
  try {
    await api(`/databases/${DATABASE_ID}/collections/${collectionId}/attributes/datetime`, "POST", {
      key, required,
    });
    console.log(`✅ Created datetime attribute '${key}' in collection '${collectionId}'`);
  } catch (err) {
    if (err.message.includes("already exists")) {
      console.log(`⚠️ Datetime attribute '${key}' already exists in '${collectionId}'.`);
    } else {
      console.error(`❌ Failed to create datetime attribute '${key}' in '${collectionId}':`, err.message);
    }
  }
}

async function run() {
  console.log("🚀 Starting Appwrite Schema Fixes...\n");

  // 1. Fix artist_profile collection
  console.log("Adding missing attributes to 'artist_profile' collection:");
  await createStringAttribute("artist_profile", "banner_url", 2048, false);
  await createStringAttribute("artist_profile", "stats", 1000, false);
  await waitAttributesActive("artist_profile");

  // 2. Fix shows collection
  console.log("\nAdding missing attributes to 'shows' collection:");
  await createStringAttribute("shows", "title", 255, true);
  await createDatetimeAttribute("shows", "date", true);
  await createStringAttribute("shows", "location", 255, true);
  await createStringAttribute("shows", "ticket_url", 2048, false);
  await createStringAttribute("shows", "image_url", 2048, false);
  await createStringAttribute("shows", "status", 100, false, false, "Upcoming");
  await waitAttributesActive("shows");

  console.log("\n💥 SUCCESS! All schema fixes applied.");
}

run().catch(err => {
  console.error("❌ Fatal error:", err.message);
  process.exit(1);
});
