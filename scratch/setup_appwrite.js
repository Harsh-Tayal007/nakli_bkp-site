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

const notificationsAttributes = [
  { key: "recipientId", type: "string", size: 64, required: true },
  { key: "type", type: "string", size: 32, required: true },
  { key: "actorId", type: "string", size: 64, required: false },
  { key: "actorName", type: "string", size: 128, required: false },
  { key: "actorAvatar", type: "string", size: 1024, required: false },
  { key: "actorUsername", type: "string", size: 64, required: false },
  { key: "threadId", type: "string", size: 64, required: false },
  { key: "replyId", type: "string", size: 64, required: false },
  { key: "replyContent", type: "string", size: 4096, required: false },
  { key: "message", type: "string", size: 4096, required: true },
  { key: "title", type: "string", size: 128, required: false },
  { key: "actionUrl", type: "string", size: 256, required: false },
  { key: "read", type: "boolean", required: false, default: false },
  { key: "delivered", type: "boolean", required: false, default: false },
  { key: "clicked", type: "boolean", required: false, default: false },
  { key: "expiresAt", type: "string", size: 64, required: false }
];

async function ensureAttribute(collectionId, attribute) {
  try {
    console.log(`Checking attribute "${attribute.key}" in collection "${collectionId}"...`);
    const existing = await request(`/databases/${databaseId}/collections/${collectionId}/attributes`);
    const found = existing.attributes.find(a => a.key === attribute.key);
    
    if (found) {
      console.log(`Attribute "${attribute.key}" already exists (Status: ${found.status}).`);
      return;
    }

    console.log(`Creating attribute "${attribute.key}" in collection "${collectionId}"...`);
    let url = `/databases/${databaseId}/collections/${collectionId}/attributes/`;
    let body = {
      key: attribute.key,
      required: attribute.required
    };
    if (attribute.type === "string") {
      url += "string";
      body.size = attribute.size;
      if (attribute.default !== undefined) body.default = attribute.default;
    } else if (attribute.type === "boolean") {
      url += "boolean";
      if (attribute.default !== undefined) body.default = attribute.default;
    }
    
    await request(url, "POST", body);
    console.log(`Successfully created attribute "${attribute.key}".`);
    // Wait for Appwrite metadata locks to release
    await new Promise(r => setTimeout(r, 2000));
  } catch (err) {
    console.error(`Error on attribute "${attribute.key}":`, err.message);
  }
}

async function run() {
  console.log("=== Appwrite Schema Setup Started ===");
  console.log(`Endpoint: ${endpoint}`);
  console.log(`Project: ${projectId}`);
  console.log(`Database: ${databaseId}`);

  // 1. Verify collections exist
  try {
    await request(`/databases/${databaseId}/collections/${notificationsColId}`);
    console.log(`Collection "${notificationsColId}" verified.`);
  } catch (err) {
    console.error(`Collection "${notificationsColId}" check failed:`, err.message);
    console.log(`Creating collection "${notificationsColId}"...`);
    try {
      await request(`/databases/${databaseId}/collections`, "POST", {
        collectionId: notificationsColId,
        name: "Notifications",
        permissions: [] // permissions will be controlled per document
      });
      console.log(`Collection "${notificationsColId}" created successfully.`);
      await new Promise(r => setTimeout(r, 2000));
    } catch (createErr) {
      console.error(`Failed to create collection "${notificationsColId}":`, createErr.message);
      process.exit(1);
    }
  }

  // 2. Ensure Notifications attributes
  for (const attr of notificationsAttributes) {
    await ensureAttribute(notificationsColId, attr);
  }

  // 3. Ensure User pushSubscription attribute
  await ensureAttribute(usersColId, {
    key: "pushSubscription",
    type: "string",
    size: 8192,
    required: false
  });

  // 4. Configure permissions & enable Row/Document Security
  console.log(`Configuring permissions and document security for collection "${notificationsColId}"...`);
  try {
    await request(`/databases/${databaseId}/collections/${notificationsColId}`, "PUT", {
      name: "Notifications",
      permissions: [
        'create("users")',
        'read("users")',
        'update("users")',
        'delete("users")'
      ],
      documentSecurity: true
    });
    console.log(`Row Security successfully enabled and collection permissions updated.`);
  } catch (err) {
    console.error(`Failed to update settings for "${notificationsColId}":`, err.message);
  }

  console.log("=== Appwrite Schema Setup Completed ===");
}

run().catch(console.error);
