/* eslint-env node */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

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
const DATABASE_ID = "nakli_bkp_db";

if (!PROJECT_ID || !API_KEY) {
  console.error("❌ Appwrite configurations missing in .env file.");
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

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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

async function ensureStringAttribute(collectionId, key, size, required = false, isArray = false, defaultValue = null) {
  try {
    await api(`/databases/${DATABASE_ID}/collections/${collectionId}/attributes/string`, "POST", {
      key,
      size,
      required,
      array: isArray,
      default: defaultValue,
    });
    console.log(`   └─ [CREATED] Attribute String: '${key}' in '${collectionId}'`);
  } catch (error) {
    if (error.message.includes("already exists") || error.message.includes("Conflict")) {
      console.log(`   └─ [SKIP] Attribute String: '${key}' already exists`);
    } else {
      console.error(`   ❌ Failed to create string attribute '${key}':`, error.message);
    }
  }
}

async function ensureBooleanAttribute(collectionId, key, required = false, defaultValue = null) {
  try {
    await api(`/databases/${DATABASE_ID}/collections/${collectionId}/attributes/boolean`, "POST", {
      key,
      required,
      default: defaultValue,
    });
    console.log(`   └─ [CREATED] Attribute Boolean: '${key}' in '${collectionId}'`);
  } catch (error) {
    if (error.message.includes("already exists") || error.message.includes("Conflict")) {
      console.log(`   └─ [SKIP] Attribute Boolean: '${key}' already exists`);
    } else {
      console.error(`   ❌ Failed to create boolean attribute '${key}':`, error.message);
    }
  }
}

async function ensureIntegerAttribute(collectionId, key, required = false, min = null, max = null, defaultValue = null) {
  try {
    await api(`/databases/${DATABASE_ID}/collections/${collectionId}/attributes/integer`, "POST", {
      key,
      required,
      min,
      max,
      default: defaultValue,
    });
    console.log(`   └─ [CREATED] Attribute Integer: '${key}' in '${collectionId}'`);
  } catch (error) {
    if (error.message.includes("already exists") || error.message.includes("Conflict")) {
      console.log(`   └─ [SKIP] Attribute Integer: '${key}' already exists`);
    } else {
      console.error(`   ❌ Failed to create integer attribute '${key}':`, error.message);
    }
  }
}

async function ensureDatetimeAttribute(collectionId, key, required = false) {
  try {
    await api(`/databases/${DATABASE_ID}/collections/${collectionId}/attributes/datetime`, "POST", {
      key,
      required,
    });
    console.log(`   └─ [CREATED] Attribute Datetime: '${key}' in '${collectionId}'`);
  } catch (error) {
    if (error.message.includes("already exists") || error.message.includes("Conflict")) {
      console.log(`   └─ [SKIP] Attribute Datetime: '${key}' already exists`);
    } else {
      console.error(`   ❌ Failed to create datetime attribute '${key}':`, error.message);
    }
  }
}

async function ensureIndex(collectionId, key, type, attributes, orders = []) {
  try {
    await api(`/databases/${DATABASE_ID}/collections/${collectionId}/indexes`, "POST", {
      key,
      type,
      attributes,
      orders,
    });
    console.log(`   └─ [CREATED] Index '${key}' (${type}) on '${collectionId}'`);
  } catch (error) {
    if (error.message.includes("already exists") || error.message.includes("Conflict")) {
      console.log(`   └─ [SKIP] Index '${key}' already exists`);
    } else {
      console.error(`   ❌ Failed to create index '${key}':`, error.message);
    }
  }
}

async function run() {
  try {
    console.log("🚀 Starting Quiz Schema Migration...");

    // 1. Quizzes Collection additions
    console.log("\n📦 Adding fields to 'quizzes' collection...");
    await ensureStringAttribute("quizzes", "category", 100, false, false, "Individual");
    await ensureBooleanAttribute("quizzes", "is_featured", false, false);
    await ensureIntegerAttribute("quizzes", "xp_reward", false, 0, 10000, 0);
    await ensureStringAttribute("quizzes", "schedule_type", 50, false, false, "always");
    await ensureDatetimeAttribute("quizzes", "schedule_start", false);
    await ensureDatetimeAttribute("quizzes", "schedule_end", false);
    await ensureStringAttribute("quizzes", "schedule_timezone", 100, false, false, "Asia/Kolkata");
    await ensureStringAttribute("quizzes", "recurring_frequency", 50, false, false, "none");
    await ensureStringAttribute("quizzes", "recurring_start_time", 50, false, false, "");
    await ensureStringAttribute("quizzes", "recurring_end_time", 50, false, false, "");
    await ensureStringAttribute("quizzes", "recurring_days", 200, false, false, "");
    await ensureIntegerAttribute("quizzes", "time_limit_seconds", false, 0, 100000, 0);
    await ensureBooleanAttribute("quizzes", "show_correct_answers", false, false);
    await ensureDatetimeAttribute("quizzes", "archived_at", false);

    // 2. Quiz Results Collection additions
    console.log("\n📦 Adding fields to 'quiz_results' collection...");
    await ensureIntegerAttribute("quiz_results", "xp_awarded", false, 0, 10000, 0);
    await ensureBooleanAttribute("quiz_results", "is_first_attempt", false, true);
    await ensureStringAttribute("quiz_results", "verification_code", 100, false, false, "");
    await ensureIntegerAttribute("quiz_results", "time_taken_seconds", false, 0, 100000, 0);
    await ensureDatetimeAttribute("quiz_results", "completed_at", false);

    // 3. Quiz Questions Collection additions
    console.log("\n📦 Adding fields to 'quiz_questions' collection...");
    await ensureIntegerAttribute("quiz_questions", "correct_option_index", false, 0, 10, 0);
    await ensureStringAttribute("quiz_questions", "explanation", 2000, false, false, "");
    await ensureStringAttribute("quiz_questions", "image_url", 1000, false, false, "");

    // 4. XP History Collection Creation
    console.log("\n📦 Creating 'xp_history' collection...");
    await createCollection("xp_history", "XP History", ["read(\"any\")", "create(\"users\")"]);
    await ensureStringAttribute("xp_history", "user_id", 36, true);
    await ensureIntegerAttribute("xp_history", "amount", true, -10000, 10000);
    await ensureStringAttribute("xp_history", "reason", 500, true);
    await ensureDatetimeAttribute("xp_history", "timestamp", true);

    // 4b. Daily Questions Collection Creation
    console.log("\n📦 Creating 'daily_questions' collection...");
    await createCollection("daily_questions", "Daily Questions", ["read(\"any\")"]);
    await ensureStringAttribute("daily_questions", "question_text", 2000, true);
    await ensureStringAttribute("daily_questions", "options", 2000, true);
    await ensureStringAttribute("daily_questions", "points_mapping", 1000, true);
    await ensureIntegerAttribute("daily_questions", "correct_option_index", true, 0, 10);
    await ensureStringAttribute("daily_questions", "explanation", 2000, false, false, "");
    await ensureStringAttribute("daily_questions", "image_url", 1000, false, false, "");
    await ensureBooleanAttribute("daily_questions", "is_active", false, true);
    await ensureBooleanAttribute("daily_questions", "is_featured", false, false);
    await ensureBooleanAttribute("daily_questions", "show_correct_answers", false, false);
    await ensureIntegerAttribute("daily_questions", "xp_reward", false, 0, 10000, 0);
    await ensureStringAttribute("daily_questions", "schedule_type", 50, false, false, "always");
    await ensureStringAttribute("daily_questions", "schedule_start", 100, false, false, "");
    await ensureStringAttribute("daily_questions", "schedule_end", 100, false, false, "");
    await ensureStringAttribute("daily_questions", "schedule_timezone", 100, false, false, "Asia/Kolkata");
    await ensureStringAttribute("daily_questions", "recurring_frequency", 50, false, false, "none");
    await ensureStringAttribute("daily_questions", "recurring_start_time", 50, false, false, "");
    await ensureStringAttribute("daily_questions", "recurring_end_time", 50, false, false, "");
    await ensureStringAttribute("daily_questions", "recurring_days", 200, false, false, "");
    await ensureStringAttribute("daily_questions", "archived_at", 100, false, false, "");

    // Wait for Appwrite to apply creations
    console.log("\n⏳ Waiting for attributes to index and process...");
    await waitAttributesActive("quizzes");
    await waitAttributesActive("quiz_results");
    await waitAttributesActive("quiz_questions");
    await waitAttributesActive("xp_history");
    await waitAttributesActive("daily_questions");

    // 5. Creating indexes
    console.log("\n⚡ Building Indexes...");
    await ensureIndex("quiz_results", "user_quiz_idx", "unique", ["user_id", "quiz_id"], ["ASC", "ASC"]);
    await ensureIndex("xp_history", "user_time_idx", "key", ["user_id", "timestamp"], ["ASC", "DESC"]);

    console.log("\n🎉 Migration Completed Successfully! 🎉\n");
    process.exit(0);
  } catch (error) {
    console.error("\n❌ Migration script failed with fatal error:", error.message);
    process.exit(1);
  }
}

run();
