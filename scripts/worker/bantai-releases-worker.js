// Cloudflare Worker: bantai-releases-scraper
// Fetches Emiway Bantai's latest releases from Spotify Web API
// and stores them in Appwrite.
//
// Environment variables (Worker Settings → Variables):
//   SPOTIFY_CLIENT_ID     = your_spotify_client_id
//   SPOTIFY_CLIENT_SECRET = your_spotify_client_secret
//   ARTIST_ID             = 0y5NUC58tr4v24gJ8SCCN8   (Emiway Bantai)
//   APPWRITE_ENDPOINT     = https://sfo.cloud.appwrite.io/v1
//   APPWRITE_PROJECT_ID   = your_project_id
//   APPWRITE_API_KEY      = your_server_api_key
//   DATABASE_ID           = nakli_bkp_db
//   RELEASES_COLLECTION   = releases
//   ALLOWED_ORIGIN        = *
//
// Cron trigger: 0 */6 * * *  (every 6 hours)

// ── Appwrite helpers ────────────────────────────────────────────
function appwriteHeaders(env) {
  return {
    "X-Appwrite-Project": env.APPWRITE_PROJECT_ID,
    "X-Appwrite-Key":     env.APPWRITE_API_KEY,
    "Content-Type":       "application/json",
  };
}

async function appwriteListDocuments(env, collectionId) {
  const url = `${env.APPWRITE_ENDPOINT}/databases/${env.DATABASE_ID}/collections/${collectionId}/documents`;
  const r = await fetch(url, { headers: appwriteHeaders(env) });
  if (!r.ok) {
    const errText = await r.text();
    throw new Error(`Appwrite list failed: ${r.status} - ${errText}`);
  }
  return (await r.json()).documents || [];
}

async function appwriteDeleteDocument(env, collectionId, docId) {
  const url = `${env.APPWRITE_ENDPOINT}/databases/${env.DATABASE_ID}/collections/${collectionId}/documents/${docId}`;
  await fetch(url, { method: "DELETE", headers: appwriteHeaders(env) });
}

async function appwriteCreateDocument(env, collectionId, data) {
  const url = `${env.APPWRITE_ENDPOINT}/databases/${env.DATABASE_ID}/collections/${collectionId}/documents`;
  const r = await fetch(url, {
    method: "POST",
    headers: appwriteHeaders(env),
    body: JSON.stringify({ documentId: "unique()", data }),
  });
  if (!r.ok) {
    const err = await r.json().catch(() => ({}));
    throw new Error(err.message || `Appwrite create failed: ${r.status}`);
  }
  return r.json();
}

// ── Spotify helpers ─────────────────────────────────────────────
async function getSpotifyToken(env) {
  const creds = btoa(`${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`);
  const r = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "Authorization": `Basic ${creds}`,
      "Content-Type":  "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  if (!r.ok) throw new Error(`Spotify auth failed: ${r.status}`);
  const data = await r.json();
  return data.access_token;
}

async function fetchArtistAlbumsAndSingles(token, artistId) {
  const headers = { "Authorization": `Bearer ${token}` };
  
  // 1. Fetch latest 5 albums
  const albumsUrl = `https://api.spotify.com/v1/artists/${artistId}/albums`
    + `?include_groups=album&market=IN&limit=5`;
  const albumsResp = await fetch(albumsUrl, { headers });
  let albums = [];
  if (albumsResp.ok) {
    albums = (await albumsResp.json()).items || [];
  } else {
    console.error("Albums outline fetch failed:", albumsResp.status);
  }

  // 2. Fetch latest 5 singles
  const singlesUrl = `https://api.spotify.com/v1/artists/${artistId}/albums`
    + `?include_groups=single&market=IN&limit=5`;
  const singlesResp = await fetch(singlesUrl, { headers });
  let singles = [];
  if (singlesResp.ok) {
    singles = (await singlesResp.json()).items || [];
  } else {
    console.error("Singles outline fetch failed:", singlesResp.status);
  }

  // 3. Merge and sort by release date descending
  const merged = [...albums, ...singles];
  merged.sort((a, b) => new Date(b.release_date) - new Date(a.release_date));

  // Return the top 6 absolute newest outlines
  return merged.slice(0, 6);
}

async function fetchSingleAlbum(token, albumId) {
  const url = `https://api.spotify.com/v1/albums/${albumId}`;
  const r = await fetch(url, {
    headers: { "Authorization": `Bearer ${token}` },
  });
  if (!r.ok) {
    const errText = await r.text();
    throw new Error(`Spotify album fetch failed for ${albumId}: ${r.status} - ${errText}`);
  }
  return r.json();
}

// ── CORS ─────────────────────────────────────────────────────────
function corsHeaders(env) {
  return {
    "Access-Control-Allow-Origin":  env?.ALLOWED_ORIGIN || "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}

function jsonResponse(body, status, env) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders(env),
    },
  });
}

// ── Main handler ─────────────────────────────────────────────────
export default {
  // Called by HTTP POST (admin "Sync" button)
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(env),
      });
    }
    if (request.method !== "POST")    return jsonResponse({ error: "POST only" }, 405, env);

    return syncReleases(env);
  },

  // Called by Cloudflare Cron
  async scheduled(event, env, ctx) {
    ctx.waitUntil(syncReleases(env));
  },
};

async function syncReleases(env) {
  try {
    const artistId = (env.ARTIST_ID || "0y5NUC58tr4v24gJ8SCCN8").trim();
    const collectionId = (env.RELEASES_COLLECTION || "releases").trim();

    // 1. Get Spotify access token
    const token = await getSpotifyToken(env);
    console.log("✅ Spotify token obtained");

    // 2. Fetch latest albums/singles from Spotify (outlines)
    const albumsList = await fetchArtistAlbumsAndSingles(token, artistId);
    console.log(`✅ Fetched ${albumsList.length} release outlines from Spotify`);

    // 3. Fetch full album details including tracklists one by one
    const fullAlbums = [];
    for (const outline of albumsList) {
      try {
        const album = await fetchSingleAlbum(token, outline.id);
        fullAlbums.push(album);
        console.log(`✅ Fetched details for: ${album.name}`);
      } catch (err) {
        console.error(`❌ Failed to fetch details for album ${outline.id}:`, err.message);
      }
    }
    console.log(`✅ Loaded ${fullAlbums.length} albums/singles with tracklists`);

    // 4. Extract songs and albums
    const toSave = [];
    for (const album of fullAlbums) {
      if (!album) continue;

      const isSingle = album.album_type === "single" || (album.tracks?.items && album.tracks.items.length <= 2);

      if (isSingle) {
        // For singles, save individual tracks as "Single"
        if (album.tracks?.items) {
          for (const track of album.tracks.items) {
            toSave.push({
              title:        track.name,
              type:         "Single",
              release_date: album.release_date,
              cover_url:    album.images?.[0]?.url || "",
              listen_url:   track.external_urls?.spotify || album.external_urls?.spotify || "",
            });
          }
        }
      } else {
        // For full albums, save the album itself...
        toSave.push({
          title:        album.name,
          type:         "Album",
          release_date: album.release_date,
          cover_url:    album.images?.[0]?.url || "",
          listen_url:   album.external_urls?.spotify || "",
        });

        // ...and save up to the first 3 songs of that album as "Song"
        if (album.tracks?.items) {
          const tracksToSave = album.tracks.items.slice(0, 3);
          for (const track of tracksToSave) {
            toSave.push({
              title:        track.name,
              type:         "Song",
              release_date: album.release_date,
              cover_url:    album.images?.[0]?.url || "",
              listen_url:   track.external_urls?.spotify || "",
            });
          }
        }
      }
    }

    // Sort by release date descending (newest first)
    toSave.sort((a, b) => new Date(b.release_date) - new Date(a.release_date));

    // Limit to top 12 items to prevent exceeding Cloudflare subrequest limits (max 50)
    const finalToSave = toSave.slice(0, 12);

    // 5. Clear existing releases from Appwrite
    const existing = await appwriteListDocuments(env, collectionId);
    for (const doc of existing) {
      await appwriteDeleteDocument(env, collectionId, doc.$id);
    }
    console.log(`🗑️ Cleared ${existing.length} old releases`);

    // 6. Save fresh releases to Appwrite
    let savedCount = 0;
    for (const item of finalToSave) {
      try {
        await appwriteCreateDocument(env, collectionId, item);
        savedCount++;
        console.log(`✅ Saved: ${item.title} (${item.type})`);
      } catch (e) {
        console.error(`❌ Error saving ${item.title}:`, e.message);
      }
    }

    return jsonResponse({
      success:       true,
      total_fetched: toSave.length,
      total_saved:   savedCount,
    }, 200, env);
  } catch (err) {
    console.error("syncReleases fatal error:", err.message);
    return jsonResponse({ success: false, error: err.message }, 500, env);
  }
}
