import { Client, Databases } from "node-appwrite";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const client = new Client()
  .setEndpoint(process.env.VITE_APPWRITE_ENDPOINT)
  .setProject(process.env.VITE_APPWRITE_PROJECT_ID)
  .setKey(process.env.APPWRITE_API_KEY);

const databases = new Databases(client);
const DB_ID = process.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLL_ID = "chatroom_messages";

async function createAttr(attr) {
  try {
    if (attr.type === "string") {
      await databases.createStringAttribute(DB_ID, COLL_ID, attr.key, attr.size, attr.required ?? false, attr.default ?? null, attr.array ?? false);
    }
    console.log(`  ✅ Created attribute: ${attr.key}`);
  } catch (err) {
    if (err.code === 409) console.log(`  ⚠️  Attribute ${attr.key} already exists`);
    else console.error(`  ❌ Failed to create ${attr.key}: ${err.message}`);
  }
}

async function run() {
  console.log("=== Add Reply Attributes to chatroom_messages ===");
  await createAttr({ type: "string", key: "reply_to_id", size: 36, required: false });
  await createAttr({ type: "string", key: "reply_to_user", size: 100, required: false });
  await createAttr({ type: "string", key: "reply_to_msg", size: 500, required: false });
  console.log("=== Migration Done! Waiting for Appwrite to apply attributes. ===");
}

run();
