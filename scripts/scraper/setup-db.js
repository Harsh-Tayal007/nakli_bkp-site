import { Client, Databases } from "node-appwrite";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

// Load the root .env file
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const client = new Client()
  .setEndpoint(process.env.VITE_APPWRITE_ENDPOINT)
  .setProject(process.env.VITE_APPWRITE_PROJECT_ID)
  .setKey(process.env.APPWRITE_API_KEY);

const databases = new Databases(client);

const DB_ID = process.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLL_USERS = process.env.VITE_APPWRITE_COLLECTION_USERS || "users";

const newCollections = [
  { id: process.env.VITE_APPWRITE_COLLECTION_SHOWS || "shows", name: "Shows" },
  { id: process.env.VITE_APPWRITE_COLLECTION_MERCH || "merch_items", name: "Merch Items" },
  { id: process.env.VITE_APPWRITE_COLLECTION_RELEASES || "releases", name: "Releases" },
  { id: process.env.VITE_APPWRITE_COLLECTION_NOTIFICATIONS || "notifications", name: "Notifications" }
];

async function setup() {
  console.log("Setting up Appwrite Database...");

  // 1. Update Users Collection
  console.log(`\nAdding fields to ${COLL_USERS} collection...`);
  const attributes = [
    { type: 'integer', key: 'xp', required: false, default: 0, min: 0, max: 10000000 },
    { type: 'string', key: 'rank', size: 50, required: false, default: 'Nakli' },
    { type: 'integer', key: 'streak_days', required: false, default: 0, min: 0, max: 100000 },
    { type: 'string', key: 'last_login_date', size: 50, required: false, default: '' },
    { type: 'integer', key: 'streak_freeze_count', required: false, default: 0, min: 0, max: 1000 }
  ];

  for (const attr of attributes) {
    try {
      if (attr.type === 'integer') {
        await databases.createIntegerAttribute(DB_ID, COLL_USERS, attr.key, attr.required, attr.min, attr.max, attr.default);
      } else {
        await databases.createStringAttribute(DB_ID, COLL_USERS, attr.key, attr.size, attr.required, attr.default);
      }
      console.log(`✅ Created attribute: ${attr.key}`);
    } catch (err) {
      if (err.code === 409) {
        console.log(`⚠️ Attribute ${attr.key} already exists.`);
      } else {
        console.error(`❌ Failed to create attribute ${attr.key}:`, err.message);
      }
    }
  }

  // 2. Create New Collections
  console.log(`\nCreating new collections...`);
  for (const coll of newCollections) {
    try {
      await databases.createCollection(DB_ID, coll.id, coll.name);
      console.log(`✅ Created collection: ${coll.name} (${coll.id})`);
    } catch (err) {
      if (err.code === 409) {
        console.log(`⚠️ Collection ${coll.id} already exists.`);
      } else {
        console.error(`❌ Failed to create collection ${coll.id}:`, err.message);
      }
    }
  }

  // 3. Create Merch Attributes
  console.log(`\nAdding fields to ${process.env.VITE_APPWRITE_COLLECTION_MERCH || "merch_items"} collection...`);
  const merchAttributes = [
    { type: 'string', key: 'name', size: 255, required: true },
    { type: 'double', key: 'price', required: false, default: 0, min: 0, max: 1000000 },
    { type: 'string', key: 'url', size: 1000, required: true },
    { type: 'string', key: 'image_url', size: 1000, required: false, default: '' },
    { type: 'boolean', key: 'in_stock', required: false, default: true }
  ];

  for (const attr of merchAttributes) {
    try {
      if (attr.type === 'string') {
        await databases.createStringAttribute(DB_ID, process.env.VITE_APPWRITE_COLLECTION_MERCH || "merch_items", attr.key, attr.size, attr.required, attr.default);
      } else if (attr.type === 'double') {
        await databases.createFloatAttribute(DB_ID, process.env.VITE_APPWRITE_COLLECTION_MERCH || "merch_items", attr.key, attr.required, attr.min, attr.max, attr.default);
      } else if (attr.type === 'boolean') {
        await databases.createBooleanAttribute(DB_ID, process.env.VITE_APPWRITE_COLLECTION_MERCH || "merch_items", attr.key, attr.required, attr.default);
      }
      console.log(`✅ Created attribute: ${attr.key}`);
    } catch (err) {
      if (err.code === 409) {
        console.log(`⚠️ Attribute ${attr.key} already exists.`);
      } else {
        console.error(`❌ Failed to create attribute ${attr.key}:`, err.message);
      }
    }
  }

  // 4. Add carousel_autoplay to artist_profile
  const ARTIST_COLL = process.env.VITE_APPWRITE_COLLECTION_ARTIST_PROFILE || "artist_profile";
  console.log(`\nAdding fields to ${ARTIST_COLL} collection...`);
  try {
    await databases.createBooleanAttribute(DB_ID, ARTIST_COLL, "carousel_autoplay", false, true);
    console.log("✅ Created attribute: carousel_autoplay");
  } catch (err) {
    if (err.code === 409) {
      console.log("⚠️ Attribute carousel_autoplay already exists.");
    } else {
      console.error("❌ Failed to create attribute carousel_autoplay:", err.message);
    }
  }

  // 5. Add attributes to releases collection
  const RELEASES_COLL = process.env.VITE_APPWRITE_COLLECTION_RELEASES || "releases";
  console.log(`\nAdding fields to ${RELEASES_COLL} collection...`);
  const releasesAttributes = [
    { type: 'string',  key: 'title',        size: 255,  required: true },
    { type: 'string',  key: 'type',         size: 50,   required: false, default: 'Single' },
    { type: 'string',  key: 'release_date', size: 50,   required: false, default: '' },
    { type: 'string',  key: 'cover_url',    size: 1000, required: false, default: '' },
    { type: 'string',  key: 'listen_url',   size: 1000, required: false, default: '' },
  ];
  for (const attr of releasesAttributes) {
    try {
      await databases.createStringAttribute(DB_ID, RELEASES_COLL, attr.key, attr.size, attr.required, attr.default);
      console.log(`✅ Created attribute: ${attr.key}`);
    } catch (err) {
      if (err.code === 409) console.log(`⚠️ Attribute ${attr.key} already exists.`);
      else console.error(`❌ Failed:`, err.message);
    }
  }

  // 6. Homepage Config collection setup
  const HOMEPAGE_COLL = "homepage_config";
  console.log(`\nCreating ${HOMEPAGE_COLL} collection...`);
  try {
    await databases.createCollection(DB_ID, HOMEPAGE_COLL, "Homepage Config", [
      `read("any")`,
      `create("users")`,
      `update("users")`,
      `delete("users")`,
    ]);
    console.log(`✅ Created collection: Homepage Config (${HOMEPAGE_COLL})`);
  } catch (err) {
    if (err.code === 409) console.log(`⚠️ Collection ${HOMEPAGE_COLL} already exists.`);
    else console.error(`❌ Failed to create collection:`, err.message);
  }

  try {
    await databases.createStringAttribute(DB_ID, HOMEPAGE_COLL, "config", 9999, true);
    console.log("✅ Created attribute: config");
  } catch (err) {
    if (err.code === 409) console.log("⚠️ Attribute config already exists.");
    else console.error("❌ Failed to create attribute config:", err.message);
  }

  console.log("\nSetup complete! Note: You might need to wait 1-2 minutes for Appwrite to apply the new attributes.");
}

setup();
