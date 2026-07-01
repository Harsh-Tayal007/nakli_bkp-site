/**
 * useChatReactions.js — reads reactions from chatroomStore and exposes
 * the toggle action. No independent fetch or realtime subscription —
 * the store owns all of that.
 */
import { useCallback } from "react";
import { databases, ID } from "@/lib/appwrite";
import { DB } from "../constants";

/**
 * @param {{ user, profile, triggerAuthModal, showError }} opts
 * @param {{ reactionsMap, fetchReactionsFor }} storeSlice   — from useChatroomStore()
 */
export function useChatReactions({
  user,
  profile,
  triggerAuthModal,
  showError,
  // These come straight from useChatroomStore — no separate fetch needed
  reactionsMap,
  fetchReactionsFor,
}) {
  /* ── Toggle reaction (Optimized Instagram style) ── */
  const handleToggleReaction = useCallback(async (messageId, emoji) => {
    if (!user) {
      triggerAuthModal();
      return;
    }
    const messageReactions = reactionsMap[messageId] || [];
    const myReaction = messageReactions.find(r => r.user_id === user.$id);

    try {
      if (!myReaction) {
        const payload = {
          message_id:  messageId,
          user_id:     user.$id,
          username:    profile?.username || user.name,
          avatar_url:  profile?.avatar_url || "",
          emoji,
          reacted_at:  new Date().toISOString(),
        };
        await databases.createDocument(DB, "chatroom_reactions", ID.unique(), payload);
      } else if (myReaction.emoji === emoji) {
        await databases.deleteDocument(DB, "chatroom_reactions", myReaction.$id);
      } else {
        await databases.updateDocument(DB, "chatroom_reactions", myReaction.$id, {
          emoji,
          reacted_at: new Date().toISOString(),
        });
      }
    } catch (err) {
      if (showError) showError("Reaction update failed: " + err.message);
    }
  }, [user, profile, reactionsMap, triggerAuthModal, showError]);

  return { handleToggleReaction };
}
