import { Client, Databases, ID } from "node-appwrite";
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
const COLL_SHOWS = process.env.VITE_APPWRITE_COLLECTION_SHOWS || "shows";
const COLL_MERCH = process.env.VITE_APPWRITE_COLLECTION_MERCH || "merch_items";
const COLL_RELEASES = process.env.VITE_APPWRITE_COLLECTION_RELEASES || "releases";

async function seedData() {
  console.log("Seeding mock data for Bantai...");

  try {
    // Seed Shows
    await databases.createDocument(DB_ID, COLL_SHOWS, ID.unique(), {
      title: "Bantai India Tour - Mumbai",
      date: "2026-08-15T19:00:00.000Z",
      location: "Jio World Garden, BKC",
      ticket_url: "https://bookmyshow.com",
      image_url: "https://images.unsplash.com/photo-1540039155732-d6741b687c08?auto=format&fit=crop&q=80&w=800",
      status: "Upcoming"
    });
    
    await databases.createDocument(DB_ID, COLL_SHOWS, ID.unique(), {
      title: "Underground Hip Hop Fest",
      date: "2026-09-02T18:00:00.000Z",
      location: "Delhi",
      ticket_url: "https://insider.in",
      image_url: "https://images.unsplash.com/photo-1459749411175-04bf5292ceea?auto=format&fit=crop&q=80&w=800",
      status: "Selling Fast"
    });

    // Seed Merch
    await databases.createDocument(DB_ID, COLL_MERCH, ID.unique(), {
      name: "BKP Classic Black Hoodie",
      price: 1499,
      url: "https://bantai.in/store",
      image_url: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&q=80&w=800",
      in_stock: true
    });

    await databases.createDocument(DB_ID, COLL_MERCH, ID.unique(), {
      name: "Represent Cap",
      price: 599,
      url: "https://bantai.in/store",
      image_url: "https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&q=80&w=800",
      in_stock: true
    });

    // Seed Releases
    await databases.createDocument(DB_ID, COLL_RELEASES, ID.unique(), {
      title: "Hard Drive Vol. 1",
      type: "Album",
      release_date: "2024-05-10",
      cover_url: "https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?auto=format&fit=crop&q=80&w=800",
      listen_url: "https://spotify.com"
    });

    await databases.createDocument(DB_ID, COLL_RELEASES, ID.unique(), {
      title: "Machayenge 5",
      type: "Single",
      release_date: "2025-01-01",
      cover_url: "https://images.unsplash.com/photo-1493225457124-a1a2a5f5f9af?auto=format&fit=crop&q=80&w=800",
      listen_url: "https://youtube.com"
    });

    console.log("Mock data seeded successfully.");
  } catch (err) {
    console.error("Error seeding data:", err);
  }
}

seedData();
