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

async function inspectCollection(collId) {
  try {
    const coll = await api(`/databases/${DATABASE_ID}/collections/${collId}`);
    console.log(`\n========================================`);
    console.log(`Collection Name: ${coll.name} (${collId})`);
    console.log(`Attributes:`);
    coll.attributes.forEach((attr) => {
      console.log(`- ${attr.key} (${attr.type}, required: ${attr.required}, status: ${attr.status})`);
    });
  } catch (err) {
    console.error(`\nError inspecting collection '${collId}':`, err.message);
  }
}

async function run() {
  const collections = ["artist_profile", "shows", "merch_items", "releases", "notifications"];
  for (const coll of collections) {
    await inspectCollection(coll);
  }
}

run();
