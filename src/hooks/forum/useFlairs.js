import { useState, useEffect, useCallback } from "react";
import { fetchFlairs } from "@/services/forum/flairService";

let flairsCache = null;
let lastFetched = 0;
const TTL = 60 * 1000; // 60 seconds

/**
 * Shared in-memory cache clearing utility
 */
export const invalidateFlairsCache = () => {
  flairsCache = null;
  lastFetched = 0;
};

/**
 * Custom hook to fetch dynamic flairs with a 60-second in-memory TTL cache
 * Safe from duplicate database queries across multiple component renders
 * @returns {object}
 */
export function useFlairs() {
  const [flairs, setFlairs] = useState(flairsCache || []);
  const [loading, setLoading] = useState(!flairsCache);

  const loadFlairs = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && flairsCache && (now - lastFetched < TTL)) {
      setFlairs(flairsCache);
      setLoading(false);
      return;
    }
    
    setLoading(true);
    try {
      const data = await fetchFlairs();
      flairsCache = data;
      lastFetched = Date.now();
      setFlairs(data);
    } catch (err) {
      console.error("[useFlairs] Failed to load flairs:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFlairs();
  }, [loadFlairs]);

  const refetch = useCallback(() => {
    invalidateFlairsCache();
    return loadFlairs(true);
  }, [loadFlairs]);

  return {
    flairs,
    loading,
    refetch,
    invalidate: refetch,
  };
}
