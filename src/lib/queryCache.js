/**
 * queryCache.js — Session-scoped in-memory query cache
 *
 * Rules:
 *  - Data is cached in memory only (Map). Fast, zero-serialisation overhead.
 *  - A generation ID is written to sessionStorage on each hard page reload.
 *    When the generation changes the in-memory map is wiped → all pages
 *    re-fetch fresh data after F5 / Ctrl+R.
 *  - Data is NOT pre-fetched; it is cached lazily the first time a page
 *    is visited within the session.
 *  - Entries expire after their TTL (default 5 min). Stale entries are
 *    re-fetched transparently on the next navigation.
 */

const SESSION_GEN_KEY = "hb_cache_gen";

/* ─── Generate a new session ID on every hard reload ─────────── */
function initGeneration() {
  const stored = sessionStorage.getItem(SESSION_GEN_KEY);
  const loaded = performance.getEntriesByType("navigation")[0]?.type;
  // "reload" = hard refresh; absence means new tab. Both bust the cache.
  if (!stored || loaded === "reload") {
    const gen = Date.now().toString(36);
    sessionStorage.setItem(SESSION_GEN_KEY, gen);
    return gen;
  }
  return stored;
}

let parentScope = null;
try {
  if (typeof window !== "undefined" && window.parent && window.parent !== window) {
    // Probe parent window to check same-origin safety
    const probe = window.parent.location.href;
    parentScope = window.parent;
  }
} catch (e) {
  // Cross-origin context - fallback to local window scope
}

const globalScope = parentScope || (typeof window !== "undefined" ? window : globalThis);

function getGen() {
  if (!globalScope.__hb_query_gen__) {
    globalScope.__hb_query_gen__ = initGeneration();
  }
  return globalScope.__hb_query_gen__;
}

/** @type {Map<string, { data: any, expiresAt: number, gen: string }>} */
if (!globalScope.__hb_query_cache__) {
  globalScope.__hb_query_cache__ = new Map();
}
const _cache = globalScope.__hb_query_cache__;

const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 minutes

/* ─── Public API ───────────────────────────────────────────────── */

/**
 * Build a deterministic, readable cache key from parts.
 * @param  {...string} parts
 * @returns {string}
 */
export function cacheKey(...parts) {
  return parts.join("::");
}

/**
 * Read a cache entry. Returns the cached value or `undefined` if missing/expired/stale.
 * @param {string} key
 * @returns {any | undefined}
 */
export function getCache(key) {
  const entry = _cache.get(key);
  if (!entry) {
    console.log(`[Cache MISS] key="${key}" (not found)`);
    return undefined;
  }
  // Bust if session generation changed (hard reload)
  if (entry.gen !== getGen()) {
    console.log(`[Cache MISS] key="${key}" (generation mismatch: entry=${entry.gen} current=${getGen()})`);
    _cache.delete(key);
    return undefined;
  }
  // Bust if TTL expired
  if (Date.now() > entry.expiresAt) {
    console.log(`[Cache MISS] key="${key}" (expired)`);
    _cache.delete(key);
    return undefined;
  }
  console.log(`[Cache HIT] key="${key}"`);
  return entry.data;
}

/**
 * Store a value in the cache.
 * @param {string} key
 * @param {any}    value
 * @param {number} [ttlMs]  TTL in ms. Defaults to 5 minutes.
 */
export function setCache(key, value, ttlMs = DEFAULT_TTL_MS) {
  console.log(`[Cache SET] key="${key}" ttl=${ttlMs}ms`);
  _cache.set(key, {
    data: value,
    expiresAt: Date.now() + ttlMs,
    gen: getGen(),
  });
}

/**
 * Invalidate cache entries.
 * @param {string} [prefix]  If provided, only keys starting with this prefix
 *                           are cleared. If omitted, the entire cache is cleared.
 */
export function clearCache(prefix) {
  if (!prefix) {
    _cache.clear();
    return;
  }
  for (const key of _cache.keys()) {
    if (key.startsWith(prefix)) _cache.delete(key);
  }
}

if (!globalScope.__hb_query_in_flight__) {
  globalScope.__hb_query_in_flight__ = new Map();
}
const _inFlight = globalScope.__hb_query_in_flight__;

/**
 * Executes asyncFn and caches its resolved value. If a request for the same key
 * is already in progress, returns the existing in-flight promise to prevent duplicates.
 * @param {string} key
 * @param {() => Promise<any>} asyncFn
 * @param {number} [ttlMs]
 * @returns {Promise<any>}
 */
export async function getOrFetch(key, asyncFn, ttlMs = DEFAULT_TTL_MS) {
  // Check if cache has a valid hit
  const cached = getCache(key);
  if (cached !== undefined) return cached;

  // Check if there is an in-flight promise for this key
  if (_inFlight.has(key)) {
    return _inFlight.get(key);
  }

  // Create new fetch promise
  const promise = asyncFn()
    .then((result) => {
      _inFlight.delete(key);
      setCache(key, result, ttlMs);
      return result;
    })
    .catch((err) => {
      _inFlight.delete(key);
      throw err;
    });

  _inFlight.set(key, promise);
  return promise;
}
