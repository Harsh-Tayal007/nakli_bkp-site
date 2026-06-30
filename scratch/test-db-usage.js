import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

async function test() {
  const endpoint = env.VITE_APPWRITE_ENDPOINT || "https://sfo.cloud.appwrite.io/v1";
  const project = env.VITE_APPWRITE_PROJECT_ID;
  const key = env.APPWRITE_API_KEY;
  const dbId = env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";

  const url = `${endpoint}/databases/${dbId}/usage?range=30d`;
  console.log("Fetching database usage from:", url);

  const res = await fetch(url, {
    headers: {
      "X-Appwrite-Project": project,
      "X-Appwrite-Key": key
    }
  });

  const data = await res.json();
  console.log("Status:", res.status);
  console.log("databaseReadsTotal:", data.databaseReadsTotal);
  console.log("databaseWritesTotal:", data.databaseWritesTotal);
  console.log("databaseReads (sample):", data.databaseReads?.slice(-3));
  console.log("databaseWrites (sample):", data.databaseWrites?.slice(-3));
}

test().catch(console.error);
