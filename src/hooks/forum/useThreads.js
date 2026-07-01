import { useState, useEffect, useCallback, useRef } from "react";
import { fetchThreadsPaginated } from "@/services/forum/threadService";
import { useAuthStore } from "@/store/useAuthStore";
import { preloadThreadVotes } from "@/hooks/forum/useThreadVotes";

const LIMIT = 15;

/**
 * Custom hook to manage paginated, filterable, and searchable forum threads
 * Handles infinite scroll offsets and state resets cleanly
 * @returns {object}
 */
export function useThreads() {
  const [threads, setThreads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);
  const [flairId, setFlairId] = useState(null);
  const [search, setSearch] = useState("");
  
  // Keep stable reference of parameters to prevent unnecessary re-runs
  const currentParams = useRef({ flairId, search, offset });
  currentParams.current = { flairId, search, offset };

  const fetchBatch = useCallback(async (currentOffset, resetList = false) => {
    if (resetList) {
      setLoading(true);
    } else {
      setLoadingMore(true);
    }

    try {
      const q = currentParams.current.search.trim();
      const activeSearch = q.length >= 3 ? q : "";

      const res = await fetchThreadsPaginated({
        flairId: currentParams.current.flairId,
        search: activeSearch,
        limit: LIMIT,
        offset: currentOffset,
      });

      const { user } = useAuthStore.getState();
      if (user && res.documents.length > 0) {
        // AWAIT the preload so all vote caches are populated before React renders
        // any ThreadRow. Without await, ThreadRow hooks run before cache is warm
        // and each falls through to its own individual DB query (N+1 problem).
        await preloadThreadVotes(user.$id, res.documents.map(d => d.$id));
      }

      setThreads(prev => {
        const combined = resetList ? res.documents : [...prev, ...res.documents];
        // Deduplicate documents by ID just in case
        const seen = new Set();
        return combined.filter(doc => {
          if (seen.has(doc.$id)) return false;
          seen.add(doc.$id);
          return true;
        });
      });

      setHasMore(res.documents.length === LIMIT && res.total > (currentOffset + res.documents.length));
    } catch (err) {
      console.error("[useThreads] Failed to fetch threads:", err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  // 1. Reset offset and accumulated threads when flair filter or search queries change
  useEffect(() => {
    setOffset(0);
    fetchBatch(0, true);
  }, [flairId, search, fetchBatch]);

  // 2. Load more handler triggered by IntersectionObserver
  const loadMore = useCallback(() => {
    if (loading || loadingMore || !hasMore) return;
    const nextOffset = offset + LIMIT;
    setOffset(nextOffset);
    fetchBatch(nextOffset, false);
  }, [loading, loadingMore, hasMore, offset, fetchBatch]);

  // 3. Force manual refetch/pull-to-refresh
  const refetch = useCallback(() => {
    setOffset(0);
    return fetchBatch(0, true);
  }, [fetchBatch]);

  return {
    threads,
    loading,
    loadingMore,
    hasMore,
    loadMore,
    flairId,
    setFlairId,
    search,
    setSearch,
    refetch,
  };
}
