import { chromium } from "playwright";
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
  // Ensure APPWRITE_API_KEY is an API key with server-side read/write permissions
  .setKey(process.env.APPWRITE_API_KEY);

const databases = new Databases(client);

const DB_ID = process.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLL_SHOWS = process.env.VITE_APPWRITE_COLLECTION_SHOWS || "shows";
const COLL_MERCH = process.env.VITE_APPWRITE_COLLECTION_MERCH || "merch_items";
const COLL_RELEASES = process.env.VITE_APPWRITE_COLLECTION_RELEASES || "releases";

async function runScraper() {
  console.log("Starting Bantai Scraper...");
  
  // NOTE: This is a scaffold. Inspect bantai.in to adjust the precise selectors.
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    // 1. Scrape Merch from actual links
    console.log("Scraping merch from bantai.in collections...");
    
    const merchUrls = [
      'https://bantai.in/collections/merchandise',
      'https://bantai.in/collections/drvn'
    ];

    for (const url of merchUrls) {
      console.log(`Navigating to ${url}...`);
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      
      // Attempt to extract Shopify products
      // Most shopify themes use product-card, grid-item, grid-product
      const items = await page.evaluate((sourceUrl) => {
         const products = [];
         
         // Generic selectors that cover 90% of Shopify/Custom stores
         const cards = document.querySelectorAll('.product-card, .grid-item, .grid-product, li.grid__item');
         
         cards.forEach(card => {
           // Find Title
           const titleEl = card.querySelector('.product-card__title, .grid-product__title, .card-information__text, h3');
           const name = titleEl ? titleEl.innerText.trim() : 'Unknown Item';
           
           // Find Price
           const priceEl = card.querySelector('.price, .grid-product__price, .price-item');
           let priceStr = priceEl ? priceEl.innerText.replace(/[^0-9.]/g, '') : '0';
           const price = parseInt(priceStr, 10) || 0;
           
           // Find Link
           const linkEl = card.querySelector('a');
           let itemUrl = sourceUrl;
           if (linkEl && linkEl.href) {
             itemUrl = linkEl.href;
           }

           // Find Image
           const imgEl = card.querySelector('img');
           let image_url = 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&q=80&w=800'; // Default fallback
           if (imgEl) {
             image_url = imgEl.src || imgEl.getAttribute('data-src') || image_url;
             if (image_url.startsWith('//')) {
               image_url = 'https:' + image_url;
             }
           }

           // Check Stock
           const soldOutBadge = card.querySelector('.badge--sold-out, .sold-out, [data-sold-out="true"]');
           const in_stock = !soldOutBadge;

           if (name && name !== 'Unknown Item') {
             products.push({
               name,
               price,
               url: itemUrl,
               image_url,
               in_stock
             });
           }
         });
         
         return products;
      }, url);

      console.log(`Found ${items.length} items on ${url}`);

      for (const item of items) {
        try {
          // We use ID.unique() for now, but in production you'd check if the URL already exists
          await databases.createDocument(DB_ID, COLL_MERCH, ID.unique(), item);
          console.log(`✅ Saved: ${item.name}`);
        } catch (dbErr) {
          console.error(`Failed to save ${item.name}:`, dbErr.message);
        }
      }
    }

    // 2. Scrape Releases (Placeholder)
    console.log("Scraping music releases from bantai.in/music...");
    /*
    await page.goto('https://bantai.in/music');
    const releases = await page.evaluate(() => {
       // DOM scraping logic
       return [];
    });
    */
    
    console.log("Scraping completed successfully.");
  } catch (err) {
    console.error("Scraping error:", err);
  } finally {
    await browser.close();
  }
}

runScraper();
