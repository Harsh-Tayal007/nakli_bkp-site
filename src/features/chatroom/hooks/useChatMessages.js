import { useState, useEffect, useRef, useCallback } from "react";
import { flushSync } from "react-dom";
import { client, databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { DB, CHAT } from "../constants";
import { sortMessages } from "../helpers";

export function useChatMessages({
  user,
  scrollContainerRef,
  messagesEndRef,
  programmaticScrollRef,
  setNewMessagesCount,
  setLatestNewMessage,
}) {
  const [messages, setMessages] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const messagesRef = useRef(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // Pagination loading
  const loadOlderMessages = useCallback(async () => {
    if (loadingMore || !hasMore || messagesRef.current.length === 0) return;
    if (document.querySelector(".chat-messages")?.classList.contains("drag-active")) return;
    setLoadingMore(true);

    const el = scrollContainerRef.current;
    const oldScrollHeight = el ? el.scrollHeight : 0;
    const oldScrollTop = el ? el.scrollTop : 0;

    try {
      const oldestMsg = messagesRef.current[0];
      const limit = 40;
      const res = await databases.listDocuments(DB, CHAT, [
        Query.orderDesc("created_at"),
        Query.cursorAfter(oldestMsg.$id),
        Query.limit(limit),
      ]);

      if (res.documents.length === 0) {
        setHasMore(false);
        setLoadingMore(false);
        return;
      }

      const olderMessages = [...res.documents].reverse();

      flushSync(() => {
        setMessages(prev => {
          const existingIds = new Set(prev.map(m => m.$id));
          const filteredOlder = olderMessages.filter(m => !existingIds.has(m.$id));
          return sortMessages([...filteredOlder, ...prev]);
        });
      });

      if (res.documents.length < limit) {
        setHasMore(false);
      }

      if (scrollContainerRef.current) {
        const newScrollHeight = scrollContainerRef.current.scrollHeight;
        const diff = newScrollHeight - oldScrollHeight;
        programmaticScrollRef.current = true;
        scrollContainerRef.current.scrollTop = oldScrollTop + diff;
        requestAnimationFrame(() => {
          programmaticScrollRef.current = false;
        });
      }
    } catch (e) {
      console.error("Failed to load older messages:", e);
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, hasMore, scrollContainerRef, programmaticScrollRef]);

  /* ── Fetch history ── */
  useEffect(() => {
    const run = async () => {
      try {
        const limit = 40;
        const res = await databases.listDocuments(DB, CHAT, [
          Query.orderDesc("created_at"),
          Query.limit(limit),
        ]);
        setMessages(sortMessages(res.documents));
        if (res.documents.length < limit) {
          setHasMore(false);
        }
      } catch (e) {
        console.error("chat history:", e);
      } finally {
        setLoadingHistory(false);
      }
    };
    run();
  }, []);

  /* ── Realtime subscriptions ── */
  useEffect(() => {
    const unsubMsg = client.subscribe(
      `databases.${DB}.collections.${CHAT}.documents`,
      ({ events, payload }) => {
        if (!events?.length) return;
        if (events.some(e => e.endsWith(".create"))) {
          setMessages(prev => {
            if (prev.some(m => m.$id === payload.$id)) return prev;
            return sortMessages([...prev, payload]);
          });
          requestAnimationFrame(() => {
            if (!scrollContainerRef.current) return;
            const el = scrollContainerRef.current;
            const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
            const isNearBottom = distanceToBottom < 150;
            const isMyMessage = payload.user_id === user?.$id;

            if (isMyMessage || isNearBottom) {
              programmaticScrollRef.current = true;
              if (messagesEndRef?.current) {
                messagesEndRef.current.scrollIntoView({ behavior: "instant", block: "end" });
              } else {
                el.scrollTop = el.scrollHeight;
              }
              requestAnimationFrame(() => {
                programmaticScrollRef.current = false;
              });
            } else {
              // Scrolled far up — just increment badge, don't scroll at all
              if (setNewMessagesCount) setNewMessagesCount(c => c + 1);
              if (setLatestNewMessage) setLatestNewMessage(payload);
            }
          });
        } else if (events.some(e => e.endsWith(".delete"))) {
          setMessages(prev => prev.filter(m => m.$id !== payload.$id));
        } else if (events.some(e => e.endsWith(".update"))) {
          setMessages(prev => prev.map(m => m.$id === payload.$id ? payload : m));
        }
      }
    );

    return () => {
      unsubMsg();
    };
  }, [user, scrollContainerRef, messagesEndRef, programmaticScrollRef, setNewMessagesCount, setLatestNewMessage]);

  return {
    messages,
    loadingHistory,
    hasMore,
    loadingMore,
    loadOlderMessages,
    messagesRef,
    setMessages,
  };
}
