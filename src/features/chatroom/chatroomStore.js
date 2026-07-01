/**
 * chatroomStore.js — persistent module-level singleton for chatroom state.
 *
 * Rationale:
 *  - The Chatroom React component unmounts every time the user navigates
 *    away, which tears down all hook state and triggers 6 fresh Appwrite
 *    requests on the next visit.
 *  - This store lives at module scope (never GC'd during the session) and
 *    holds the single source of truth for messages and reactions.
 *  - Appwrite Realtime subscriptions are opened once and stay open for the
 *    entire session; new events patch the store and notify all React
 *    subscribers automatically.
 *  - React components call `useChatroomStore()` to subscribe; they receive
 *    a stable snapshot and re-render only when the store changes.
 */

import { client, databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { DB, CHAT } from "./constants";
import { sortMessages, tryAppwrite } from "./helpers";

/* ─── Internal state ────────────────────────────────────────── */

let _messages       = [];         // sorted array of message documents
let _reactionsMap   = {};         // { [msgId]: reaction[] }
let _loadingHistory = true;       // true until first fetch completes
let _hasMore        = true;       // whether older pages exist
let _initialized    = false;      // guard against double-init
let _realtimeUnsubs = [];         // cleanup handles
let _listeners      = new Set();  // React setState callbacks

/** Broadcast a new snapshot to every subscribed React component */
function _notify() {
  const snap = _snapshot();
  _listeners.forEach(fn => fn(snap));
}

function _snapshot() {
  return {
    messages:       _messages,
    reactionsMap:   _reactionsMap,
    loadingHistory: _loadingHistory,
    hasMore:        _hasMore,
  };
}

/* ─── Helpers ───────────────────────────────────────────────── */

function _patchMessages(updater) {
  _messages = updater(_messages);
  _notify();
}

function _patchReactions(updater) {
  _reactionsMap = updater(_reactionsMap);
  _notify();
}

/* ─── Realtime wiring ───────────────────────────────────────── */

function _subscribeMessages(scrollCallbackRef) {
  const unsub = client.subscribe(
    `databases.${DB}.collections.${CHAT}.documents`,
    ({ events, payload }) => {
      if (!events?.length) return;

      if (events.some(e => e.endsWith(".create"))) {
        _patchMessages(prev => {
          if (prev.some(m => m.$id === payload.$id)) return prev; // dedup
          return sortMessages([...prev, payload]);
        });
        // Notify scroll callback (if any component is mounted)
        scrollCallbackRef?.current?.(payload);

      } else if (events.some(e => e.endsWith(".delete"))) {
        _patchMessages(prev => prev.filter(m => m.$id !== payload.$id));

      } else if (events.some(e => e.endsWith(".update"))) {
        _patchMessages(prev => prev.map(m => m.$id === payload.$id ? payload : m));
      }
    }
  );
  return unsub;
}

function _subscribeReactions() {
  let unsub = () => {};
  try {
    unsub = client.subscribe(
      `databases.${DB}.collections.chatroom_reactions.documents`,
      ({ events, payload }) => {
        if (!events?.length) return;

        if (events.some(e => e.endsWith(".create"))) {
          _patchReactions(prev => {
            const existing = prev[payload.message_id] || [];
            if (existing.some(r => r.$id === payload.$id)) return prev;
            return { ...prev, [payload.message_id]: [...existing, payload] };
          });
        } else if (events.some(e => e.endsWith(".delete"))) {
          _patchReactions(prev => {
            const existing = prev[payload.message_id] || [];
            return { ...prev, [payload.message_id]: existing.filter(r => r.$id !== payload.$id) };
          });
        } else if (events.some(e => e.endsWith(".update"))) {
          _patchReactions(prev => {
            const existing = prev[payload.message_id] || [];
            return { ...prev, [payload.message_id]: existing.map(r => r.$id === payload.$id ? payload : r) };
          });
        }
      }
    );
  } catch { /* chatroom_reactions collection may not exist yet */ }
  return unsub;
}

/* ─── Initial data load ─────────────────────────────────────── */

async function _fetchInitialMessages() {
  try {
    const LIMIT = 40;
    const res = await databases.listDocuments(DB, CHAT, [
      Query.orderDesc("created_at"),
      Query.limit(LIMIT),
    ]);
    _messages       = sortMessages(res.documents);
    _hasMore        = res.documents.length >= LIMIT;
    _loadingHistory = false;
    _notify();

    // Load reactions for the initial batch
    _fetchReactionsForMessages(_messages.map(m => m.$id));
  } catch (e) {
    console.error("[chatroomStore] Failed to load history:", e);
    _loadingHistory = false;
    _notify();
  }
}

async function _fetchReactionsForMessages(ids) {
  if (!ids || ids.length === 0) return;

  // Only fetch for IDs we haven't loaded yet
  const unfetched = ids.filter(id => !_fetchedReactionIds.has(id));
  if (unfetched.length === 0) return;

  const res = await tryAppwrite(() =>
    databases.listDocuments(DB, "chatroom_reactions", [
      Query.equal("message_id", unfetched),
      Query.limit(500),
    ])
  );
  if (!res) return;

  unfetched.forEach(id => _fetchedReactionIds.add(id));

  _patchReactions(prev => {
    const next = { ...prev };
    res.documents.forEach(doc => {
      if (!next[doc.message_id]) next[doc.message_id] = [];
      if (!next[doc.message_id].some(r => r.$id === doc.$id)) {
        next[doc.message_id].push(doc);
      }
    });
    return next;
  });
}

const _fetchedReactionIds = new Set();

/* ─── Pagination (load older) ───────────────────────────────── */

let _loadingMore = false;

export async function loadOlderMessages(scrollContainerRef, programmaticScrollRef) {
  if (_loadingMore || !_hasMore || _messages.length === 0) return;
  _loadingMore = true;

  const el = scrollContainerRef?.current;
  const oldScrollHeight = el ? el.scrollHeight : 0;
  const oldScrollTop    = el ? el.scrollTop  : 0;

  try {
    const LIMIT = 40;
    const oldestMsg = _messages[0];
    const res = await databases.listDocuments(DB, CHAT, [
      Query.orderDesc("created_at"),
      Query.cursorAfter(oldestMsg.$id),
      Query.limit(LIMIT),
    ]);

    if (res.documents.length === 0) {
      _hasMore = false;
      _notify();
      return;
    }

    const olderMessages = [...res.documents].reverse();

    // Preserve scroll position (flushSync equivalent via direct DOM mutation before notify)
    const existingIds = new Set(_messages.map(m => m.$id));
    const filtered    = olderMessages.filter(m => !existingIds.has(m.$id));
    _messages         = sortMessages([...filtered, ..._messages]);
    if (res.documents.length < LIMIT) _hasMore = false;
    _notify();

    if (el) {
      requestAnimationFrame(() => {
        const diff = el.scrollHeight - oldScrollHeight;
        if (programmaticScrollRef) programmaticScrollRef.current = true;
        el.scrollTop = oldScrollTop + diff;
        requestAnimationFrame(() => {
          if (programmaticScrollRef) programmaticScrollRef.current = false;
        });
      });
    }

    // Also load reactions for older messages
    _fetchReactionsForMessages(olderMessages.map(m => m.$id));
  } catch (e) {
    console.error("[chatroomStore] loadOlderMessages failed:", e);
  } finally {
    _loadingMore = false;
  }
}

/* ─── Public init / teardown ────────────────────────────────── */

/**
 * Initialise the store once per browser session.
 * Safe to call multiple times — subsequent calls are no-ops.
 *
 * @param {{ scrollCallbackRef: React.MutableRefObject }} opts
 */
export function initChatroomStore({ scrollCallbackRef } = {}) {
  if (_initialized) return;
  _initialized = true;

  _fetchInitialMessages();
  _realtimeUnsubs.push(_subscribeMessages(scrollCallbackRef));
  _realtimeUnsubs.push(_subscribeReactions());
}

/**
 * Force a full re-fetch (e.g., after coming back from a hard refresh).
 * Resets the store to its initial state.
 */
export function refreshChatroomStore() {
  _messages       = [];
  _reactionsMap   = {};
  _loadingHistory = true;
  _hasMore        = true;
  _fetchedReactionIds.clear();
  _notify();
  _fetchInitialMessages();
}

/**
 * Destroy all realtime subscriptions (call only on full app teardown,
 * NOT on normal navigation away from /chat).
 */
export function destroyChatroomStore() {
  _realtimeUnsubs.forEach(fn => fn());
  _realtimeUnsubs = [];
  _initialized    = false;
}

/* ─── React subscription hook ───────────────────────────────── */

import { useState, useEffect, useCallback, useRef } from "react";

/**
 * Subscribe a React component to the chatroom store.
 * Returns a stable snapshot object that updates whenever the store changes.
 */
export function useChatroomStore({
  user,
  scrollContainerRef,
  messagesEndRef,
  programmaticScrollRef,
  setNewMessagesCount,
  setLatestNewMessage,
}) {
  // The scrollCallback ref stays stable so the subscription doesn't need re-opening
  const scrollCallbackRef = useRef(null);

  // Wire scroll callback to the current props (these may change)
  useEffect(() => {
    scrollCallbackRef.current = (payload) => {
      requestAnimationFrame(() => {
        if (!scrollContainerRef?.current) return;
        const el = scrollContainerRef.current;
        const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
        const isNearBottom   = distanceToBottom < 150;
        const isMyMessage    = payload.user_id === user?.$id;

        if (isMyMessage || isNearBottom) {
          if (programmaticScrollRef) programmaticScrollRef.current = true;
          if (messagesEndRef?.current) {
            messagesEndRef.current.scrollIntoView({ behavior: "instant", block: "end" });
          } else {
            el.scrollTop = el.scrollHeight;
          }
          requestAnimationFrame(() => {
            if (programmaticScrollRef) programmaticScrollRef.current = false;
          });
        } else {
          if (setNewMessagesCount) setNewMessagesCount(c => c + 1);
          if (setLatestNewMessage) setLatestNewMessage(payload);
        }
      });
    };
  });

  // Init store (idempotent)
  useEffect(() => {
    initChatroomStore({ scrollCallbackRef });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Subscribe to store changes
  const [snap, setSnap] = useState(_snapshot);

  useEffect(() => {
    // Immediately push current state (handles the case where store already has data)
    setSnap(_snapshot());

    _listeners.add(setSnap);
    return () => {
      _listeners.delete(setSnap);
    };
  }, []);

  const handleLoadOlder = useCallback(() => {
    return loadOlderMessages(scrollContainerRef, programmaticScrollRef);
  }, [scrollContainerRef, programmaticScrollRef]);

  // Expose setMessages for optimistic UI (send / delete in useChatInput)
  const setMessages = useCallback((updater) => {
    if (typeof updater === "function") {
      _messages = updater(_messages);
    } else {
      _messages = updater;
    }
    _notify();
  }, []);

  return {
    messages:         snap.messages,
    reactionsMap:     snap.reactionsMap,
    loadingHistory:   snap.loadingHistory,
    hasMore:          snap.hasMore,
    loadingMore:      _loadingMore,
    loadOlderMessages: handleLoadOlder,
    messagesRef:      { current: _messages }, // stable ref always pointing to latest
    setMessages,
    // Expose raw reactions fetch for when new messages are added
    fetchReactionsFor: _fetchReactionsForMessages,
  };
}
