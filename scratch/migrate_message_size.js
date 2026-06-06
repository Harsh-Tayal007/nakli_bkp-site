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
  
  let data = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    throw new Error(`[HTTP ${response.status}] ${JSON.stringify(data || text)}`);
  }
  return data;
}

async function migrate() {
  console.log("Starting notification message size migration to 4096...");

  // 1. Fetch all documents
  console.log("Fetching existing documents...");
  const docsRes = await request(`/databases/${databaseId}/collections/${notificationsColId}/documents?limit=100`);
  const docs = docsRes.documents;
  console.log(`Found ${docs.length} documents.`);

  // 2. Delete all existing documents
  console.log("Deleting documents temporarily...");
  for (const doc of docs) {
    console.log(`Deleting document ${doc.$id}...`);
    await request(`/databases/${databaseId}/collections/${notificationsColId}/documents/${doc.$id}`, "DELETE");
  }
  console.log("All documents deleted.");

  // 3. Delete the message attribute
  console.log("Deleting 'message' attribute...");
  try {
    await request(`/databases/${databaseId}/collections/${notificationsColId}/attributes/message`, "DELETE");
    console.log("Delete request sent.");
  } catch (err) {
    console.log("Error deleting attribute (might not exist):", err.message);
  }

  // 4. Poll until message attribute is deleted
  console.log("Waiting for 'message' attribute to be removed...");
  while (true) {
    const attrsRes = await request(`/databases/${databaseId}/collections/${notificationsColId}/attributes`);
    const found = attrsRes.attributes.find(a => a.key === "message");
    if (!found) {
      console.log("'message' attribute is successfully deleted.");
      break;
    }
    console.log(`Still deleting, status is: ${found.status}...`);
    await new Promise(r => setTimeout(r, 2000));
  }

  // 5. Re-create the message attribute with size 4096
  console.log("Creating 'message' attribute with size 4096...");
  await request(`/databases/${databaseId}/collections/${notificationsColId}/attributes/string`, "POST", {
    key: "message",
    size: 4096,
    required: true
  });
  console.log("Create request sent.");

  // 6. Poll until message attribute is available
  console.log("Waiting for 'message' attribute to be available...");
  while (true) {
    const attrsRes = await request(`/databases/${databaseId}/collections/${notificationsColId}/attributes`);
    const found = attrsRes.attributes.find(a => a.key === "message");
    if (found && found.status === "available") {
      console.log("'message' attribute is now available.");
      break;
    }
    console.log(`Still creating, status is: ${found ? found.status : "unknown"}...`);
    await new Promise(r => setTimeout(r, 2000));
  }

  // 7. Restore all documents
  console.log("Restoring documents...");
  for (const doc of docs) {
    console.log(`Restoring document ${doc.$id}...`);
    const cleanData = { ...doc };
    // Remove metadata fields from document body
    delete cleanData.$id;
    delete cleanData.$createdAt;
    delete cleanData.$updatedAt;
    delete cleanData.$permissions;
    delete cleanData.$databaseId;
    delete cleanData.$collectionId;
    delete cleanData.$sequence;

    await request(`/databases/${databaseId}/collections/${notificationsColId}/documents`, "POST", {
      documentId: doc.$id,
      data: cleanData
    });
  }

  console.log("Migration completed successfully!");
}

migrate().catch(console.error);
