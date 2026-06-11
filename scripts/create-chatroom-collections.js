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

async function createCollection(collectionId, name, permissions = []) {
  try {
    console.log(`🤖 Creating Collection '${name}' (${collectionId})...`);
    await api(`/databases/${DATABASE_ID}/collections`, "POST", {
      collectionId,
      name,
      permissions,
    });
    console.log(`✅ Collection '${collectionId}' created.`);
  } catch (error) {
    if (error.message.includes("already exists")) {
      console.log(`   └─ Collection '${collectionId}' already exists. Updating permissions...`);
      await api(`/databases/${DATABASE_ID}/collections/${collectionId}`, "PUT", {
        name,
        permissions,
      });
      console.log(`   └─ Permissions updated successfully.`);
    } else {
      throw error;
    }
  }
}

async function createStringAttribute(collectionId, key, size, required = false, isArray = false, defaultValue = null) {
  try {
    await api(`/databases/${DATABASE_ID}/collections/${collectionId}/attributes/string`, "POST", {
      key,
      size,
      required,
      array: isArray,
      default: defaultValue,
    });
    console.log(`   └─ Attribute String: '${key}' added.`);
  } catch (error) {
    if (error.message.includes("already exists")) return;
    console.error(`   ❌ Failed to add string attribute '${key}':`, error.message);
  }
}

async function createBooleanAttribute(collectionId, key, required = false, defaultValue = null) {
  try {
    await api(`/databases/${DATABASE_ID}/collections/${collectionId}/attributes/boolean`, "POST", {
      key,
      required,
      default: defaultValue,
    });
    console.log(`   └─ Attribute Boolean: '${key}' added.`);
  } catch (error) {
    if (error.message.includes("already exists")) return;
    console.error(`   ❌ Failed to add boolean attribute '${key}':`, error.message);
  }
}

async function createIndex(collectionId, key, type, attributes, orders = []) {
  try {
    await api(`/databases/${DATABASE_ID}/collections/${collectionId}/indexes`, "POST", {
      key,
      type,
      attributes,
      orders,
    });
    console.log(`   └─ Index '${key}' (${type}) created.`);
  } catch (error) {
    if (error.message.includes("already exists")) return;
    console.error(`   ❌ Failed to create index '${key}':`, error.message);
  }
}

async function run() {
  try {
    console.log("🚀 Starting Chatroom Database Bootstrap...");

    // Permissions structure: allowing "users" (authenticated) to Create, Update, and Delete, and "any" (everyone) to Read.
    const permissions = [
      "create(\"users\")",
      "read(\"any\")",
      "update(\"users\")",
      "delete(\"users\")"
    ];

    // 1. Create chatroom_messages Collection
    await createCollection("chatroom_messages", "Chatroom Messages", permissions);
    await createStringAttribute("chatroom_messages", "user_id", 36, true);
    await createStringAttribute("chatroom_messages", "username", 50, true);
    await createStringAttribute("chatroom_messages", "avatar_url", 500, false);
    await createStringAttribute("chatroom_messages", "message", 5000, true);
    await createStringAttribute("chatroom_messages", "created_at", 50, true);
    await createStringAttribute("chatroom_messages", "reply_to_id", 36, false);
    await createStringAttribute("chatroom_messages", "reply_to_user", 50, false);
    await createStringAttribute("chatroom_messages", "reply_to_msg", 1000, false);
    await createStringAttribute("chatroom_messages", "reply_to_img", 1000, false);
    await createBooleanAttribute("chatroom_messages", "edited", false, false);

    // 2. Create chatroom_typing Collection
    await createCollection("chatroom_typing", "Chatroom Typing", permissions);
    await createStringAttribute("chatroom_typing", "user_id", 36, true);
    await createStringAttribute("chatroom_typing", "username", 50, true);
    await createStringAttribute("chatroom_typing", "avatar_url", 500, false);
    await createBooleanAttribute("chatroom_typing", "is_typing", true, null);
    await createStringAttribute("chatroom_typing", "updated_at", 50, true);

    // 3. Create chatroom_seen Collection
    await createCollection("chatroom_seen", "Chatroom Seen", permissions);
    await createStringAttribute("chatroom_seen", "message_id", 36, true);
    await createStringAttribute("chatroom_seen", "user_id", 36, true);
    await createStringAttribute("chatroom_seen", "username", 50, true);
    await createStringAttribute("chatroom_seen", "avatar_url", 500, false);
    await createStringAttribute("chatroom_seen", "seen_at", 50, true);

    // 4. Create chatroom_reactions Collection
    await createCollection("chatroom_reactions", "Chatroom Reactions", permissions);
    await createStringAttribute("chatroom_reactions", "message_id", 36, true);
    await createStringAttribute("chatroom_reactions", "user_id", 36, true);
    await createStringAttribute("chatroom_reactions", "username", 50, true);
    await createStringAttribute("chatroom_reactions", "avatar_url", 500, false);
    await createStringAttribute("chatroom_reactions", "emoji", 20, true);
    await createStringAttribute("chatroom_reactions", "reacted_at", 50, true);

    console.log("⏳ Processing attribute creations. Waiting for completions to build indexes...");

    // Wait for messages attributes to build created_at index (essential for query history)
    await waitAttributesActive("chatroom_messages");
    await createIndex("chatroom_messages", "msg_created_idx", "key", ["created_at"], ["DESC"]);

    // Wait for seen attributes to build key index
    await waitAttributesActive("chatroom_seen");
    await createIndex("chatroom_seen", "message_user_idx", "key", ["message_id", "user_id"], ["ASC", "ASC"]);

    await waitAttributesActive("chatroom_typing");

    // Wait for reactions attributes to build indexes
    await waitAttributesActive("chatroom_reactions");
    await createIndex("chatroom_reactions", "reaction_msg_idx", "key", ["message_id"], ["ASC"]);
    await createIndex("chatroom_reactions", "reaction_msg_user_idx", "key", ["message_id", "user_id"], ["ASC", "ASC"]);

    console.log("\n💥 SUCCESS! Chatroom collections, attributes, and indexes initialized successfully! 💥");
  } catch (error) {
    console.error("❌ Fatal Bootstrapping Error:", error.message);
  }
}

run();
