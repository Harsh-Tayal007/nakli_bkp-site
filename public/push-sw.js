/**
 * push-sw.js - /public/push-sw.js
 * Service worker for receiving Web Push alerts on background/inactive states.
 */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

// Retrieve Worker URL passed dynamically on registration query params
const getWorkerUrl = () => {
  const urlParams = new URL(self.location).searchParams;
  return urlParams.get("workerUrl") || "https://unizuya-push.srking-9211.workers.dev";
};

// ── Gate 4: Track whether the /chat page is currently focused ───────────────────
let chatroomIsActive = false;

// ── Push received ─────────────────────────────────────────────────────────────
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data?.json() ?? {};
  } catch {
    data = { title: "Bantai", body: event.data?.text() ?? "" };
  }

  const {
    title = "Bantai",
    body = "",
    url = "/dashboard",
    icon = "/logo.png",
    badge = "/favicon.svg",
    tag = "hb-notif",
    type,
    notificationId,
  } = data;

  const notifTag = type === "changelog" ? "hb-changelog" : tag;
  const workerUrl = getWorkerUrl();

  const promise = (async () => {
    // 1. Telemetry: Ping delivery received
    if (notificationId && workerUrl) {
      try {
        await fetch(`${workerUrl}/delivery/received`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notificationId }),
        });
      } catch (err) {
        console.warn("[SW] Telemetry ping failed:", err.message);
      }
    }

    // 2. Local Queue: Store notification in IndexedDB if app is closed
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const isAppOpen = clients.some(c => new URL(c.url).origin === self.location.origin);

    if (!isAppOpen) {
      try {
        // Queue it locally using native IndexedDB
        await queueOfflineNotification(data);
      } catch (qErr) {
        console.warn("[SW] Queue offline notification failed:", qErr.message);
      }
    }

    // 3. Show native OS notification banner
    const isChatNotif = url?.replace(/\/$/, "") === "/chat" || type === "reply" || type === "mention" || tag?.includes("chat");
    if (isChatNotif) {
      // Primary: postMessage flag set by Chatroom.jsx (reliable across tab states)
      if (chatroomIsActive) {
        console.log("[SW] Suppressing — CHATROOM_ACTIVE flag set.");
        return;
      }
      // Fallback: inspect client URLs in case postMessage was missed
      const isChatClientActive = clients.some(c => {
        try {
          const pathname = new URL(c.url).pathname.replace(/\/$/, "");
          return pathname === "/chat" && c.visibilityState === "visible";
        } catch { return false; }
      });
      if (isChatClientActive) {
        console.log("[SW] Suppressing — /chat client visible.");
        return;
      }
    }

    return self.registration.showNotification(title, {
      body,
      icon,
      badge,
      tag: notifTag,
      renotify: true,
      requireInteraction: false,
      data: { url, notificationId },
      actions: [
        { action: "open", title: "View" },
        { action: "dismiss", title: "Dismiss" },
      ],
    });
  })();

  event.waitUntil(promise);
});

// ── Notification clicked ──────────────────────────────────────────────────────
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  if (event.action === "dismiss") return;

  const path = event.notification.data?.url ?? "/dashboard";
  const notificationId = event.notification.data?.notificationId;
  const targetUrl = path.startsWith("http") ? path : self.location.origin + path;
  const workerUrl = getWorkerUrl();

  const promise = (async () => {
    // Telemetry: Ping click interaction
    if (notificationId && workerUrl) {
      try {
        await fetch(`${workerUrl}/delivery/clicked`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notificationId }),
        });
      } catch (err) {
        console.warn("[SW] Telemetry clicked ping failed:", err.message);
      }
    }

    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = clients.find(c => new URL(c.url).origin === self.location.origin);

    if (existing) {
      await existing.focus();
      existing.postMessage({ type: "SW_NAVIGATE", url: targetUrl });
      return;
    }

    return self.clients.openWindow(targetUrl);
  })();

  event.waitUntil(promise);
});

// ── Push subscription change (auto-renew rotated keys) ────────────────────────
self.addEventListener("pushsubscriptionchange", (event) => {
  const workerUrl = getWorkerUrl();
  if (!workerUrl) return;

  const promise = (async () => {
    const newSubscription = await self.registration.pushManager.subscribe(event.oldSubscription.options);
    await fetch(`${workerUrl}/subscription/rotate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        oldEndpoint: event.oldSubscription.endpoint,
        newSubscription: newSubscription.toJSON(),
      }),
    });
  })();

  event.waitUntil(promise);
});

// ── Message handler ─────────────────────────────────────────────────────
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();

  // ── Gate 4: Track whether app has /chat focused ──
  if (event.data?.type === "CHATROOM_ACTIVE") {
    chatroomIsActive = event.data.active === true;
    console.log("[SW] chatroomIsActive =", chatroomIsActive);
  }
});

// ── IndexedDB Queue Helper ────────────────────────────────────────────────────
function queueOfflineNotification(data) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("hb_offline_notifications", 1);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains("notifications_queue")) {
        db.createObjectStore("notifications_queue", { keyPath: "$id" });
      }
    };
    req.onsuccess = (e) => {
      const db = e.target.result;
      try {
        const tx = db.transaction("notifications_queue", "readwrite");
        const store = tx.objectStore("notifications_queue");
        // Ensure notif has a unique ID, fallback if missing
        if (!data.$id) data.$id = `offline-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
        store.put(data);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      } catch (err) {
        reject(err);
      }
    };
    req.onerror = (e) => reject(e.target.error);
  });
}
