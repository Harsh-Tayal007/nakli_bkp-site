import { useState, useEffect, useRef, useCallback } from "react";
import { client, databases, ID } from "@/lib/appwrite";
import { Query } from "appwrite";
import { DB } from "../constants";
import { tryAppwrite } from "../helpers";

export function useChatReactions({
  user,
  profile,
  triggerAuthModal,
  showError,
  loadingHistory,
  messages = [],
}) {
  const [reactionsMap, setReactionsMap] = useState({}); // msgId → reactions list
  const reactionsEnabled = useRef(true); // default true
  const fetchedMessageIdsRef = useRef(new Set());

  /* ── Fetch reactions incrementally (graceful) ── */
  useEffect(() => {
    if (loadingHistory || !messages || !messages.length) return;
    
    const unfetchedIds = messages.map(m => m.$id).filter(id => !fetchedMessageIdsRef.current.has(id));
    if (unfetchedIds.length === 0) return;

    const run = async () => {
      const res = await tryAppwrite(() =>
        databases.listDocuments(DB, "chatroom_reactions", [
          Query.equal("message_id", unfetchedIds),
          Query.limit(500)
        ])
      );
      if (!res) return; // collection doesn't exist yet
      reactionsEnabled.current = true;
      
      unfetchedIds.forEach(id => fetchedMessageIdsRef.current.add(id));

      setReactionsMap(prev => {
        const next = { ...prev };
        res.documents.forEach((doc) => {
          if (!next[doc.message_id]) next[doc.message_id] = [];
          if (!next[doc.message_id].some(r => r.$id === doc.$id)) {
            next[doc.message_id].push(doc);
          }
        });
        return next;
      });
    };
    run();
  }, [loadingHistory, messages]);

  /* ── Realtime subscriptions ── */
  useEffect(() => {
    let unsubReactions = () => {};
    try {
      unsubReactions = client.subscribe(
        `databases.${DB}.collections.chatroom_reactions.documents`,
        ({ events, payload }) => {
          if (!reactionsEnabled.current || !events?.length) return;
          if (events.some(e => e.endsWith(".create"))) {
            setReactionsMap(prev => {
              const existing = prev[payload.message_id] || [];
              if (existing.some(r => r.$id === payload.$id)) return prev;
              return {
                ...prev,
                [payload.message_id]: [...existing, payload],
              };
            });
          } else if (events.some(e => e.endsWith(".delete"))) {
            setReactionsMap(prev => {
              const existing = prev[payload.message_id] || [];
              return {
                ...prev,
                [payload.message_id]: existing.filter(r => r.$id !== payload.$id),
              };
            });
          } else if (events.some(e => e.endsWith(".update"))) {
            setReactionsMap(prev => {
              const existing = prev[payload.message_id] || [];
              return {
                ...prev,
                [payload.message_id]: existing.map(r => r.$id === payload.$id ? payload : r),
              };
            });
          }
        }
      );
    } catch { /* silent */ }

    return () => {
      unsubReactions();
    };
  }, []);

  /* ── Toggle reaction (Optimized Instagram style) ── */
  const handleToggleReaction = useCallback(async (messageId, emoji) => {
    if (!user) {
      triggerAuthModal();
      return;
    }
    if (!reactionsEnabled.current) return;
    const messageReactions = reactionsMap[messageId] || [];
    const myReaction = messageReactions.find(r => r.user_id === user.$id);

    try {
      if (!myReaction) {
        // Case A: No reaction yet. Create one!
        const payload = {
          message_id: messageId,
          user_id: user.$id,
          username: profile?.username || user.name,
          avatar_url: profile?.avatar_url || "",
          emoji,
          reacted_at: new Date().toISOString(),
        };
        await databases.createDocument(DB, "chatroom_reactions", ID.unique(), payload);
      } else if (myReaction.emoji === emoji) {
        // Case B: Same emoji. Toggle off! Delete it!
        await databases.deleteDocument(DB, "chatroom_reactions", myReaction.$id);
      } else {
        // Case C: Different emoji. Update to the new one (Super optimized, single call!)
        await databases.updateDocument(DB, "chatroom_reactions", myReaction.$id, {
          emoji,
          reacted_at: new Date().toISOString(),
        });
      }
    } catch (err) {
      if (showError) showError("Reaction update failed: " + err.message);
    }
  }, [user, profile, reactionsMap, triggerAuthModal, showError]);

  return {
    reactionsMap,
    setReactionsMap,
    handleToggleReaction,
    reactionsEnabled,
  };
}
