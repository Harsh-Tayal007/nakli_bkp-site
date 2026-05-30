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

async function createCollection(collectionId, name) {
  console.log(`🤖 Creating Collection '${collectionId}' (${name})...`);
  try {
    await api(`/databases/${DATABASE_ID}/collections`, "POST", {
      collectionId,
      name,
      permissions: ["read(\"any\")", "write(\"users\")"],
    });
    console.log(`✅ Collection '${collectionId}' created.`);
  } catch (error) {
    if (error.message.includes("already exists")) {
      console.log(`   └─ Collection '${collectionId}' already exists. Continuing...`);
    } else {
      throw error;
    }
  }
}

async function addAttributes(collectionId, attributes) {
  for (const attr of attributes) {
    try {
      if (attr.type === "string") {
        await api(`/databases/${DATABASE_ID}/collections/${collectionId}/attributes/string`, "POST", {
          key: attr.key,
          size: attr.size,
          required: attr.required,
          array: attr.array || false,
          default: attr.default || null,
        });
      } else if (attr.type === "boolean") {
        await api(`/databases/${DATABASE_ID}/collections/${collectionId}/attributes/boolean`, "POST", {
          key: attr.key,
          required: attr.required,
          default: attr.default ?? false,
        });
      } else if (attr.type === "integer") {
        await api(`/databases/${DATABASE_ID}/collections/${collectionId}/attributes/integer`, "POST", {
          key: attr.key,
          required: attr.required,
          default: attr.default ?? 0,
        });
      }
      console.log(`   └─ Attribute '${attr.key}' added to ${collectionId}.`);
    } catch (error) {
      if (error.message.includes("already exists")) continue;
      console.error(`   ❌ Failed to add attribute '${attr.key}' in ${collectionId}:`, error.message);
    }
  }
}

async function createBucket(bucketId, name, allowedExtensions) {
  console.log(`📦 Creating Storage Bucket '${bucketId}' (${name})...`);
  try {
    await api(`/storage/buckets`, "POST", {
      bucketId,
      name,
      permissions: ["read(\"any\")", "write(\"users\")"],
      fileSecurity: false,
      enabled: true,
      allowedFileExtensions: allowedExtensions,
      maximumFileSize: 50000000 // Correct 50MB Appwrite Cloud limit
    });
    console.log(`✅ Storage Bucket '${bucketId}' created.`);
  } catch (error) {
    if (error.message.includes("already exists")) {
      console.log(`   └─ Storage Bucket '${bucketId}' already exists. Continuing...`);
    } else {
      console.error(`   ❌ Failed to create bucket '${bucketId}':`, error.message);
    }
  }
}

async function run() {
  try {
    console.log("🚀 Starting Appwrite APK Releases & Mockup System Provisioning (Fixed Rules)...");

    // 1. Provision apk_releases collection
    await createCollection("apk_releases", "Android APK Packages");
    const apkAttributes = [
      { type: "string", key: "name", size: 255, required: true },
      { type: "string", key: "version", size: 50, required: true },
      { type: "string", key: "fileId", size: 255, required: true },
      { type: "string", key: "releaseNotes", size: 5000, required: false },
      { type: "string", key: "fileSize", size: 50, required: true },
      { type: "string", key: "uploadedAt", size: 100, required: true },
    ];
    await addAttributes("apk_releases", apkAttributes);
    await waitAttributesActive("apk_releases");

    // 2. Provision mockup_config collection
    await createCollection("mockup_config", "Mockup Configuration");
    const mockupAttributes = [
      { type: "string", key: "slides", size: 2000, required: true, array: true },
      { type: "integer", key: "autoplayInterval", required: false, default: 4000 },
      { type: "integer", key: "activeSlideIndex", required: false, default: 0 },
      { type: "boolean", key: "overlayEnabled", required: false, default: true },
      { type: "string", key: "updatedAt", size: 100, required: true },
    ];
    await addAttributes("mockup_config", mockupAttributes);
    await waitAttributesActive("mockup_config");

    // 3. Provision storage buckets
    await createBucket("hailbantai_assets", "HailBantai Assets Bucket", ["apk", "png", "jpeg", "jpg", "webp"]);

    console.log("\n🎉 Appwrite provisioning completed successfully! All database collections and storage buckets are ready.");
  } catch (err) {
    console.error("❌ Provisioning script crashed:", err.message);
  }
}

run();
