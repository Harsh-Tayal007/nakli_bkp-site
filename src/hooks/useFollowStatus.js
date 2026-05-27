/**
 * useFollowStatus.js
 * Manages follow state for a target user.
 * Returns { isFollowing, isPending, toggle }
 */

import { useState, useEffect, useCallback } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { getFollowDoc, followUser, unfollowUser } from "@/services/user/followService";

export function useFollowStatus(targetUserId) {
  const { user } = useAuthStore();

  const [isFollowing, setIsFollowing] = useState(false);
  const [followDocId, setFollowDocId] = useState(null);
  const [isPending, setIsPending] = useState(false);
  const [checked, setChecked] = useState(false);

  // Check initial follow status when component mounts
  useEffect(() => {
    if (!user?.$id || !targetUserId || user.$id === targetUserId) {
      setChecked(true);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const docId = await getFollowDoc({ followerId: user.$id, followingId: targetUserId });
        if (!cancelled) {
          setFollowDocId(docId);
          setIsFollowing(!!docId);
        }
      } catch (err) {
        console.warn("[useFollowStatus] Status check failed:", err.message);
      } finally {
        if (!cancelled) setChecked(true);
      }
    })();

    return () => { cancelled = true; };
  }, [user?.$id, targetUserId]);

  const toggle = useCallback(async () => {
    if (!user?.$id || !targetUserId || isPending) return;

    setIsPending(true);
    const wasFollowing = isFollowing;

    // Optimistic update
    setIsFollowing(!wasFollowing);

    try {
      if (wasFollowing && followDocId) {
        await unfollowUser({
          followDocId,
          followerId: user.$id,
          followingId: targetUserId,
        });
        setFollowDocId(null);
        setIsFollowing(false);
      } else {
        const newDocId = await followUser({
          followerId: user.$id,
          followingId: targetUserId,
        });
        setFollowDocId(newDocId);
        setIsFollowing(true);
      }
    } catch (err) {
      // Rollback on error
      setIsFollowing(wasFollowing);
      console.error("[useFollowStatus] Toggle failed:", err.message);
    } finally {
      setIsPending(false);
    }
  }, [user?.$id, targetUserId, isFollowing, followDocId, isPending]);

  return { isFollowing, isPending, toggle, checked };
}
