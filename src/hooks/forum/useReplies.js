import { useQuery } from "@/hooks/useQuery";
import { cacheKey } from "@/lib/queryCache";
import { fetchRepliesByThread } from "@/services/forum/replyService";
import { normalizeReplies } from "@/utils/forum/normalizeReplies";

/**
 * Custom hook to fetch, cache, and normalize a thread's discussion tree
 * @param {string} threadId
 * @param {string} [currentUserId]
 * @param {string} [focusReplyId]
 * @returns {object}
 */
export function useReplies(threadId, currentUserId = null, focusReplyId = null) {
  const { data, loading: isLoading, refetch, setData } = useQuery(
    cacheKey("forum", "replies", threadId, currentUserId || "anon"),
    () => fetchRepliesByThread(threadId, currentUserId),
    {
      enabled: !!threadId,
      deps: [threadId, currentUserId],
      ttl: 30 * 1000, // cache thread replies for 30s
    }
  );

  const normalized = data?.documents 
    ? normalizeReplies(data.documents, focusReplyId)
    : { byId: {}, children: { null: [] }, focusExists: false };

  return {
    replies: normalized,
    profilesMap: data?.profilesMap || {},
    votesMap: data?.votesMap || {},
    isLoading,
    refetch,
    setData,
  };
}
