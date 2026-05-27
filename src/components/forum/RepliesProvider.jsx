import React, { createContext, useContext } from "react";
import { useReplies } from "@/hooks/forum/useReplies";

const RepliesContext = createContext(null);

/**
 * Context provider sharing normalized replies, profilesMap, and votesMap
 * @param {object} param0
 * @param {string} param0.threadId
 * @param {string} [param0.currentUserId]
 * @param {string} [param0.focusReplyId]
 * @param {React.ReactNode} param0.children
 */
export function RepliesProvider({ threadId, currentUserId = null, focusReplyId = null, children }) {
  const state = useReplies(threadId, currentUserId, focusReplyId);

  return (
    <RepliesContext.Provider value={state}>
      {children}
    </RepliesContext.Provider>
  );
}

export const useRepliesContext = () => {
  const ctx = useContext(RepliesContext);
  if (!ctx) throw new Error("useRepliesContext must be used inside RepliesProvider");
  return ctx;
};

export default RepliesProvider;