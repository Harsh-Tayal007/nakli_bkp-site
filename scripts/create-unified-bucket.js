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
const UNIFIED_BUCKET_ID = "hailbantai_assets";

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

async function updateEnvFile() {
  const envPath = path.resolve(__dirname, "../.env");
  let content = fs.readFileSync(envPath, "utf-8");

  // 1. Remove VITE_APPWRITE_BUCKET_MOCKUP_ASSETS if it exists
  content = content.replace(/^VITE_APPWRITE_BUCKET_MOCKUP_ASSETS=.*$/m, "");
  
  // 2. Remove VITE_APPWRITE_BUCKET_APK if it exists
  content = content.replace(/^VITE_APPWRITE_BUCKET_APK=.*$/m, "");

  // 3. Append the clean unified values at the end
  content = content.trim() + "\n\n# Unified Appwrite Assets Storage Bucket (APK & Screenshots)\nVITE_APPWRITE_BUCKET_APK=\"hailbantai_assets\"\nVITE_APPWRITE_BUCKET_MOCKUP_ASSETS=\"hailbantai_assets\"\n";
  
  fs.writeFileSync(envPath, content, "utf-8");
  console.log("📝 .env file updated with unified bucket variables.");
}

async function run() {
  try {
    console.log("🤖 Consolidating all Appwrite storage assets into a single unified bucket...");

    // 1. Delete the old apk_releases bucket
    try {
      console.log("   🗑️ Removing old 'apk_releases' bucket...");
      await api(`/storage/buckets/apk_releases`, "DELETE");
      console.log("   ✅ 'apk_releases' bucket removed.");
    } catch (e) {
      console.log("   └─ 'apk_releases' bucket did not exist or was already removed.");
    }

    // 2. Create the unified hailbantai_assets bucket
    try {
      console.log(`   📦 Creating unified storage bucket '${UNIFIED_BUCKET_ID}'...`);
      await api(`/storage/buckets`, "POST", {
        bucketId: UNIFIED_BUCKET_ID,
        name: "HailBantai Assets Bucket",
        permissions: ["read(\"any\")", "write(\"users\")"],
        fileSecurity: false,
        enabled: true,
        allowedFileExtensions: ["apk", "png", "jpeg", "jpg", "webp"],
        maximumFileSize: 50000000 // 50MB limit
      });
      console.log(`   ✅ Unified Bucket '${UNIFIED_BUCKET_ID}' created.`);
    } catch (error) {
      if (error.message.includes("already exists")) {
        console.log(`   └─ Bucket '${UNIFIED_BUCKET_ID}' already exists. Continuing...`);
      } else {
        throw error;
      }
    }

    // 3. Update local environment variables
    await updateEnvFile();

    console.log("\n🎉 Unified storage bucket setup complete! All APKs and screenshots are safely hosted inside 'hailbantai_assets'.");
  } catch (err) {
    console.error("❌ Unified bucket script failed:", err.message);
  }
}

run();
