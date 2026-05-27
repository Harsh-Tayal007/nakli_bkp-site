import { useState, useCallback } from "react";
import { 
  createReply, 
  deleteReply, 
  editReply, 
  pinReply, 
  unpinReply 
} from "@/services/forum/replyService";
import { clearCache } from "@/lib/queryCache";
import { useToast } from "@/context/ToastContext";

/**
 * Custom hook wrapping reply modification actions with toast triggers and cache invalidation
 * @param {string} threadId
 * @param {function} [onSuccess] - Callback when any action completes successfully
 * @returns {object}
 */
export function useReplyActions(threadId, onSuccess = null) {
  const [submitting, setSubmitting] = useState(false);
  const { showSuccess, showError } = useToast();

  const invalidateCache = useCallback(() => {
    // Clear replies cache prefix for this thread across all users
    clearCache(`forum::replies::${threadId}`);
    if (onSuccess) onSuccess();
  }, [threadId, onSuccess]);

  /**
   * Submit a new reply
   */
  const submitReply = useCallback(async ({ content, gifUrl, imageUrl, imagePublicId, authorId, parentReplyId }) => {
    setSubmitting(true);
    try {
      const doc = await createReply({
        threadId,
        content,
        gifUrl,
        imageUrl,
        imagePublicId,
        authorId,
        parentReplyId,
      });
      showSuccess("Reply posted successfully!");
      invalidateCache();
      return doc;
    } catch (err) {
      showError(err.message || "Failed to post reply.");
      throw err;
    } finally {
      setSubmitting(false);
    }
  }, [threadId, showSuccess, showError, invalidateCache]);

  /**
   * Edit an existing reply within 15 mins
   */
  const modifyReply = useCallback(async (replyId, newContent, userId) => {
    setSubmitting(true);
    try {
      const doc = await editReply(replyId, newContent, userId);
      showSuccess("Reply updated!");
      invalidateCache();
      return doc;
    } catch (err) {
      showError(err.message || "Failed to edit reply.");
      throw err;
    } finally {
      setSubmitting(false);
    }
  }, [showSuccess, showError, invalidateCache]);

  /**
   * Soft-delete a reply
   */
  const removeReply = useCallback(async (replyId, modDeleted = false) => {
    setSubmitting(true);
    try {
      const doc = await deleteReply(replyId, modDeleted);
      showSuccess(modDeleted ? "Comment removed by moderator." : "Comment deleted.");
      invalidateCache();
      return doc;
    } catch (err) {
      showError(err.message || "Failed to delete comment.");
      throw err;
    } finally {
      setSubmitting(false);
    }
  }, [showSuccess, showError, invalidateCache]);

  /**
   * Pin a reply (depth 0 only)
   */
  const pinComment = useCallback(async (replyId, currentPinnedReplyId = null) => {
    setSubmitting(true);
    try {
      await pinReply(replyId, threadId, currentPinnedReplyId);
      showSuccess("Reply pinned to top!");
      invalidateCache();
    } catch (err) {
      showError(err.message || "Failed to pin reply.");
      throw err;
    } finally {
      setSubmitting(false);
    }
  }, [threadId, showSuccess, showError, invalidateCache]);

  /**
   * Unpin a reply
   */
  const unpinComment = useCallback(async (replyId) => {
    setSubmitting(true);
    try {
      await unpinReply(replyId);
      showSuccess("Reply unpinned.");
      invalidateCache();
    } catch (err) {
      showError(err.message || "Failed to unpin reply.");
      throw err;
    } finally {
      setSubmitting(false);
    }
  }, [showSuccess, showError, invalidateCache]);

  return {
    submitting,
    submitReply,
    modifyReply,
    removeReply,
    pinComment,
    unpinComment,
  };
}
