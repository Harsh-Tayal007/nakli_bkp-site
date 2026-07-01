import { useState, useEffect, useCallback } from "react";
import { fetchFlairs } from "@/services/forum/flairService";
import { getOrFetch, clearCache, cacheKey } from "@/lib/queryCache";

/**
 * Shared in-memory cache clearing utility
 */
export const invalidateFlairsCache = () => {
  clearCache("forum::flairs");
};

/**
 * Custom hook to fetch dynamic flairs with a 15-minute global TTL cache
 * Safe from duplicate database queries across multiple component renders and iframes
 * @returns {object}
 */
export function useFlairs() {
  const [flairs, setFlairs] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadFlairs = useCallback(async (force = false) => {
    setLoading(true);
    try {
      if (force) {
        clearCache("forum::flairs");
      }
      const data = await getOrFetch(
        cacheKey("forum", "flairs"),
        fetchFlairs,
        15 * 60 * 1000 // 15 minutes TTL
      );
      setFlairs(data || []);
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
    return loadFlairs(true);
  }, [loadFlairs]);

  return {
    flairs,
    loading,
    refetch,
    invalidate: refetch,
  };
}
