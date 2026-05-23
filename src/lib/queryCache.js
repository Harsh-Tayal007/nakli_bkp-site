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

let _currentGen = null;

function getGen() {
  if (!_currentGen) _currentGen = initGeneration();
  return _currentGen;
}

/** @type {Map<string, { data: any, expiresAt: number, gen: string }>} */
const _cache = new Map();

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
  if (!entry) return undefined;
  // Bust if session generation changed (hard reload)
  if (entry.gen !== getGen()) {
    _cache.delete(key);
    return undefined;
  }
  // Bust if TTL expired
  if (Date.now() > entry.expiresAt) {
    _cache.delete(key);
    return undefined;
  }
  return entry.data;
}

/**
 * Store a value in the cache.
 * @param {string} key
 * @param {any}    value
 * @param {number} [ttlMs]  TTL in ms. Defaults to 5 minutes.
 */
export function setCache(key, value, ttlMs = DEFAULT_TTL_MS) {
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
