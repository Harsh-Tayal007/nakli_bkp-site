/* eslint-env node */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Simple parser for .env file since we don't want to force installing dotenv
function loadEnv() {
  const envPath = path.resolve(__dirname, "../.env");
  if (!fs.existsSync(envPath)) {
    console.error("❌ .env file not found at the root. Please create one.");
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
        // Remove quotes if present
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
const API_KEY = env.APPWRITE_API_KEY; // User must define this for the initialization script
const DATABASE_ID = "nakli_bkp_db";

if (!PROJECT_ID) {
  console.error("❌ VITE_APPWRITE_PROJECT_ID is missing in your .env file.");
  process.exit(1);
}

if (!API_KEY) {
  console.error("\n❌ APPWRITE_API_KEY is missing in your .env file.");
  console.log("To create an API Key:\n" +
              "1. Go to your Appwrite Console -> Overview -> API Keys\n" +
              "2. Click 'Create API Key'\n" +
              "3. Select scopes: 'databases.write', 'collections.write', 'attributes.write', 'indexes.write'\n" +
              "4. Copy it and add to your .env: APPWRITE_API_KEY=your_key_here\n");
  process.exit(1);
}

const headers = {
  "Content-Type": "application/json",
  "X-Appwrite-Project": PROJECT_ID,
  "X-Appwrite-Key": API_KEY,
};

async function api(path, method = "GET", body = null) {
  const url = `${ENDPOINT}${path}`;
  const options = {
    method,
    headers,
  };
  if (body) {
    options.body = JSON.stringify(body);
  }
  
  const response = await fetch(url, options);
  const data = await response.json();
  
  if (!response.ok) {
    throw new Error(data.message || `HTTP ${response.status}`);
  }
  return data;
}

// Wait helper
const sleep = (ms) => new Promise((resolve) => resolve(setTimeout(resolve, ms)));

// Poll until attributes are active
async function waitAttributesActive(collectionId) {
  console.log(`⏳ Waiting for attributes in collection '${collectionId}' to become active...`);
  while (true) {
    const coll = await api(`/databases/${DATABASE_ID}/collections/${collectionId}`);
    const pending = coll.attributes.filter(attr => attr.status !== "available");
    if (pending.length === 0) {
      break;
    }
    console.log(`   └─ Still processing ${pending.length} attribute(s)...`);
    await sleep(2000);
  }
}

async function createDatabase() {
  try {
    console.log("🤖 Creating Database...");
    await api("/databases", "POST", {
      databaseId: DATABASE_ID,
      name: "NAKLI BKP Database",
    });
    console.log("✅ Database created.");
  } catch (error) {
    if (error.message.includes("already exists")) {
      console.log("ℹ️ Database 'nakli_bkp_db' already exists. Continuing...");
    } else {
      throw error;
    }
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
      console.log(`   └─ Collection '${collectionId}' already exists. Continuing...`);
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

async function createIntegerAttribute(collectionId, key, required = false, min = null, max = null, defaultValue = null) {
  try {
    await api(`/databases/${DATABASE_ID}/collections/${collectionId}/attributes/integer`, "POST", {
      key,
      required,
      min,
      max,
      default: defaultValue,
    });
    console.log(`   └─ Attribute Integer: '${key}' added.`);
  } catch (error) {
    if (error.message.includes("already exists")) return;
    console.error(`   ❌ Failed to add integer attribute '${key}':`, error.message);
  }
}

async function createDatetimeAttribute(collectionId, key, required = false) {
  try {
    await api(`/databases/${DATABASE_ID}/collections/${collectionId}/attributes/datetime`, "POST", {
      key,
      required,
    });
    console.log(`   └─ Attribute Datetime: '${key}' added.`);
  } catch (error) {
    if (error.message.includes("already exists")) return;
    console.error(`   ❌ Failed to add datetime attribute '${key}':`, error.message);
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
    console.log("🚀 Starting Appwrite Database Bootstrap...");
    
    // 1. Database
    await createDatabase();

    // 2. Users Collection
    // Read: Any, Write: Allowed for authenticated users to create their document
    await createCollection("users", "Users", ["read(\"any\")", "create(\"users\")"]);
    await createStringAttribute("users", "user_id", 36, true);
    await createStringAttribute("users", "username", 100, true);
    await createStringAttribute("users", "bio", 500, false, false, "");
    await createStringAttribute("users", "avatar_url", 1000, false, false, "");
    await createStringAttribute("users", "role", 50, false, false, "user");
    await createDatetimeAttribute("users", "join_date", false);
    await createStringAttribute("users", "instagram_link", 1000, false);
    await createStringAttribute("users", "twitter_link", 1000, false);
    await createStringAttribute("users", "discord_link", 1000, false);
    await createStringAttribute("users", "reddit_link", 1000, false);

    // 3. Quizzes Collection
    await createCollection("quizzes", "Quizzes", ["read(\"any\")"]);
    await createStringAttribute("quizzes", "title", 200, true);
    await createStringAttribute("quizzes", "slug", 200, true);
    await createStringAttribute("quizzes", "description", 1000, false);
    await createBooleanAttribute("quizzes", "is_active", false, true);
    await createDatetimeAttribute("quizzes", "created_at", false);

    // 4. QuizQuestions Collection
    await createCollection("quiz_questions", "QuizQuestions", ["read(\"any\")"]);
    await createStringAttribute("quiz_questions", "quiz_id", 36, true);
    await createStringAttribute("quiz_questions", "question_text", 1000, true);
    await createStringAttribute("quiz_questions", "options", 2000, true); // JSON array
    await createStringAttribute("quiz_questions", "points_mapping", 2000, true); // JSON points mapping
    await createIntegerAttribute("quiz_questions", "order", false, 0, 1000, 0);

    // 5. QuizResults Collection
    await createCollection("quiz_results", "QuizResults", ["read(\"any\")"]);
    await createStringAttribute("quiz_results", "quiz_id", 36, true);
    await createStringAttribute("quiz_results", "user_id", 36, true);
    await createIntegerAttribute("quiz_results", "score", true, 0, 10000);
    await createStringAttribute("quiz_results", "badge", 100, true);
    await createBooleanAttribute("quiz_results", "is_public", false, true);

    // 6. Proofs Collection
    await createCollection("proofs", "Proofs", ["read(\"any\")"]);
    await createStringAttribute("proofs", "title", 250, true);
    await createStringAttribute("proofs", "slug", 250, true);
    await createStringAttribute("proofs", "description", 5000, true);
    await createStringAttribute("proofs", "image_urls", 1000, false, true); // Array of URLs
    await createStringAttribute("proofs", "youtube_ids", 100, false, true); // Array of YT video IDs
    await createStringAttribute("proofs", "tags", 100, false, true);
    await createStringAttribute("proofs", "category_id", 36, true);
    await createStringAttribute("proofs", "status", 50, false, false, "draft");
    await createBooleanAttribute("proofs", "is_featured", false, false);
    await createDatetimeAttribute("proofs", "created_at", false);

    // 7. Categories Collection
    await createCollection("categories", "Categories", ["read(\"any\")"]);
    await createStringAttribute("categories", "name", 100, true);
    await createStringAttribute("categories", "slug", 100, true);
    await createStringAttribute("categories", "description", 500, false);

    // 8. ArtistProfile Collection
    await createCollection("artist_profile", "ArtistProfile", ["read(\"any\")"]);
    await createStringAttribute("artist_profile", "name", 100, true);
    await createStringAttribute("artist_profile", "description", 2000, false);
    await createDatetimeAttribute("artist_profile", "birth_date", false);
    await createStringAttribute("artist_profile", "avatar_url", 1000, false);
    await createStringAttribute("artist_profile", "streaming_links", 2000, false); // JSON String
    await createStringAttribute("artist_profile", "social_links", 2000, false); // JSON String

    // 9. CommunityLinks Collection
    await createCollection("community_links", "CommunityLinks", ["read(\"any\")"]);
    await createStringAttribute("community_links", "title", 100, true);
    await createStringAttribute("community_links", "url", 1000, true);
    await createStringAttribute("community_links", "category", 50, true); // fan_community, developer_team
    await createStringAttribute("community_links", "platform", 50, true); // discord, reddit, etc.
    await createStringAttribute("community_links", "description", 500, false);
    await createIntegerAttribute("community_links", "order", false, 0, 1000, 0);

    // 10. HomepageConfig Collection
    await createCollection("homepage_config", "HomepageConfig", ["read(\"any\")", "write(\"users\")"]);
    await createStringAttribute("homepage_config", "config", 9999, true);

    console.log("⏳ Processing attribute creations. Waiting for completions to build indexes...");
    
    // Wait for critical collections that need indexes
    await waitAttributesActive("users");
    await createIndex("users", "user_id_idx", "key", ["user_id"]);
    await createIndex("users", "username_uniq", "unique", ["username"]);

    await waitAttributesActive("quizzes");
    await createIndex("quizzes", "slug_uniq", "unique", ["slug"]);

    await waitAttributesActive("proofs");
    await createIndex("proofs", "slug_uniq", "unique", ["slug"]);

    await waitAttributesActive("categories");
    await createIndex("categories", "slug_uniq", "unique", ["slug"]);

    console.log("\n💥 SUCCESS! All database resources, collections, and attributes initialized successfully! 💥");
    console.log("You can now build your frontend features securely.");
  } catch (error) {
    console.error("❌ Fatal Bootstrapping Error:", error.message);
  }
}

run();
