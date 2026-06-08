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
const usersColId = env.VITE_APPWRITE_COLLECTION_USERS || "users";

if (!projectId || !apiKey) {
  console.error("Missing VITE_APPWRITE_PROJECT_ID or APPWRITE_API_KEY in .env");
  process.exit(1);
}

async function request(urlPath, method = "GET", body = null) {
  const options = {
    method,
    headers: {
      "X-Appwrite-Project": projectId,
      "X-Appwrite-Key": apiKey,
      "Content-Type": "application/json"
    }
  };
  if (body) {
    options.body = JSON.stringify(body);
  }
  const response = await fetch(`${endpoint}${urlPath}`, options);
  const data = await response.json();
  if (!response.ok) {
    throw new Error(`[HTTP ${response.status}] ${JSON.stringify(data)}`);
  }
  return data;
}

async function run() {
  console.log("=== Fixing Appwrite Users Collection Permissions ===");
  try {
    const col = await request(`/databases/${databaseId}/collections/${usersColId}`);
    console.log("Current Collection Details:");
    console.log("  ID:", col.$id);
    console.log("  Name:", col.name);
    console.log("  $permissions:", col.$permissions);
    console.log("  Document Security Enabled:", col.documentSecurity);

    console.log("\nUpdating collection to enable Document Security...");
    
    // We want documentSecurity: true
    // And permissions: create("users"), read("any"), update("users")
    const newPermissions = ["create(\"users\")", "read(\"any\")", "update(\"users\")"];
    
    const updatedCol = await request(`/databases/${databaseId}/collections/${usersColId}`, "PUT", {
      name: col.name,
      permissions: newPermissions,
      documentSecurity: true
    });
    
    console.log("Updated Collection Details successfully!");
    console.log("New Collection Details:");
    console.log("  $permissions:", updatedCol.$permissions);
    console.log("  Document Security Enabled:", updatedCol.documentSecurity);

  } catch (err) {
    console.error("Error updating users collection:", err.message);
  }
}

run().catch(console.error);
