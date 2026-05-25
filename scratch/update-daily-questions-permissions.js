import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadEnv() {
  const envPath = path.resolve(__dirname, "../.env");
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
const DATABASE_ID = "nakli_bkp_db";

const headers = {
  "Content-Type": "application/json",
  "X-Appwrite-Project": PROJECT_ID,
  "X-Appwrite-Key": API_KEY,
};

async function updatePermissions() {
  try {
    const url = `${ENDPOINT}/databases/${DATABASE_ID}/collections/daily_questions`;
    const body = {
      name: "Daily Questions",
      permissions: [
        "create(\"any\")",
        "read(\"any\")",
        "update(\"any\")",
        "delete(\"any\")"
      ]
    };
    const res = await fetch(url, {
      method: "PUT",
      headers,
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (res.ok) {
      console.log("✅ Successfully updated permissions for daily_questions collection!");
    } else {
      console.error("❌ Failed to update permissions:", data.message || data);
    }
  } catch (err) {
    console.error(err);
  }
}

updatePermissions();
