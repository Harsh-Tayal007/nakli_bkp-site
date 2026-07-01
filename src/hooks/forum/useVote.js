import { useState, useCallback, useEffect } from "react";
import { toggleVoteReply } from "@/services/forum/replyService";
import { useToast } from "@/context/ToastContext";
import { databases } from "@/lib/appwrite";
import { computeKarmaDelta, updateKarmaForVote } from "@/services/user/karmaService";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const REPLIES_COL = import.meta.env.VITE_APPWRITE_COLLECTION_FORUM_REPLIES || "forum_replies";

/**
 * Custom hook to manage reply-level upvoting and downvoting with optimistic updates and atomic rollbacks
 * @param {number} initialUpvotes
 * @param {string} replyId
 * @param {string} [initialVote] - "up", "down", or null
 * @param {string} [initialVoteDocId]
 * @param {function} [onVoteChange]
 * @param {string} [currentUserId]
 * @returns {object}
 */
export function useVote(
  initialUpvotes = 0,
  replyId,
  initialVote = null,
  initialVoteDocId = null,
  onVoteChange = null,
  currentUserId = null,
  authorId = null,  // content author — for karma (optional, fire-and-forget)
) {
  const [vote, setVote] = useState(initialVote); // "up", "down", or null
  const [upvotes, setUpvotes] = useState(initialUpvotes);
  const [loading, setLoading] = useState(false);
  const { showError } = useToast();

  const score = upvotes;

  useEffect(() => {
    setVote(initialVote);
  }, [initialVote]);

  useEffect(() => {
    setUpvotes(initialUpvotes);
  }, [initialUpvotes]);

  const handleVote = useCallback(
    async (voteType = "up") => {
      if (!currentUserId) {
        showError("Please sign in to vote on replies.");
        return;
      }
      if (voteType !== "up" && voteType !== "down") return;
      if (loading) return;

      // 1. Snapshot original state
      const prevVote = vote;
      const prevUpvotes = upvotes;

      // 2. Apply Optimistic UI Update
      let newVote = null;
      let delta = 0;

      if (prevVote === voteType) {
        // Clear vote
        newVote = null;
        delta = voteType === "up" ? -1 : 1;
      } else {
        // Place new or switched vote
        newVote = voteType;
        if (prevVote === null) {
          delta = voteType === "up" ? 1 : -1;
        } else {
          delta = voteType === "up" ? 2 : -2;
        }
      }

      setVote(newVote);
      setUpvotes(prev => prev + delta);
      setLoading(true);

      try {
        // 3. Fire Appwrite transaction — pass current client-side state so the
        //    service can skip the two DB reads (listDocuments + getDocument).
        const res = await toggleVoteReply(
          replyId,
          currentUserId,
          voteType,
          prevVote,          // currentVote  — already known
          initialVoteDocId,  // currentVoteDocId — from votesMap
          prevUpvotes,       // currentScore — already known
        );
        
        setVote(res.voted);
        setUpvotes(res.score);

        // Karma — fire-and-forget, never blocks the UI
        const karmaDelta = computeKarmaDelta(prevVote, res.voted);
        if (authorId && authorId !== currentUserId && karmaDelta !== 0) {
          updateKarmaForVote(authorId, karmaDelta);
        }
        
        if (onVoteChange) {
          onVoteChange(replyId, res.voted, res.voted ? "new-doc" : null);
        }
      } catch (err) {
        console.error("[useVote] Vote transaction failed, rolling back:", err);
        showError("Connection lost. Vote could not be logged.");
        
        // 4. Rollback local optimistic state
        setVote(prevVote);
        setUpvotes(prevUpvotes);

        // 5. Force query canonical count from DB to guarantee consistency
        try {
          const doc = await databases.getDocument(DATABASE_ID, REPLIES_COL, replyId);
          setUpvotes(doc.upvotes ?? 0);
        } catch (fErr) {
          console.error("[useVote] Recovery score query failed:", fErr);
        }
      } finally {
        setLoading(false);
      }
    },
    [vote, upvotes, replyId, currentUserId, authorId, loading, onVoteChange, showError]
  );

  return {
    vote,
    score,
    upvotes,
    upvoted: vote === "up",
    downvoted: vote === "down",
    handleVote,
    loading,
  };
}
