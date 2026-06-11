import { useState, useEffect, useRef } from "react";
import { client, databases, ID } from "@/lib/appwrite";
import { Query } from "appwrite";
import { DB, SEEN } from "../constants";
import { tryAppwrite } from "../helpers";

export function useChatSeen({ user, profile, messages, loadingHistory }) {
  const [seenMap, setSeenMap] = useState({}); // msgId → [{user_id, username, avatar_url}]
  const seenEnabled = useRef(true); // default true

  /* ── Fetch seen (graceful) ── */
  useEffect(() => {
    if (loadingHistory) return;
    const run = async () => {
      const res = await tryAppwrite(() =>
        databases.listDocuments(DB, SEEN, [Query.limit(200)])
      );
      if (!res) return; // collection doesn't exist yet
      seenEnabled.current = true;
      const map = {};
      res.documents.forEach((doc) => {
        if (!map[doc.message_id]) map[doc.message_id] = [];
        map[doc.message_id].push({
          user_id: doc.user_id,
          username: doc.username,
          avatar_url: doc.avatar_url || "",
        });
      });
      setSeenMap(map);
    };
    run();
  }, [loadingHistory]);

  /* ── Mark last message seen ── */
  useEffect(() => {
    if (!user || loadingHistory || !messages.length || !seenEnabled.current) return;
    const lastMsg = messages[messages.length - 1];
    if (!lastMsg || lastMsg.user_id === user.$id) return;
    const run = async () => {
      const existing = await tryAppwrite(() =>
        databases.listDocuments(DB, SEEN, [
          Query.equal("message_id", lastMsg.$id),
          Query.equal("user_id", user.$id),
          Query.limit(1),
        ])
      );
      if (!existing || existing.documents.length) return;
      await tryAppwrite(() =>
        databases.createDocument(DB, SEEN, ID.unique(), {
          message_id: lastMsg.$id,
          user_id: user.$id,
          username: profile?.username || user.name,
          avatar_url: profile?.avatar_url || "",
          seen_at: new Date().toISOString(),
        })
      );
    };
    run();
  }, [messages, loadingHistory, user, profile]);

  /* ── Realtime subscriptions ── */
  useEffect(() => {
    let unsubSeen = () => {};
    try {
      unsubSeen = client.subscribe(
        `databases.${DB}.collections.${SEEN}.documents`,
        ({ events, payload }) => {
          if (!seenEnabled.current || !events?.length) return;
          if (events.some(e => e.endsWith(".create"))) {
            setSeenMap(prev => {
              const existing = prev[payload.message_id] || [];
              if (existing.some(s => s.user_id === payload.user_id)) return prev;
              return {
                ...prev,
                [payload.message_id]: [...existing, {
                  user_id: payload.user_id,
                  username: payload.username,
                  avatar_url: payload.avatar_url || "",
                }],
              };
            });
          }
        }
      );
    } catch { /* silent */ }

    return () => {
      unsubSeen();
    };
  }, []);

  return {
    seenMap,
    setSeenMap,
    seenEnabled,
  };
}
