// Cloudflare Worker: bantai-merch-scraper
// Environment variables (Worker Settings → Variables):
//   APPWRITE_ENDPOINT     = https://sfo.cloud.appwrite.io/v1 (or your endpoint)
//   APPWRITE_PROJECT_ID   = your_project_id
//   APPWRITE_API_KEY      = your_server_api_key
//   DATABASE_ID           = nakli_bkp_db
//   MERCH_COLLECTION_ID   = merch_items
//   ALLOWED_ORIGIN        = *

// ── Appwrite helpers ──────────────────────────────────────────────────────────

function appwriteHeaders(env) {
  return {
    "X-Appwrite-Project": env.APPWRITE_PROJECT_ID,
    "X-Appwrite-Key":     env.APPWRITE_API_KEY,
    "Content-Type":       "application/json",
  }
}

async function appwriteCreateDocument(env, collectionId, data) {
  const url = `${env.APPWRITE_ENDPOINT}/databases/${env.DATABASE_ID}/collections/${collectionId}/documents`
  const r = await fetch(url, {
    method: "POST",
    headers: appwriteHeaders(env),
    body: JSON.stringify({ documentId: "unique()", data }),
  })
  const result = await r.json()
  if (!r.ok) throw new Error(result.message || `Create failed: ${r.status}`)
  return result
}

// ── Scraping Logic ────────────────────────────────────────────────────────────

// Attempts to fetch the Shopify JSON endpoint directly which is much cleaner
async function fetchShopifyJson(collectionUrl) {
  try {
    const jsonUrl = `${collectionUrl}/products.json?limit=50`;
    const resp = await fetch(jsonUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; BantaiScraper/1.0)" }
    });
    
    if (!resp.ok) return null;
    
    const data = await resp.json();
    if (!data.products) return null;

    return data.products.map(prod => {
      return {
        name: prod.title,
        price: prod.variants && prod.variants[0] ? parseFloat(prod.variants[0].price) : 0,
        url: `https://bantai.in/products/${prod.handle}`,
        image_url: prod.images && prod.images[0] ? prod.images[0].src : "",
        in_stock: prod.variants && prod.variants[0] ? prod.variants[0].available : true
      };
    });
  } catch (err) {
    return null;
  }
}

// ── CORS ──────────────────────────────────────────────────────────────────────

function corsHeaders(env) {
  return {
    "Access-Control-Allow-Origin":  env.ALLOWED_ORIGIN || "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  }
}

function jsonResponse(data, status = 200, env) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders(env) },
  })
}

// ── Main ──────────────────────────────────────────────────────────────────────

export default {
  // Can be invoked manually via HTTP POST
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders(env) })
    }
    if (request.method !== "POST") {
      return jsonResponse({ error: "POST only" }, 405, env)
    }

    return await this.runScraper(env);
  },

  // Can be invoked via Scheduled Cron triggers in Cloudflare
  async scheduled(event, env, ctx) {
    ctx.waitUntil(this.runScraper(env));
  },

  async runScraper(env) {
    const targets = [
      'https://bantai.in/collections/merchandise',
      'https://bantai.in/collections/drvn'
    ];

    const results = [];
    let totalSaved = 0;

    for (const url of targets) {
      let products = await fetchShopifyJson(url);
      
      // If JSON fails, fallback to HTML parsing using HTMLRewriter could be added here
      if (!products) {
        results.push({ url, status: "failed", error: "Could not extract products" });
        continue;
      }

      // ⚠️ CLOUDFLARE FREE TIER LIMIT: Max 50 subrequests per worker execution!
      // We limit to 20 items per category so we don't exceed 40 subrequests + 2 initial fetches.
      products = products.slice(0, 20);

      let savedCount = 0;
      for (const prod of products) {
        try {
          await appwriteCreateDocument(env, env.MERCH_COLLECTION_ID || "merch_items", prod);
          savedCount++;
          totalSaved++;
        } catch (e) {
          console.error(`Error saving ${prod.name}:`, e.message);
        }
      }
      
      results.push({ url, items_found: products.length, items_saved: savedCount });
    }

    return jsonResponse({ success: true, total_saved: totalSaved, details: results }, 200, env);
  }
}
