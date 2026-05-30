import { useState, useEffect, useCallback } from "react";
import { toggleVoteThread } from "@/services/forum/threadService";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useToast } from "@/context/ToastContext";
import { computeKarmaDelta, updateKarmaForVote } from "@/services/user/karmaService";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const THREADS_COL = import.meta.env.VITE_APPWRITE_COLLECTION_FORUM_THREADS || "forum_threads";
const THREAD_VOTES_COL = "forum_thread_votes";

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
    setLoading(true);
    try {
      const res = await databases.listDocuments(DATABASE_ID, THREAD_VOTES_COL, [
        Query.equal("userId", userId),
        Query.equal("threadId", threadId),
        Query.limit(1),
      ]);
      if (res.documents.length > 0) {
        setVote(res.documents[0].vote); // "up" or "down"
      } else {
        setVote(null);
      }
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

    try {
      // 3. Fire Appwrite transaction
      const res = await toggleVoteThread(threadId, userId, voteType);
      setVote(res.voted);
      setScore(res.score);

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
