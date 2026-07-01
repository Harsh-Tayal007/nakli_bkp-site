import { useState, useEffect, useCallback } from "react";
import { fetchBookmarks, toggleBookmark, isThreadBookmarked } from "@/services/forum/bookmarkService";
import { useToast } from "@/context/ToastContext";
import { getOrFetch, clearCache, cacheKey } from "@/lib/queryCache";

/**
 * Custom hook to manage bookmark ledger with optimistic updates and atomic rollbacks
 * @param {string} userId
 * @returns {object}
 */
export function useBookmarks(userId) {
  const [bookmarks, setBookmarks] = useState([]);
  const [loading, setLoading] = useState(true);
  const { showSuccess, showError } = useToast();

  const loadBookmarks = useCallback(async () => {
    if (!userId) {
      setBookmarks([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await getOrFetch(
        cacheKey("user", "bookmarks", userId),
        () => fetchBookmarks(userId),
        5 * 60 * 1000
      );
      setBookmarks(data);
    } catch (err) {
      console.error("[useBookmarks] Error loading bookmarks:", err);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadBookmarks();
  }, [loadBookmarks]);

  /**
   * Optimistically toggles bookmark status for a thread
   * Reverts to backup state and fetches canonical list on write failure
   * @param {object} thread - Full thread document
   */
  const toggle = useCallback(async (thread) => {
    if (!userId) {
      window.dispatchEvent(new CustomEvent("trigger-auth-modal", { detail: { title: "Sign in to use Forums" } }));
      return;
    }
    if (!thread?.$id) return;

    const threadId = thread.$id;
    const isCurrentlyBookmarked = bookmarks.some(b => b.$id === threadId);
    
    // 1. Snapshot original state
    const originalBookmarks = [...bookmarks];

    // 2. Apply Optimistic UI Update
    setBookmarks(prev => {
      if (isCurrentlyBookmarked) {
        return prev.filter(b => b.$id !== threadId);
      } else {
        return [thread, ...prev];
      }
    });

    try {
      // 3. Fire Appwrite transaction
      const bookmarked = await toggleBookmark(userId, threadId);
      clearCache(`user::bookmarks::${userId}`);
      showSuccess(bookmarked ? "Discussion saved to bookmarks!" : "Bookmark removed.");
    } catch (err) {
      console.error("[useBookmarks] Toggle failed, rolling back:", err);
      showError("Connection lost. Bookmark failed to save.");
      
      // 4. Rollback to original snapshot
      setBookmarks(originalBookmarks);
      
      // 5. Force fresh query to guarantee consistency
      clearCache(`user::bookmarks::${userId}`);
      const canonical = await getOrFetch(
        cacheKey("user", "bookmarks", userId),
        () => fetchBookmarks(userId),
        5 * 60 * 1000
      );
      setBookmarks(canonical);
    }
  }, [userId, bookmarks, showError, showSuccess]);

  const isBookmarked = useCallback((threadId) => {
    return bookmarks.some(b => b.$id === threadId);
  }, [bookmarks]);

  return {
    bookmarks,
    loading,
    toggle,
    isBookmarked,
    refetch: loadBookmarks,
  };
}
