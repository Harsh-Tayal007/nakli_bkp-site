import { databases, account, ID } from "@/lib/appwrite";
import { Query, Permission, Role } from "appwrite";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const NOTIF_COL = import.meta.env.VITE_APPWRITE_COLLECTION_NOTIFICATIONS || "notifications";
const USERS_COL = import.meta.env.VITE_APPWRITE_COLLECTION_USERS || "users";
const PUSH_WORKER_URL = (import.meta.env.VITE_PUSH_WORKER_URL || "https://unizuya-push.srking-9211.workers.dev").replace(/\/+$/, "");

const RATE_LIMIT_HOUR = parseInt(import.meta.env.VITE_NOTIFICATION_RATE_LIMIT || "20", 10);

const PUSH_VERBS = {
  reply: "replied to your post",
  mention: "mentioned you",
  follow: "started following you",
  streak: "streak reminder",
  system: "system alert",
};

/**
 * Fire-and-forget: look up the recipient's stored push subscription and
 * dispatch a push notification via the Cloudflare Worker /send endpoint.
 * Called immediately after createNotification() so recipients get a push
 * even when the app is closed / in the background.
 */
async function dispatchPushToUser({ recipientId, type, actorName, message, replyContent, actionUrl, notificationId }) {
  if (!PUSH_WORKER_URL || !recipientId || recipientId === "broadcast") return;
  try {
    let userDoc;
    try {
      userDoc = await databases.getDocument(DATABASE_ID, USERS_COL, recipientId);
    } catch {
      return; // user doc not found / no read access
    }
    if (!userDoc?.pushSubscription) return;

    let sub;
    try { sub = JSON.parse(userDoc.pushSubscription); } catch { return; }

    const verb = PUSH_VERBS[type] ?? "sent you a notification";
    const title = `${actorName || "Someone"} ${verb}`;
    const rawBody = replyContent || message || "";
    const body = rawBody.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
    const url = actionUrl || "/dashboard/notifications";
    const tag = `hb-notif-${notificationId}`;

    // Non-blocking: don't hold up the notification creation
    fetch(`${PUSH_WORKER_URL}/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subscription: sub, title, body, url, tag, type, notificationId }),
    }).catch(err => console.warn("[NotifService] Push dispatch failed:", err.message));
  } catch (err) {
    console.warn("[NotifService] dispatchPushToUser error:", err.message);
  }
}

/**
 * Creates a notification document in Appwrite.
 * Enforces per-actor hourly rate limits.
 */
export async function createNotification({
  recipientId,
  type,
  actorId,
  actorName,
  actorAvatar = null,
  actorUsername = null,
  threadId = null,
  replyId = null,
  replyContent = null,
  message,
  actionUrl = null,
}) {
  if (recipientId === actorId && recipientId !== "broadcast") return null;

  const notifId = ID.unique();

  // Compute redirect URL for push & CTR tracking
  let computedActionUrl = actionUrl;
  if (!computedActionUrl) {
    if (type === "follow" && actorUsername) {
      computedActionUrl = `/profile/${actorUsername}`;
    } else if (threadId) {
      if (threadId === "chat") {
        computedActionUrl = "/chat";
      } else {
        computedActionUrl = replyId
          ? `/forum/${threadId}#reply-${replyId}`
          : `/forum/${threadId}`;
      }
    } else if (type === "system" || type === "broadcast") {
      computedActionUrl = `/notification/${notifId}`;
    } else if (type === "streak") {
      computedActionUrl = "/dashboard";
    }
  }

  // Enforce actor rate limit to prevent spam
  if (actorId) {
    try {
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      const recentNotifs = await databases.listDocuments(DATABASE_ID, NOTIF_COL, [
        Query.equal("actorId", actorId),
        Query.greaterThan("$createdAt", oneHourAgo),
        Query.limit(RATE_LIMIT_HOUR + 5),
      ]);
      if (recentNotifs.total >= RATE_LIMIT_HOUR) {
        throw new Error(`Rate limit exceeded: You have fanned out too many notifications recently.`);
      }
    } catch (err) {
      if (err.message?.includes("Rate limit")) throw err;
      console.warn("[NotificationService] Rate limit check skipped:", err.message);
    }
  }

  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(); // TTL 30 days

  let permissions = [];
  if (recipientId === "broadcast") {
    permissions = [
      Permission.read(Role.any()),
      Permission.update(Role.any()),
    ];
  } else {
    permissions = [
      Permission.read(Role.user(recipientId)),
      Permission.update(Role.user(recipientId)),
      Permission.delete(Role.user(recipientId)),
    ];
  }

  // Create the notification document. If Appwrite returns 401 (expired session)
  // we silently skip rather than crash — the background IIFE in callers already
  // swallows errors, but this makes the intent explicit and avoids console spam.
  let doc;
  try {
    doc = await databases.createDocument(DATABASE_ID, NOTIF_COL, notifId, {
      recipientId,
      type,
      actorId,
      actorName,
      actorAvatar,
      actorUsername,
      threadId,
      replyId,
      replyContent,
      message,
      actionUrl: computedActionUrl,
      read: false,
      delivered: false,
      clicked: false,
      expiresAt,
    }, permissions);
  } catch (err) {
    if (err?.code === 401 || err?.status === 401 || err?.message?.includes("401")) {
      // Session expired — verify and surface a clear warning instead of a cryptic 401
      try {
        await account.get(); // If this succeeds the session is valid → real permission issue
        console.error("[NotificationService] 401 on createDocument but session is valid — check collection permissions:", err.message);
      } catch {
        // Session genuinely expired — silently skip, user needs to re-auth
        console.warn("[NotificationService] Skipped notification: user session expired (401).");
      }
      return null;
    }
    throw err; // Re-throw any non-401 error so callers know something real went wrong
  }

  // Dispatch push to recipient immediately (fire-and-forget).
  // This ensures push works even when the recipient has the app closed.
  dispatchPushToUser({
    recipientId,
    type,
    actorName,
    message,
    replyContent,
    actionUrl: computedActionUrl,
    notificationId: doc.$id,
  });

  return doc;
}

/**
 * Fetch merged private & broadcast notifications for a recipient, sorted by $createdAt desc.
 */
export async function getNotifications(recipientId, { limit = 30, offset = 0, userRegistrationDate = null } = {}) {
  if (!recipientId) return [];

  // Fetch private notifications
  const privatePromise = databases.listDocuments(DATABASE_ID, NOTIF_COL, [
    Query.equal("recipientId", recipientId),
    Query.orderDesc("$createdAt"),
    Query.limit(limit + offset),
  ]);

  // Fetch broadcast notifications
  const broadcastQueries = [
    Query.equal("recipientId", "broadcast"),
    Query.orderDesc("$createdAt"),
    Query.limit(limit + offset),
  ];
  if (userRegistrationDate) {
    broadcastQueries.push(Query.greaterThanEqual("$createdAt", userRegistrationDate));
  }
  const broadcastPromise = databases.listDocuments(DATABASE_ID, NOTIF_COL, broadcastQueries);

  const [privateRes, broadcastRes] = await Promise.all([privatePromise, broadcastPromise]);

  // Merge, sort, and slice for pagination
  const merged = [...privateRes.documents, ...broadcastRes.documents]
    .sort((a, b) => new Date(b.$createdAt).getTime() - new Date(a.$createdAt).getTime());

  return merged.slice(offset, offset + limit);
}

/**
 * Fetch total unread notifications count, accounting for read broadcasts tracking.
 */
export async function getUnreadCount(recipientId, userRegistrationDate = null) {
  if (!recipientId) return 0;

  // 1. Unread private count
  const privateRes = await databases.listDocuments(DATABASE_ID, NOTIF_COL, [
    Query.equal("recipientId", recipientId),
    Query.equal("read", false),
    Query.limit(1),
  ]);

  // 2. Unread broadcast count
  const broadcastQueries = [
    Query.equal("recipientId", "broadcast"),
    Query.equal("read", false),
    Query.limit(100),
  ];
  if (userRegistrationDate) {
    broadcastQueries.push(Query.greaterThanEqual("$createdAt", userRegistrationDate));
  }
  const broadcastRes = await databases.listDocuments(DATABASE_ID, NOTIF_COL, broadcastQueries);

  // Subtract read broadcasts from local storage tracker
  let readBroadcasts = [];
  try {
    readBroadcasts = JSON.parse(localStorage.getItem(`hb_read_broadcasts_${recipientId}`) || "[]");
  } catch { /* ignore */ }

  const unreadBroadcastsCount = broadcastRes.documents.filter(doc => !readBroadcasts.includes(doc.$id)).length;

  return privateRes.total + unreadBroadcastsCount;
}

/**
 * Mark a single notification as read.
 * For broadcasts, we append the document ID to local storage tracker.
 */
export async function markAsRead(notifId, recipientId) {
  try {
    const doc = await databases.getDocument(DATABASE_ID, NOTIF_COL, notifId);
    if (doc.recipientId === "broadcast") {
      if (!recipientId) return doc;
      const key = `hb_read_broadcasts_${recipientId}`;
      const readBroadcasts = JSON.parse(localStorage.getItem(key) || "[]");
      if (!readBroadcasts.includes(notifId)) {
        readBroadcasts.push(notifId);
        localStorage.setItem(key, JSON.stringify(readBroadcasts));
      }

      // Update database document for CTR stats telemetry
      try {
        await databases.updateDocument(DATABASE_ID, NOTIF_COL, notifId, {
          clicked: true,
          delivered: true
        });
      } catch (e) {
        console.warn("[NotificationService] Failed to update broadcast telemetry:", e.message);
      }

      return { ...doc, read: true, clicked: true, delivered: true };
    } else {
      return await databases.updateDocument(DATABASE_ID, NOTIF_COL, notifId, {
        read: true,
        clicked: true,
        delivered: true
      });
    }
  } catch (err) {
    console.error("[NotificationService] markAsRead failed:", err.message);
    throw err;
  }
}

/**
 * Mark multiple notifications as delivered in the background.
 */
export async function markAsDelivered(notifIds) {
  if (!notifIds || notifIds.length === 0) return;
  const promises = notifIds.map(id =>
    databases.updateDocument(DATABASE_ID, NOTIF_COL, id, { delivered: true })
      .catch(err => console.warn(`[NotificationService] Failed to update delivery status for ${id}:`, err.message))
  );
  await Promise.allSettled(promises);
}

/**
 * Bulk mark all notifications as read for a recipient.
 */
export async function markAllAsRead(recipientId) {
  if (!recipientId) return;

  // 1. Fetch unread private notifications
  const privateRes = await databases.listDocuments(DATABASE_ID, NOTIF_COL, [
    Query.equal("recipientId", recipientId),
    Query.equal("read", false),
    Query.limit(100),
  ]);

  // Mark all private notifications as read in parallel
  const privateUpdates = privateRes.documents.map(doc =>
    databases.updateDocument(DATABASE_ID, NOTIF_COL, doc.$id, { read: true })
  );

  // 2. Fetch all broadcasts
  const broadcastRes = await databases.listDocuments(DATABASE_ID, NOTIF_COL, [
    Query.equal("recipientId", "broadcast"),
    Query.limit(100),
  ]);

  // Mark all broadcasts as read locally
  try {
    const key = `hb_read_broadcasts_${recipientId}`;
    const readBroadcasts = broadcastRes.documents.map(d => d.$id);
    localStorage.setItem(key, JSON.stringify(readBroadcasts));
  } catch { /* ignore */ }

  await Promise.allSettled(privateUpdates);
}

/**
 * Delete a notification document.
 */
export async function deleteNotification(notifId) {
  return databases.deleteDocument(DATABASE_ID, NOTIF_COL, notifId);
}

/**
 * Helper to get user ID by username (used for resolves in follows/mentions).
 */
export async function getUserIdByUsername(username) {
  if (!username) return null;
  const res = await databases.listDocuments(DATABASE_ID, USERS_COL, [
    Query.equal("username", username),
    Query.limit(1),
    Query.select(["user_id", "avatar_url", "username"]), // select minimal keys
  ]);
  if (res.total > 0) {
    const doc = res.documents[0];
    return {
      userId: doc.user_id,
      avatarUrl: doc.avatar_url || "",
      username: doc.username || "",
    };
  }
  return null;
}

/**
 * Creates a broadcast notification document and sends it via CF Worker push fanning.
 */
export async function broadcastNotification({ title, message, actionUrl }) {
  // 1. Create document
  const doc = await createNotification({
    recipientId: "broadcast",
    type: "broadcast",
    actorId: null,
    actorName: "HAILBantai",
    message: message,
  });

  const finalActionUrl = (actionUrl && actionUrl.trim() !== "")
    ? actionUrl.trim()
    : `/notification/${doc?.$id}`;

  if (doc) {
    try {
      await databases.updateDocument(DATABASE_ID, NOTIF_COL, doc.$id, {
        title,
        actionUrl: finalActionUrl,
      });
    } catch (e) {
      console.warn("Failed to set title/actionUrl on broadcast document:", e.message);
    }
  }

  // 2. Fetch subscribers
  let usersWithSubs = [];
  try {
    const res = await databases.listDocuments(DATABASE_ID, USERS_COL, [
      Query.isNotNull("pushSubscription"),
      Query.limit(100),
    ]);
    usersWithSubs = res.documents;
  } catch (e) {
    console.warn("Failed to fetch users with push subscriptions:", e.message);
  }

  // 3. Dispatch to worker
  const workerUrl = (import.meta.env.VITE_PUSH_WORKER_URL || "https://unizuya-push.srking-9211.workers.dev").replace(/\/+$/, "");
  if (usersWithSubs.length > 0 && workerUrl) {
    const subs = usersWithSubs.map(u => {
      try { return JSON.parse(u.pushSubscription); } catch { return null; }
    }).filter(Boolean);

    try {
      await fetch(`${workerUrl}/broadcast`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscriptions: subs,
          title,
          body: message,
          url: finalActionUrl,
          notificationId: doc?.$id,
        }),
      });
    } catch (err) {
      console.error("[Broadcast] CF worker push failed:", err.message);
    }
  }

  return doc;
}

