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
  return { status: response.status, data };
}

async function run() {
  try {
    const res = await api(`/databases/${DATABASE_ID}/collections/apk_releases`);
    console.log("Collection Attributes Schema:");
    console.log(JSON.stringify(res.data.attributes, null, 2));
    
    console.log("\nTrying mock creation of a document...");
    const payload = {
      name: "HailBantai Android App",
      version: "1.2.0",
      fileId: "mock-file-id-123",
      releaseNotes: "Existing users can update directly to Version 1.2.\nNew installs should download Version 1.2 for the best Android experience.",
      fileSize: "5.2 MB",
      uploadedAt: new Date().toISOString()
    };
    
    const createRes = await api(`/databases/${DATABASE_ID}/collections/apk_releases/documents`, "POST", {
      documentId: "unique()",
      data: payload
    });
    
    console.log("Create Document Response Status:", createRes.status);
    console.log("Create Document Response Data:", JSON.stringify(createRes.data, null, 2));
  } catch (err) {
    console.error("Crashed:", err.message);
  }
}

run();
