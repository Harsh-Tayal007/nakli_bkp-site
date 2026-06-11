import { useState, useEffect, useRef, useCallback } from "react";
import { client, databases, ID } from "@/lib/appwrite";
import { Query } from "appwrite";
import { DB, TYPING } from "../constants";
import { tryAppwrite } from "../helpers";

export function useChatTyping({ user, profile }) {
  const [typers, setTypers] = useState([]);
  const [isTyping, setIsTyping] = useState(false);
  const typingDocIdRef = useRef(null);
  const typingEnabled = useRef(true); // default true

  /* ── Check if typing collection exists ── */
  useEffect(() => {
    const run = async () => {
      const res = await tryAppwrite(() =>
        databases.listDocuments(DB, TYPING, [Query.limit(1)])
      );
      if (res !== null) typingEnabled.current = true;
    };
    run();
  }, []);

  const setTypingStatus = useCallback(async (typing) => {
    if (!user || !typingEnabled.current) return;
    const payload = {
      user_id: user.$id,
      username: profile?.username || user.name,
      avatar_url: profile?.avatar_url || "",
      is_typing: typing,
      updated_at: new Date().toISOString(),
    };
    if (typingDocIdRef.current) {
      const res = await tryAppwrite(() => databases.updateDocument(DB, TYPING, typingDocIdRef.current, payload));
      if (!res) typingDocIdRef.current = null; // doc disappeared
    } else if (typing) {
      const doc = await tryAppwrite(() => databases.createDocument(DB, TYPING, ID.unique(), payload));
      if (doc) typingDocIdRef.current = doc.$id;
    }
  }, [user, profile]);

  /* ── Realtime subscriptions ── */
  useEffect(() => {
    let unsubTyping = () => {};
    try {
      unsubTyping = client.subscribe(
        `databases.${DB}.collections.${TYPING}.documents`,
        ({ events, payload }) => {
          if (!typingEnabled.current || !events?.length) return;
          if (payload.user_id === user?.$id) return;
          if (events.some(e => e.endsWith(".create") || e.endsWith(".update"))) {
            setTypers(prev => {
              const filtered = prev.filter(t => t.user_id !== payload.user_id && (Date.now() - new Date(t.updated_at).getTime() < 8000));
              return payload.is_typing
                ? [...filtered, { user_id: payload.user_id, username: payload.username, avatar_url: payload.avatar_url || "", updated_at: payload.updated_at }]
                : filtered;
            });
          } else if (events.some(e => e.endsWith(".delete"))) {
            setTypers(prev => prev.filter(t => t.user_id !== payload.user_id && (Date.now() - new Date(t.updated_at).getTime() < 8000)));
          }
        }
      );
    } catch { /* subscription may fail silently */ }

    return () => {
      unsubTyping();
    };
  }, [user]);

  // Client-side self-healing: remove any typers whose updated_at is older than 8s, checked every 2s (B3)
  useEffect(() => {
    if (!typers.length) return;
    const interval = setInterval(() => {
      setTypers(prev => prev.filter(t => {
        if (!t.updated_at) return false;
        const age = Date.now() - new Date(t.updated_at).getTime();
        return age < 8000;
      }));
    }, 2000);
    return () => clearInterval(interval);
  }, [typers.length]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (typingDocIdRef.current) {
        tryAppwrite(() => databases.deleteDocument(DB, TYPING, typingDocIdRef.current));
      }
    };
  }, []);

  return {
    typers,
    isTyping,
    setIsTyping,
    setTypingStatus,
    typingEnabled,
  };
}
