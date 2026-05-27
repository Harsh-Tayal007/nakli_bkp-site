/* eslint-env node */
/**
 * setup-profile-system.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Run once to provision:
 *   • `follows`  collection (new)  — stores follow relationships
 *   • 4 new attributes on `users`  — follower_count, following_count, karma, cover_url
 *
 * Usage:
 *   node scripts/setup-profile-system.js
 *
 * Requires APPWRITE_API_KEY in your .env (same key used by other setup scripts).
 * Safe to re-run: all creates are idempotent (skips if already exists).
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ── .env loader (no external deps) ──────────────────────────────────────────
function loadEnv() {
  const envPath = path.resolve(__dirname, "../.env");
  if (!fs.existsSync(envPath)) {
    console.error("❌ .env file not found at the project root.");
    process.exit(1);
  }
  const env = {};
  fs.readFileSync(envPath, "utf-8")
    .split("\n")
    .forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) return;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx === -1) return;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      env[key] = val;
    });
  return env;
}

const env = loadEnv();

const ENDPOINT    = env.VITE_APPWRITE_ENDPOINT || "https://cloud.appwrite.io/v1";
const PROJECT_ID  = env.VITE_APPWRITE_PROJECT_ID;
const API_KEY     = env.APPWRITE_API_KEY;
const DATABASE_ID = env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";

if (!PROJECT_ID) { console.error("❌ VITE_APPWRITE_PROJECT_ID missing in .env"); process.exit(1); }
if (!API_KEY)    { console.error("❌ APPWRITE_API_KEY missing in .env"); process.exit(1); }

const headers = {
  "Content-Type":      "application/json",
  "X-Appwrite-Project": PROJECT_ID,
  "X-Appwrite-Key":    API_KEY,
};

// ── Core REST helper ─────────────────────────────────────────────────────────
async function api(urlPath, method = "GET", body = null) {
  const options = { method, headers };
  if (body) options.body = JSON.stringify(body);
  const res  = await fetch(`${ENDPOINT}${urlPath}`, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
  return data;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── Poll until all attributes are "available" ────────────────────────────────
async function waitAttributesActive(collectionId) {
  console.log(`⏳  Waiting for attributes in '${collectionId}' to become active…`);
  for (;;) {
    const coll = await api(`/databases/${DATABASE_ID}/collections/${collectionId}`);
    const pending = coll.attributes.filter((a) => a.status !== "available");
    if (pending.length === 0) break;
    console.log(`    └─ ${pending.length} attribute(s) still processing…`);
    await sleep(2500);
  }
  console.log(`✅  All attributes in '${collectionId}' are active.`);
}

// ── Idempotent helpers ───────────────────────────────────────────────────────
async function createCollection(collectionId, name, permissions = []) {
  try {
    await api(`/databases/${DATABASE_ID}/collections`, "POST", {
      collectionId, name, permissions,
    });
    console.log(`✅  Collection '${collectionId}' created.`);
  } catch (err) {
    if (err.message.includes("already exists")) {
      console.log(`ℹ️   Collection '${collectionId}' already exists — skipping.`);
    } else throw err;
  }
}

async function createStringAttribute(collectionId, key, size, required = false, defaultValue = null) {
  try {
    await api(`/databases/${DATABASE_ID}/collections/${collectionId}/attributes/string`, "POST", {
      key, size, required, default: defaultValue,
    });
    console.log(`    └─ String '${key}' added.`);
  } catch (err) {
    if (err.message.includes("already exists")) { console.log(`    └─ String '${key}' already exists.`); return; }
    console.error(`    ❌ String '${key}' failed:`, err.message);
  }
}

async function createIntegerAttribute(collectionId, key, required = false, min = null, max = null, defaultValue = 0) {
  try {
    await api(`/databases/${DATABASE_ID}/collections/${collectionId}/attributes/integer`, "POST", {
      key, required, min, max, default: defaultValue,
    });
    console.log(`    └─ Integer '${key}' added.`);
  } catch (err) {
    if (err.message.includes("already exists")) { console.log(`    └─ Integer '${key}' already exists.`); return; }
    console.error(`    ❌ Integer '${key}' failed:`, err.message);
  }
}

async function createIndex(collectionId, key, type, attributes, orders = []) {
  try {
    await api(`/databases/${DATABASE_ID}/collections/${collectionId}/indexes`, "POST", {
      key, type, attributes, orders,
    });
    console.log(`    └─ Index '${key}' (${type}) created.`);
  } catch (err) {
    if (err.message.includes("already exists")) { console.log(`    └─ Index '${key}' already exists.`); return; }
    console.error(`    ❌ Index '${key}' failed:`, err.message);
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function run() {
  console.log("🚀  Setting up Profile System (follows + users patch)…\n");

  // ── 1. PATCH users collection — add 4 new attributes ─────────────────────
  console.log("👤  Patching 'users' collection with new profile attributes…");
  await createIntegerAttribute("users", "follower_count",  false, 0, null, 0);
  await createIntegerAttribute("users", "following_count", false, 0, null, 0);
  await createIntegerAttribute("users", "karma",           false, 0, null, 0);
  await createStringAttribute( "users", "cover_url", 1000, false, "");
  await createStringAttribute( "users", "pinned_thread_id", 36, false, "");

  // Wait for new users attributes, then add an index on karma for leaderboard queries
  await waitAttributesActive("users");
  await createIndex("users", "karma_desc_idx", "key", ["karma"], ["DESC"]);

  // ── 2. CREATE follows collection ──────────────────────────────────────────
  console.log("\n🤝  Creating 'follows' collection…");
  // Permissions:
  //   read("any")          — anyone can list followers/following for a profile
  //   create("users")      — logged-in users can follow
  //   delete("users")      — logged-in users can unfollow (their own docs)
  await createCollection("follows", "Follows", [
    'read("any")',
    'create("users")',
    'delete("users")',
  ]);

  await createStringAttribute("follows", "follower_id",  36, true);
  await createStringAttribute("follows", "following_id", 36, true);

  await waitAttributesActive("follows");

  // Essential indexes for follow lookups
  await createIndex("follows", "follower_id_idx",   "key",    ["follower_id"],                ["ASC"]);
  await createIndex("follows", "following_id_idx",  "key",    ["following_id"],               ["ASC"]);
  // Unique composite — prevents duplicate follows
  await createIndex("follows", "follow_pair_uniq",  "unique", ["follower_id", "following_id"], ["ASC", "ASC"]);

  console.log("\n💥  SUCCESS! Profile system schema is ready.");
  console.log("    • 'users' collection has: follower_count, following_count, karma, cover_url");
  console.log("    • 'follows' collection created with follower_id + following_id indexes.\n");
}

run().catch((err) => {
  console.error("❌  Fatal error:", err.message);
  process.exit(1);
});
