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

async function testCreate() {
  const options = {
    method: "POST",
    headers: {
      "X-Appwrite-Project": projectId,
      "X-Appwrite-Key": apiKey,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      documentId: "unique()",
      data: {
        recipientId: "broadcast",
        type: "broadcast",
        actorId: null,
        actorName: "HAILBantai",
        message: "Emiway Bantai uses his music to raise consciousness by writing about themes such as independence, friendship, self-confidence, social issues, and pushing boundaries. He frequently raps about his journey from being a local artist to gaining global recognition, emphasizing the importance of following one's heart and dreams.[4][5]",
        actionUrl: "/notification/test-id",
        read: false,
        delivered: false,
        clicked: false,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
      }
    })
  };
  const url = `${endpoint}/databases/${databaseId}/collections/${notificationsColId}/documents`;
  const response = await fetch(url, options);
  const data = await response.json();
  console.log("Response status:", response.status);
  console.log("Response body:", JSON.stringify(data, null, 2));
}

testCreate().catch(console.error);
