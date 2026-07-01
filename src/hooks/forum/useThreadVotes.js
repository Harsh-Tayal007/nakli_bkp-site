import { useState, useEffect, useCallback } from "react";
import { toggleVoteThread } from "@/services/forum/threadService";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useToast } from "@/context/ToastContext";
import { computeKarmaDelta, updateKarmaForVote } from "@/services/user/karmaService";
import { getCache, setCache, cacheKey } from "@/lib/queryCache";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const THREADS_COL = import.meta.env.VITE_APPWRITE_COLLECTION_FORUM_THREADS || "forum_threads";
const THREAD_VOTES_COL = "forum_thread_votes";

/**
 * Tracks thread IDs whose votes are currently being batch-preloaded.
 * Prevents individual hooks from firing duplicate DB queries while the
 * batch is in flight. Keys are `"userId::threadId"` composite strings.
 */
const _preloadInFlight = new Set();

/**
 * Preload vote status for a list of thread IDs to avoid N+1 database queries.
 * @param {string} userId
 * @param {string[]} threadIds
 */
export async function preloadThreadVotes(userId, threadIds) {
  if (!userId || !threadIds || threadIds.length === 0) return;

  const uncachedIds = threadIds.filter(
    (id) => getCache(cacheKey("vote", userId, id)) === undefined
  );
  if (uncachedIds.length === 0) return;

  // Mark all uncached IDs as in-flight so individual hooks skip their fallback
  const flightKeys = uncachedIds.map((id) => `${userId}::${id}`);
  flightKeys.forEach((k) => _preloadInFlight.add(k));

  try {
    const res = await databases.listDocuments(DATABASE_ID, THREAD_VOTES_COL, [
      Query.equal("userId", userId),
      Query.equal("threadId", uncachedIds),
      Query.limit(100),
    ]);

    const votedMap = new Map();
    res.documents.forEach((doc) => {
      votedMap.set(doc.threadId, doc.vote);
    });

    uncachedIds.forEach((id) => {
      const voteVal = votedMap.get(id) || null;
      setCache(cacheKey("vote", userId, id), voteVal, 5 * 60 * 1000);
    });
  } catch (err) {
    console.error("[useThreadVotes] Failed to preload thread votes:", err);
  } finally {
    // Always clear in-flight markers so hooks can retry if preload failed
    flightKeys.forEach((k) => _preloadInFlight.delete(k));
  }
}

/**
 * Custom hook to manage thread upvoting with optimistic updates and atomic rollbacks
 * @param {string} threadId
 * @param {string} [userId]
 * @param {number} [initialScore]
 * @returns {object}
 */
export function useThreadVotes(threadId, userId = null, initialScore = 0, authorId = null) {
  const [score, setScore] = useState(initialScore);
  const [vote, setVote] = useState(null); // "up", "down", or null
  const [loading, setLoading] = useState(true);
  const { showError } = useToast();

  // Sync initial score when thread loaded
  useEffect(() => {
    setScore(initialScore);
  }, [initialScore]);

  // Load initial upvote status for authenticated user
  const checkVoteStatus = useCallback(async () => {
    if (!userId || !threadId) {
      setVote(null);
      setLoading(false);
      return;
    }

    // Fast path: cache already warm (preload completed before this hook ran)
    const cached = getCache(cacheKey("vote", userId, threadId));
    if (cached !== undefined) {
      setVote(cached);
      setLoading(false);
      return;
    }

    // If a batch preload is in flight for this thread, wait for it to finish
    // instead of firing a duplicate individual DB query.
    const flightKey = `${userId}::${threadId}`;
    if (_preloadInFlight.has(flightKey)) {
      setLoading(true);
      // Poll at 50ms intervals for up to 3 seconds
      let waited = 0;
      const interval = 50;
      const maxWait = 3000;
      await new Promise((resolve) => {
        const check = setInterval(() => {
          waited += interval;
          if (!_preloadInFlight.has(flightKey) || waited >= maxWait) {
            clearInterval(check);
            resolve();
          }
        }, interval);
      });
      const afterWait = getCache(cacheKey("vote", userId, threadId));
      setVote(afterWait ?? null);
      setLoading(false);
      return;
    }

    // Fallback: no preload was run (e.g. unauthenticated then signed in mid-session)
    setLoading(true);
    try {
      const res = await databases.listDocuments(DATABASE_ID, THREAD_VOTES_COL, [
        Query.equal("userId", userId),
        Query.equal("threadId", threadId),
        Query.limit(1),
      ]);
      const voteVal = res.documents.length > 0 ? res.documents[0].vote : null;
      setCache(cacheKey("vote", userId, threadId), voteVal, 5 * 60 * 1000);
      setVote(voteVal);
    } catch (err) {
      console.error("[useThreadVotes] Failed to check vote status:", err);
    } finally {
      setLoading(false);
    }
  }, [threadId, userId]);

  useEffect(() => {
    checkVoteStatus();
  }, [checkVoteStatus]);

  /**
   * Optimistically toggle vote and trigger rollback on write failures
   */
  const handleVote = useCallback(async (voteType) => {
    if (!userId) {
      window.dispatchEvent(new CustomEvent("trigger-auth-modal", { detail: { title: "Sign in to use Forums" } }));
      return;
    }
    if (voteType !== "up" && voteType !== "down") return;

    // 1. Snapshot original state
    const originalVote = vote;
    const originalScore = score;

    // 2. Apply Optimistic UI Update
    let newVote = null;
    let delta = 0;

    if (originalVote === voteType) {
      // User clicked the same vote button -> Undoing/clearing the vote
      newVote = null;
      delta = voteType === "up" ? -1 : 1;
    } else {
      // User is either placing a new vote or switching their vote
      newVote = voteType;
      if (originalVote === null) {
        delta = voteType === "up" ? 1 : -1;
      } else {
        // Switched from "up" to "down" or "down" to "up"
        delta = voteType === "up" ? 2 : -2;
      }
    }

    setVote(newVote);
    setScore(prev => prev + delta);
    setCache(cacheKey("vote", userId, threadId), newVote, 5 * 60 * 1000);

    try {
      // 3. Fire Appwrite transaction, passing optional current score to save a DB get call
      const res = await toggleVoteThread(threadId, userId, voteType, originalScore);
      setVote(res.voted);
      setScore(res.score);
      setCache(cacheKey("vote", userId, threadId), res.voted, 5 * 60 * 1000);

      // Karma — fire-and-forget, never blocks the UI
      const karmaDelta = computeKarmaDelta(originalVote, res.voted);
      if (authorId && authorId !== userId && karmaDelta !== 0) {
        updateKarmaForVote(authorId, karmaDelta);
      }
    } catch (err) {
      console.error("[useThreadVotes] Vote transaction failed, rolling back:", err);
      showError("Connection error. Vote could not be logged.");
      
      // 4. Rollback local optimistic state
      setVote(originalVote);
      setScore(originalScore);
      setCache(cacheKey("vote", userId, threadId), originalVote, 5 * 60 * 1000);

      // 5. Force query canonical count from DB to guarantee consistency
      try {
        const doc = await databases.getDocument(DATABASE_ID, THREADS_COL, threadId);
        setScore(doc.upvotes ?? 0);
      } catch (fErr) {
        console.error("[useThreadVotes] Recovery count query failed:", fErr);
      }
    }
  }, [threadId, userId, authorId, vote, score, showError]);

  return {
    score,
    vote,
    upvoted: vote === "up",
    downvoted: vote === "down",
    loading,
    handleVote,
    refetch: checkVoteStatus,
  };
}
