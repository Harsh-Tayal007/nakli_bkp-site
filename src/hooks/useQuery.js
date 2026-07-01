/**
 * useQuery.js — Data-fetching hook with transparent query cache
 *
 * Drop-in replacement for the useEffect + useState(loading) pattern.
 * Data is only fetched when the component actually mounts (lazy / on-demand).
 * Subsequent navigations back to the same page serve the cache instantly.
 *
 * Usage:
 *   const { data, loading, error, refetch } = useQuery(
 *     cacheKey("archive", "proofs"),
 *     () => databases.listDocuments(DB_ID, COLL_ID),
 *     { ttl: 5 * 60 * 1000 }   // optional — default 5 min
 *   );
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { getCache, setCache, getOrFetch } from "@/lib/queryCache";

/**
 * @template T
 * @param {string}                   key      Stable cache key (use cacheKey() helper)
 * @param {() => Promise<T>}         asyncFn  Async function that fetches and returns data
 * @param {{ ttl?: number, enabled?: boolean, deps?: any[] }} [options]
 * @returns {{ data: T|null, loading: boolean, error: string|null, refetch: () => void }}
 */
export function useQuery(key, asyncFn, options = {}) {
  const { ttl, enabled = true, deps = [] } = options;

  // Check cache synchronously before first render to avoid flash of loading state
  const cached = enabled ? getCache(key) : undefined;

  const [data,    setData]    = useState(cached ?? null);
  const [loading, setLoading] = useState(enabled && cached === undefined);
  const [error,   setError]   = useState(null);

  // Keep a stable ref to asyncFn so we don't re-run on every render
  const asyncFnRef = useRef(asyncFn);
  asyncFnRef.current = asyncFn;

  const run = useCallback(
    async (force = false) => {
      if (!enabled) return;

      // Cache hit — serve instantly, skip the fetch entirely
      if (!force) {
        const hit = getCache(key);
        if (hit !== undefined) {
          setData(hit);
          setLoading(false);
          return;
        }
      }

      setLoading(true);
      setError(null);
      try {
        const result = force
          ? await asyncFnRef.current().then(res => { setCache(key, res, ttl); return res; })
          : await getOrFetch(key, asyncFnRef.current, ttl);
        setData(result);
      } catch (err) {
        console.error(`[useQuery] key="${key}"`, err);
        setError(err?.message || "Failed to load data.");
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, enabled, ttl, ...deps]
  );

  useEffect(() => {
    run();
  }, [run]);

  /** Force a fresh fetch bypassing the cache (e.g. pull-to-refresh) */
  const refetch = useCallback(() => run(true), [run]);

  return { data, loading, error, refetch, setData };
}
