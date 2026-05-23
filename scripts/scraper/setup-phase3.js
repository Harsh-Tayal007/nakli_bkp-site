/**
 * setup-phase3.js — Create Phase 3 Appwrite collections
 * Run: node scripts/scraper/setup-phase3.js
 */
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

async function createAttr(collId, attr) {
  try {
    if (attr.type === "string") {
      await databases.createStringAttribute(DB_ID, collId, attr.key, attr.size, attr.required ?? false, attr.default ?? null, attr.array ?? false);
    } else if (attr.type === "integer") {
      await databases.createIntegerAttribute(DB_ID, collId, attr.key, attr.required ?? false, attr.min ?? 0, attr.max ?? 9999999, attr.default ?? 0);
    } else if (attr.type === "boolean") {
      await databases.createBooleanAttribute(DB_ID, collId, attr.key, attr.required ?? false, attr.default ?? false);
    }
    console.log(`  ✅ ${attr.key}`);
  } catch (err) {
    if (err.code === 409) console.log(`  ⚠️  ${attr.key} already exists`);
    else console.error(`  ❌ ${attr.key}: ${err.message}`);
  }
}

async function createCollection(id, name) {
  try {
    await databases.createCollection(DB_ID, id, name, [
      `read("any")`,
      `create("users")`,
      `update("users")`,
      `delete("users")`,
    ]);
    console.log(`✅ Created collection: ${name} (${id})`);
  } catch (err) {
    if (err.code === 409) console.log(`⚠️  Collection ${id} already exists`);
    else console.error(`❌ ${id}: ${err.message}`);
  }
}

async function setup() {
  console.log("=== Phase 3 DB Setup ===\n");

  // ── tracks ──────────────────────────────────────────────────────────
  console.log("\n[1/4] tracks");
  await createCollection("tracks", "Tracks");
  for (const attr of [
    { type: "string", key: "title",       size: 255,  required: true  },
    { type: "string", key: "lyrics_raw",  size: 9999, required: true  },
    { type: "string", key: "cover_url",   size: 1000, required: false, default: "" },
    { type: "string", key: "spotify_url", size: 1000, required: false, default: "" },
  ]) await createAttr("tracks", attr);

  // ── lyric_annotations ───────────────────────────────────────────────
  console.log("\n[2/4] lyric_annotations");
  await createCollection("lyric_annotations", "Lyric Annotations");
  for (const attr of [
    { type: "string",  key: "track_id",        size: 36,   required: true },
    { type: "integer", key: "line_index",      required: true },
    { type: "string",  key: "user_id",         size: 36,   required: true },
    { type: "string",  key: "username",        size: 100,  required: true },
    { type: "string",  key: "annotation_text", size: 1000, required: true },
    { type: "integer", key: "like_count",      required: false, default: 0 },
    { type: "string",  key: "created_at",      size: 50,   required: true },
  ]) await createAttr("lyric_annotations", attr);

  // ── chatroom_messages ───────────────────────────────────────────────
  console.log("\n[3/4] chatroom_messages");
  await createCollection("chatroom_messages", "Chatroom Messages");
  for (const attr of [
    { type: "string", key: "user_id",    size: 36,   required: true },
    { type: "string", key: "username",   size: 100,  required: true },
    { type: "string", key: "avatar_url", size: 1000, required: false, default: "" },
    { type: "string", key: "message",    size: 500,  required: true },
    { type: "string", key: "created_at", size: 50,   required: true },
  ]) await createAttr("chatroom_messages", attr);

  // ── concert_proofs ──────────────────────────────────────────────────
  console.log("\n[4/4] concert_proofs");
  await createCollection("concert_proofs", "Concert Proofs");
  for (const attr of [
    { type: "string", key: "user_id",          size: 36,   required: true },
    { type: "string", key: "username",         size: 100,  required: true },
    { type: "string", key: "ticket_image_url", size: 1000, required: true },
    { type: "string", key: "show_name",        size: 255,  required: true },
    { type: "string", key: "status",           size: 20,   required: false, default: "pending" },
    { type: "string", key: "created_at",       size: 50,   required: true },
  ]) await createAttr("concert_proofs", attr);

  console.log("\n=== Done! Wait 60s for Appwrite to apply attributes. ===");
}

setup();
