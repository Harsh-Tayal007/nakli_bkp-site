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

async function createAttributeIfMissing(collectionId, key, type, config) {
  try {
    const collection = await api(`/databases/${DATABASE_ID}/collections/${collectionId}`);
    const existing = collection.attributes.find(attr => attr.key === key);
    
    if (existing) {
      console.log(`✅ Collection '${collectionId}': Attribute '${key}' already exists (status: ${existing.status}).`);
      return;
    }
    
    console.log(`➕ Creating '${type}' attribute '${key}' in '${collectionId}'...`);
    const path = `/databases/${DATABASE_ID}/collections/${collectionId}/attributes/${type}`;
    await api(path, "POST", { key, ...config });
    console.log(`   └─ Request submitted. Waiting for activation...`);
    
    while (true) {
      const col = await api(`/databases/${DATABASE_ID}/collections/${collectionId}`);
      const found = col.attributes.find(attr => attr.key === key);
      if (found && found.status === "available") {
        console.log(`   └─ Active!`);
        break;
      }
      await sleep(1500);
    }
  } catch (err) {
    console.error(`❌ Failed to create/check attribute '${key}' in '${collectionId}':`, err.message);
  }
}

async function verifyAndSetupOtaReleases() {
  console.log("\n📦 Verifying 'ota_releases' collection...");
  try {
    // Check if collection exists
    let collection;
    try {
      collection = await api(`/databases/${DATABASE_ID}/collections/ota_releases`);
      console.log("✅ Collection 'ota_releases' exists.");
    } catch (err) {
      console.log("➕ Collection 'ota_releases' does not exist. Creating it now...");
      collection = await api(`/databases/${DATABASE_ID}/collections`, "POST", {
        collectionId: "ota_releases",
        name: "OTA Releases",
        permissions: ["read(\"any\")", "create(\"users\")", "update(\"users\")", "delete(\"users\")"], // Base permissions, can adjust
        documentSecurity: false
      });
      console.log("✅ Collection 'ota_releases' created successfully.");
    }

    // Attributes config for ota_releases
    const stringAttrs = [
      { key: "version", size: 30, required: true },
      { key: "title", size: 255, required: true },
      { key: "shortMessage", size: 255, required: true },
      { key: "changelog", size: 15000, required: true }, // Rich TipTap text
      { key: "bucketId", size: 50, required: true },
      { key: "fileId", size: 50, required: true },
      { key: "checksum", size: 96, required: false, default: "" }, // SHA-256 is 64 hex characters
      { key: "minSupportedVersion", size: 20, required: false, default: "1.0.0" },
      { key: "maxSupportedVersion", size: 20, required: false, default: "9.9.9" },
      { key: "status", size: 20, required: false, default: "draft" },
      { key: "targetGroup", size: 20, required: false, default: "production" },
      { key: "createdAt", size: 40, required: false }
    ];

    const boolAttrs = [
      { key: "mandatory", required: false, default: false }
    ];

    const intAttrs = [
      { key: "rolloutPercent", required: false, default: 100, min: 0, max: 100 }
    ];

    for (const attr of stringAttrs) {
      await createAttributeIfMissing("ota_releases", attr.key, "string", attr);
    }
    for (const attr of boolAttrs) {
      await createAttributeIfMissing("ota_releases", attr.key, "boolean", attr);
    }
    for (const attr of intAttrs) {
      await createAttributeIfMissing("ota_releases", attr.key, "integer", attr);
    }
    console.log("🎉 'ota_releases' schema fully verified.");
  } catch (err) {
    console.error("❌ Error setting up 'ota_releases' collection:", err.message);
  }
}

async function run() {
  try {
    console.log("🚀 Starting Updates Schema Automation Script...");
    
    // 1. Update Logs attributes
    console.log("\n📰 Verifying 'update_logs' collection attributes...");
    await createAttributeIfMissing("update_logs", "type", "string", {
      size: 15,
      required: false,
      default: "site"
    });
    
    await createAttributeIfMissing("update_logs", "shortSummary", "string", {
      size: 500,
      required: false
    });
    
    console.log("🎉 'update_logs' schema fully verified.");

    // 2. OTA Releases Setup
    await verifyAndSetupOtaReleases();

    console.log("\n🚀 All updates schema configurations verified and active!");
  } catch (err) {
    console.error("❌ Script crashed:", err.message);
  }
}

run();
