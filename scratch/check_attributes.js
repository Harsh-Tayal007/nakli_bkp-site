import fs from "fs";
import path from "path";

// Parse .env manually
const envPath = path.join(process.cwd(), ".env");
const envContent = fs.readFileSync(envPath, "utf-8");
const env = {};
envContent.split("\n").forEach(line => {
  const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
  if (match) {
    let value = match[2] ? match[2].trim() : "";
    if (value.startsWith('"') && value.endsWith('"')) {
      value = value.substring(1, value.length - 1);
    }
    env[match[1]] = value;
  }
});

const endpoint = env.VITE_APPWRITE_ENDPOINT || "https://sfo.cloud.appwrite.io/v1";
const projectId = env.VITE_APPWRITE_PROJECT_ID;
const databaseId = env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const apiKey = env.APPWRITE_API_KEY;
const notificationsColId = env.VITE_APPWRITE_COLLECTION_NOTIFICATIONS || "notifications";

async function checkAttributes() {
  const options = {
    method: "GET",
    headers: {
      "X-Appwrite-Project": projectId,
      "X-Appwrite-Key": apiKey,
      "Content-Type": "application/json"
    }
  };
  const url = `${endpoint}/databases/${databaseId}/collections/${notificationsColId}/attributes`;
  const response = await fetch(url, options);
  const data = await response.json();
  console.log(JSON.stringify(data, null, 2));
}

checkAttributes().catch(console.error);
