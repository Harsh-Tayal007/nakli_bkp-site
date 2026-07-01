import { useState, useEffect, useCallback, useRef } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { client } from "@/lib/appwrite";
import { Capacitor } from "@capacitor/core";
import {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  markAsDelivered,
} from "@/services/notification/notificationService";
import { usePush } from "@/context/PushNotificationContext";
import { drainNotificationQueue } from "@/utils/notificationQueue";
import { isChatroomActive } from "@/utils/chatroomPresence";
import { getOrFetch, clearCache, cacheKey } from "@/lib/queryCache";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const NOTIF_COL = import.meta.env.VITE_APPWRITE_COLLECTION_NOTIFICATIONS || "notifications";

const TYPE_VERB = {
  reply: "replied to your post",
  mention: "mentioned you",
  follow: "started following you",
  broadcast: "announces",
  streak: "streak reminder",
  system: "system alert",
};

const FOCUS_SYNC_THROTTLE = 5 * 60 * 1000; // 5 minutes throttle

export default function useNotifications() {
  const { user, profile } = useAuthStore();
  const { sendLocal } = usePush();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  const userId = user?.$id;
  const registrationDate = user?.registration || profile?.join_date || profile?.$createdAt;

  // Keep sendLocal stable so it never forces the subscription to re-run
  const sendLocalRef = useRef(sendLocal);
  useEffect(() => { sendLocalRef.current = sendLocal; }, [sendLocal]);

  const processedIdsRef = useRef(new Set());
  const hasFetchedRef = useRef(false);
  const prevUserIdRef = useRef(userId);
  if (prevUserIdRef.current !== userId) {
    prevUserIdRef.current = userId;
    hasFetchedRef.current = false;
  }

  // ── Fetch notifications & unread count ───────────────────────────────────
  const fetchAll = useCallback(async (showSpinner = false) => {
    if (!userId) return;
    if (showSpinner) setIsLoading(true);
    try {
      // 1. Fetch from Appwrite
      const docs = await getOrFetch(
        cacheKey("user", "notifications", userId),
        () => getNotifications(userId, { limit: 40, userRegistrationDate: registrationDate }),
        5 * 60 * 1000
      );
      const count = await getOrFetch(
        cacheKey("user", "notification_count", userId),
        () => getUnreadCount(userId, registrationDate),
        5 * 60 * 1000
      );

      // Trigger background delivery telemetry for undelivered notifications
      const undeliveredIds = docs.filter(d => !d.delivered).map(d => d.$id);
      if (undeliveredIds.length > 0) {
        markAsDelivered(undeliveredIds).catch(() => { });
      }

      // 2. Drain IndexedDB offline queue
      const offlineDocs = await drainNotificationQueue();

      // Merge offline items with online database items (avoid duplicates)
      const existingIds = new Set(docs.map(d => d.$id));
      const filteredOffline = offlineDocs.filter(d => !existingIds.has(d.$id));

      const merged = [...filteredOffline, ...docs].sort(
        (a, b) => new Date(b.$createdAt).getTime() - new Date(a.$createdAt).getTime()
      );

      // Local storage read broadcasts mapper
      const key = `hb_read_broadcasts_${userId}`;
      const readBroadcasts = JSON.parse(localStorage.getItem(key) || "[]");

      const notificationsWithReadState = merged.map(doc => {
        if (doc.recipientId === "broadcast") {
          return { ...doc, read: readBroadcasts.includes(doc.$id) };
        }
        return doc;
      });

      setNotifications(notificationsWithReadState);
      setUnreadCount(count);
    } catch (err) {
      console.warn("[useNotifications] Fetch notifications failed:", err.message);
    } finally {
      if (showSpinner) setIsLoading(false);
    }
  }, [userId, registrationDate]);

  // ── Initial load & Visibility change listener ────────────────────────────
  useEffect(() => {
    if (!userId) return;
    if (!hasFetchedRef.current) {
      hasFetchedRef.current = true;
      fetchAll(true);
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        const now = Date.now();
        const lastSync = window._hb_lastFocusSync || 0;
        if (now - lastSync > FOCUS_SYNC_THROTTLE) {
          window._hb_lastFocusSync = now;
          fetchAll(false); // quietly sync when tab gains focus
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [userId, fetchAll]);



  // ── Realtime listener ─────────────────────────────────────────────────────
  useEffect(() => {
    if (!userId) return;

    const channel = `databases.${DATABASE_ID}.collections.${NOTIF_COL}.documents`;

    const unsub = client.subscribe(channel, async (response) => {
      const { events, payload } = response;
      if (payload?.recipientId !== userId && payload?.recipientId !== "broadcast") return;

      // On web (non-native), ignore app OTA updates (actionUrl === "/updates")
      if (!Capacitor.isNativePlatform() && payload?.actionUrl === "/updates") return;

      const isCreate = events.some((e) => e.includes(".create"));
      const isUpdate = events.some((e) => e.includes(".update"));
      const isDelete = events.some((e) => e.includes(".delete"));

      if (isCreate) {
        clearCache(`user::notifications::${userId}`);
        clearCache(`user::notification_count::${userId}`);
        // Deduplicate — multiple active subscriptions can fire for the same event
        if (processedIdsRef.current.has(payload.$id)) return;
        processedIdsRef.current.add(payload.$id);
        // Prevent unbounded memory growth (keep last 50 IDs)
        if (processedIdsRef.current.size > 50) {
          const first = processedIdsRef.current.values().next().value;
          processedIdsRef.current.delete(first);
        }

        console.log("[Notif] isCreate", JSON.stringify({
          isChatroomActive: isChatroomActive(),
          windowFlag: window.__chatroomActive,
          threadId: payload.threadId,
          actionUrl: payload.actionUrl,
        }));

        const isChatNotif =
          payload.threadId === "chat" ||
          payload.actionUrl?.replace(/\/$/, "") === "/chat" ||
          payload.url?.replace(/\/$/, "") === "/chat";

        // ── GATE 2: Recipient is actively watching /chat ──
        if (isChatNotif && isChatroomActive()) {
          // Auto-mark read silently — no unread bump, no local alert
          markAsRead(payload.$id, userId).catch(() => {});
          setNotifications((prev) => {
            if (prev.some(d => d.$id === payload.$id)) return prev;
            return [{ ...payload, read: true }, ...prev].sort(
              (a, b) => new Date(b.$createdAt) - new Date(a.$createdAt)
            );
          });
          return; // ← exits before setUnreadCount and sendLocal
        }

        const key = `hb_read_broadcasts_${userId}`;
        const readBroadcasts = JSON.parse(localStorage.getItem(key) || "[]");
        let payloadRead = payload.recipientId === "broadcast"
          ? readBroadcasts.includes(payload.$id)
          : payload.read;

        // Normal path — user is NOT in active chatroom view
        setNotifications((prev) => {
          if (prev.some(d => d.$id === payload.$id)) return prev;
          return [{ ...payload, read: payloadRead }, ...prev].sort(
            (a, b) => new Date(b.$createdAt).getTime() - new Date(a.$createdAt).getTime()
          );
        });

        if (!payloadRead) {
          setUnreadCount((c) => c + 1);

          let title = "";
          let body = "";

          if (payload.replyContent) {
            title = `${payload.actorName || "Someone"} ${payload.message || TYPE_VERB[payload.type] || "sent you an alert"}`;
            body = payload.replyContent.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
          } else {
            title = payload.type === "broadcast" || payload.type === "streak" || payload.type === "system"
              ? payload.title || "Bantai Alert"
              : payload.actorName || "HailBantai";
            body = (payload.message || TYPE_VERB[payload.type] || "sent you an alert")
              .replace(/<[^>]+>/g, " ")
              .replace(/\s+/g, " ")
              .trim()
              .slice(0, 120);
          }

          const url = payload.actionUrl || "/dashboard";
          const tag = `hb-notif-${payload.$id}`;

          // Use ref — always current, never causes subscription to re-run
          sendLocalRef.current({ title, body, url, tag });
        }
      }

      if (isUpdate) {
        clearCache(`user::notifications::${userId}`);
        clearCache(`user::notification_count::${userId}`);
        const key = `hb_read_broadcasts_${userId}`;
        const readBroadcasts = JSON.parse(localStorage.getItem(key) || "[]");

        setNotifications((prev) =>
          prev.map((n) => {
            if (n.$id === payload.$id) {
              const payloadRead = payload.recipientId === "broadcast"
                ? readBroadcasts.includes(payload.$id)
                : payload.read;
              return { ...payload, read: payloadRead };
            }
            return n;
          })
        );
        const count = await getUnreadCount(userId);
        setUnreadCount(count);
      }

      if (isDelete) {
        clearCache(`user::notifications::${userId}`);
        clearCache(`user::notification_count::${userId}`);
        setNotifications((prev) => prev.filter((n) => n.$id !== payload.$id));
        const count = await getUnreadCount(userId);
        setUnreadCount(count);
      }
    });

    // Clean up subscription exactly once — no ref needed
    return () => unsub();
  }, [userId]); // ← only userId: subscription created once per user session

  // ── Operations ────────────────────────────────────────────────────────────
  const markRead = useCallback(async (notifId) => {
    if (!userId) return;
    // Optimistic UI update
    setNotifications((prev) =>
      prev.map((n) => (n.$id === notifId ? { ...n, read: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
    clearCache(`user::notifications::${userId}`);
    clearCache(`user::notification_count::${userId}`);
 
    try {
      await markAsRead(notifId, userId);
    } catch (err) {
      clearCache(`user::notifications::${userId}`);
      clearCache(`user::notification_count::${userId}`);
      fetchAll(false);
    }
  }, [userId, fetchAll]);

  const markAllRead = useCallback(async () => {
    if (!userId) return;
    // Optimistic UI update
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    clearCache(`user::notifications::${userId}`);
    clearCache(`user::notification_count::${userId}`);
 
    try {
      await markAllAsRead(userId);
    } catch (err) {
      clearCache(`user::notifications::${userId}`);
      clearCache(`user::notification_count::${userId}`);
      fetchAll(false);
    }
  }, [userId, fetchAll]);

  const remove = useCallback(async (notifId) => {
    if (!userId) return;
    const deletedNotif = notifications.find((n) => n.$id === notifId);

    // Optimistic UI update
    setNotifications((prev) => prev.filter((n) => n.$id !== notifId));
    if (deletedNotif && !deletedNotif.read) {
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    clearCache(`user::notifications::${userId}`);
    clearCache(`user::notification_count::${userId}`);
 
    try {
      await deleteNotification(notifId);
    } catch (err) {
      clearCache(`user::notifications::${userId}`);
      clearCache(`user::notification_count::${userId}`);
      fetchAll(false);
    }
  }, [userId, notifications, fetchAll]);

  return {
    notifications,
    unreadCount,
    isLoading,
    markRead,
    markAllRead,
    remove,
    refresh: () => fetchAll(false),
  };
}
