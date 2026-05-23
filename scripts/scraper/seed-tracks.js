/**
 * seed-tracks.js — Seed Emiway's top tracks & lyrics into Appwrite tracks collection
 * Run: node scripts/scraper/seed-tracks.js
 */
import { Client, Databases, ID } from "node-appwrite";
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
const COLL_ID = "tracks";

const SEED_DATA = [
  {
    title: "Machayenge",
    cover_url: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=500&auto=format&fit=crop&q=60",
    spotify_url: "https://open.spotify.com/track/6g09fP4PzMuxUoxT1VqfS2",
    lyrics_raw: `Aye lala! Machayenge!
Jo nai nachta usko bhi nachayenge!
Bohot pyaar, bohot pyaar!
Organic bande hum public ko batayenge!
Hater log abhi dekho thande ho jayenge!
Bantai ki public sabse alag hila dali pura shehar
Ha ha chal machayenge!`
  },
  {
    title: "Company",
    cover_url: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&auto=format&fit=crop&q=60",
    spotify_url: "https://open.spotify.com/track/4yZp8r9yW3a4FzGgB7LwR1",
    lyrics_raw: `Kya bolti company?
Kamayele bohot money!
Apne sath nakhre nahi,
Karna toh dhang se karna
Warna patli gali se nikalna!
Apun organic, baaki sab artificial
Bantai ka flow suno, bilkul official!`
  },
  {
    title: "Kaha Par Hai",
    cover_url: "https://images.unsplash.com/photo-1498038432885-c6f3f1b912ee?w=500&auto=format&fit=crop&q=60",
    spotify_url: "https://open.spotify.com/track/3yZp7r8yW3a4FzGgB7LwR2",
    lyrics_raw: `Kaha par hai? Main toh yahi par hu!
Bantai ki public toh poore shehar par hai!
Organic flow hai, kisi ka darr nahi!
Hardwork se aaye, koi shortcut nahi!
Haters chillayein par farak kuch padta nahi
Apne toh organic views hain, koi paid ads nahi!`
  }
];

async function seed() {
  console.log("Seeding Emiway tracks...\n");
  try {
    for (const track of SEED_DATA) {
      await databases.createDocument(DB_ID, COLL_ID, ID.unique(), {
        title: track.title,
        cover_url: track.cover_url,
        spotify_url: track.spotify_url,
        lyrics_raw: track.lyrics_raw
      });
      console.log(`✅ Seeded: ${track.title}`);
    }
    console.log("\nTracks seeding complete!");
  } catch (err) {
    console.error("❌ Seeding failed:", err.message);
  }
}

seed();
