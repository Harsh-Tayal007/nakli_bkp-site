import { useState, useEffect, useCallback, useRef } from "react";
import { databases } from "@/lib/appwrite";
import { useAuthStore } from "@/store/useAuthStore";
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { PushNotifications } from "@capacitor/push-notifications";
import { fetchCloudflareWorker, isWorkerUnavailableError } from "@/services/shared/cloudflareWorkerClient";
import { isChatroomActive } from "@/utils/chatroomPresence";
import { LocalNotifications } from "@capacitor/local-notifications";

const VAPID_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY || "BMeWkE0M5N4bwyfhIVYLuF5zJ8Es2ThMk0rQEy54MDHb-qCAyINKmrDBVY47N33SSadEnXfE4YM-x4SAb-1Avkk";
const PUSH_WORKER_URL = (import.meta.env.VITE_PUSH_WORKER_URL || "https://unizuya-push.srking-9211.workers.dev").replace(/\/+$/, "");
const DB_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const USERS_COL = import.meta.env.VITE_APPWRITE_COLLECTION_USERS || "users";

const LS_SUB_KEY = "hb_push_sub";
const LS_OPTED_IN_KEY = "hb_push_opted_in";

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)));
}

export function usePushNotifications() {
  const { user } = useAuthStore();
  const isLocalhost = location.hostname === "localhost" || location.hostname === "127.0.0.1";
  const isSecure = location.protocol === "https:" || isLocalhost;

  const supported =
    Capacitor.isNativePlatform() ||
    ("serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window &&
      isSecure);

  const [subscribed, setSubscribed] = useState(() => {
    if (typeof window === "undefined") return false;
    const optedIn = localStorage.getItem(LS_OPTED_IN_KEY) === "1";
    if (Capacitor.isNativePlatform()) return optedIn;
    const notDenied = !("Notification" in window) || Notification.permission !== "denied";
    return optedIn && notDenied;
  });

  const [permission, setPermission] = useState(() => {
    if (Capacitor.isNativePlatform()) return "default";
    return "Notification" in window ? Notification.permission : "unsupported";
  });
  const [loading, setLoading] = useState(false);
  const swRegRef = useRef(null);

  // ── Register Web Service Worker with query params ─────────────────────────
  // Deferred to after window.load so the SW never races with ES module fetches.
  // Firefox keeps stale SWs aggressively — updateViaCache:'none' forces it to
  // always re-fetch the SW script rather than serve a cached (broken) copy.
  useEffect(() => {
    if (Capacitor.isNativePlatform() || !supported) return;

    const doRegister = () => {
      const swUrl = `/push-sw.js?workerUrl=${encodeURIComponent(PUSH_WORKER_URL)}`;
      navigator.serviceWorker.register(swUrl, {
        scope: "/",
        updateViaCache: "none", // always fetch fresh SW — prevents Firefox stale SW bug
      })
        .then(reg => {
          swRegRef.current = reg;
          if (!isLocalhost) return reg.pushManager.getSubscription();
          return null;
        })
        .then(sub => {
          if (sub) {
            setSubscribed(true);
            localStorage.setItem(LS_OPTED_IN_KEY, "1");
            localStorage.setItem(LS_SUB_KEY, JSON.stringify({ type: "web", sub }));
          } else if (isLocalhost && localStorage.getItem(LS_OPTED_IN_KEY) === "1") {
            setSubscribed(true);
          } else if (!sub && !isLocalhost) {
            setSubscribed(false);
            localStorage.removeItem(LS_OPTED_IN_KEY);
            localStorage.removeItem(LS_SUB_KEY);
          }
        })
        .catch(err => console.warn("[Push] SW ready failed:", err));
    };

    // Defer registration until after the page is fully loaded so the SW
    // cannot race with / intercept ES module fetches during initial load.
    if (document.readyState === "complete") {
      doRegister();
    } else {
      window.addEventListener("load", doRegister, { once: true });
    }
  }, [supported, isLocalhost]);

  // ── Listen for Native Push Actions & Foreground Suppression ───────────────
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const actionListener = PushNotifications.addListener(
      "pushNotificationActionPerformed",
      (action) => {
        const data = action.notification.data;
        const rawPath = data?.url ?? "/dashboard";
        
        let target = "/dashboard";
        try {
          target = rawPath.startsWith("http")
            ? new URL(rawPath).pathname
            : rawPath;
        } catch (urlErr) {
          console.warn("[Push] Failed to parse push notification URL:", urlErr);
          target = rawPath;
        }

        // Store as pending so the router can pick it up even if React hasn't
        // mounted yet (app started fresh from a killed state).
        window.__pendingPushPath = target;

        // Also fire a custom event for when the app is already running —
        // PushNavigationHandler (inside BrowserRouter) will call navigate().
        // Do NOT use history.pushState or window.location.href here:
        // both cause a full reload inside Capacitor's WebView → crash.
        window.dispatchEvent(
          new CustomEvent("capacitor-push-navigate", { detail: { path: target } })
        );
      }
    );

    const receiveListener = PushNotifications.addListener(
      "pushNotificationReceived",
      (notification) => {
        try {
          const data = notification.data;

          // With data-only FCM, title and body come through in data{}
          const title = data?.title || notification.title || "HailBantai";
          const body = data?.body || notification.body || "";

          const isChat =
            data?.url?.replace(/\/$/, "") === "/chat" ||
            data?.type === "reply" ||
            data?.type === "mention";

          // Suppress if user is actively in chatroom
          if (isChat && isChatroomActive()) {
            console.log("[Push] Suppressed chatroom notification — user is active.");
            return;
          }

          // App is foregrounded but user is NOT in /chat — show it manually
          // because data-only messages don't auto-display on Android
          LocalNotifications.schedule({
            notifications: [{
              id: Math.abs(Math.floor(Math.random() * 2147483647)),
              title,
              body,
              extra: { url: data?.url || "/dashboard" },
              smallIcon: "ic_stat_icon_config_sample",
              iconColor: "#E11D48",
            }]
          }).catch(e => console.warn("[Push] LocalNotification failed:", e));

        } catch (e) {
          console.warn("[Push] pushNotificationReceived handler error:", e);
        }
      }
    );

    const localNotifActionListener = LocalNotifications.addListener(
      "localNotificationActionPerformed",
      (action) => {
        try {
          const rawPath = action.notification.extra?.url ?? "/dashboard";
          
          let target = "/dashboard";
          try {
            target = rawPath.startsWith("http")
              ? new URL(rawPath).pathname
              : rawPath;
          } catch (urlErr) {
            target = rawPath;
          }

          window.__pendingPushPath = target;
          window.dispatchEvent(
            new CustomEvent("capacitor-push-navigate", { detail: { path: target } })
          );
        } catch (e) {
          console.warn("[Push] localNotificationActionPerformed handler error:", e);
        }
      }
    );

    return () => {
      actionListener.then(l => l.remove());
      receiveListener.then(l => l.remove());
      localNotifActionListener.then(l => l.remove());
    };
  }, []);

  // ── Watch browser permission ──────────────────────────────────────────────
  useEffect(() => {
    if (Capacitor.isNativePlatform() || !supported) return;
    navigator.permissions?.query({ name: "notifications" }).then(status => {
      setPermission(status.state === "prompt" ? "default" : status.state);
      status.onchange = () => {
        const p = status.state === "prompt" ? "default" : status.state;
        setPermission(p);
        if (status.state === "denied") {
          setSubscribed(false);
          localStorage.removeItem(LS_OPTED_IN_KEY);
        }
      };
    });
  }, [supported]);

  // ── Native Mobile Registration ────────────────────────────────────────────
  const registerNative = useCallback(async () => {
    setLoading(true);
    try {
      let permStatus = await PushNotifications.checkPermissions();
      if (permStatus.receive !== "granted") {
        permStatus = await PushNotifications.requestPermissions();
      }
      setPermission(permStatus.receive);
      if (permStatus.receive !== "granted") {
        localStorage.setItem("hb_push_denied", "1");
        setLoading(false);
        return { ok: false, reason: "denied" };
      }

      return new Promise((resolve) => {
        const regListener = PushNotifications.addListener("registration", async (token) => {
          regListener.remove();
          errListener.remove();
          const subJson = { type: "fcm", token: token.value };

          if (user?.$id) {
            try {
              await databases.updateDocument(DB_ID, USERS_COL, user.$id, {
                pushSubscription: JSON.stringify(subJson),
              });
            } catch (e) {
              console.warn("[Push] FCM token save failed:", e.message);
            }
          }

          localStorage.setItem(LS_SUB_KEY, JSON.stringify(subJson));
          localStorage.setItem(LS_OPTED_IN_KEY, "1");
          localStorage.removeItem("hb_push_denied");
          setSubscribed(true);
          setLoading(false);
          resolve({ ok: true, sub: subJson });
        });

        const errListener = PushNotifications.addListener("registrationError", (err) => {
          regListener.remove();
          errListener.remove();
          setLoading(false);
          resolve({ ok: false, reason: err.error });
        });

        PushNotifications.register().catch((err) => {
          regListener.remove();
          errListener.remove();
          setLoading(false);
          resolve({ ok: false, reason: err.message });
        });
      });
    } catch (err) {
      console.error("[Push] Native register failed:", err);
      setLoading(false);
      return { ok: false, reason: err.message };
    }
  }, [user]);

  // ── Auto-register on native startup & resume ──────────────────────────────
  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !user) return;

    const checkAndRegister = async () => {
      try {
        const permStatus = await PushNotifications.checkPermissions();
        const optedIn = localStorage.getItem(LS_OPTED_IN_KEY);
        const denied = localStorage.getItem("hb_push_denied");

        if (permStatus.receive === "granted") {
          // If permission is already granted, ensure we are registered and opted-in
          if (optedIn !== "1") {
            registerNative();
          }
        } else {
          // If not granted, only auto-prompt if not opted in and not explicitly denied before
          if (!optedIn && !denied) {
            registerNative();
          }
        }
      } catch (err) {
        console.warn("[Push] Error checking permissions on app state change:", err);
      }
    };

    // Run on startup
    App.getState().then(state => {
      if (state.isActive) {
        checkAndRegister();
      }
    }).catch(() => {
      checkAndRegister();
    });

    // Run on app resume (when user might have changed permission in settings)
    const handleAppStateChange = App.addListener("appStateChange", (state) => {
      if (state.isActive) {
        checkAndRegister();
      }
    });

    return () => {
      handleAppStateChange.then(l => l.remove());
    };
  }, [user, registerNative]);

  // ── Web VAPID Registration ────────────────────────────────────────────────
  const registerWeb = useCallback(async () => {
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== "granted") {
        setLoading(false);
        return { ok: false, reason: "denied" };
      }

      if (isLocalhost) {
        setSubscribed(true);
        localStorage.setItem(LS_OPTED_IN_KEY, "1");
        setLoading(false);
        return { ok: true, localOnly: true };
      }

      const reg = swRegRef.current ?? await navigator.serviceWorker.ready;
      swRegRef.current = reg;

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_KEY),
        });
      }

      const subJson = { type: "web", sub: sub.toJSON() };

      if (user?.$id) {
        try {
          await databases.updateDocument(DB_ID, USERS_COL, user.$id, {
            pushSubscription: JSON.stringify(subJson),
          });
        } catch (e) {
          console.warn("[Push] Web push subscription save failed:", e.message);
        }
      }

      localStorage.setItem(LS_SUB_KEY, JSON.stringify(subJson));
      localStorage.setItem(LS_OPTED_IN_KEY, "1");
      setSubscribed(true);
      setLoading(false);
      return { ok: true, sub: subJson };
    } catch (err) {
      console.error("[Push] Web register failed:", err);
      setLoading(false);
      return { ok: false, reason: err.message };
    }
  }, [user, isLocalhost]);

  // ── Unified Subscribe Trigger ─────────────────────────────────────────────
  const subscribe = useCallback(async () => {
    if (!supported || loading) return { ok: false, reason: "unsupported" };
    setLoading(true);

    if (Capacitor.isNativePlatform()) {
      return registerNative();
    } else {
      return registerWeb();
    }
  }, [supported, loading, registerNative, registerWeb]);

  // ── Unsubscribe ───────────────────────────────────────────────────────────
  const unsubscribe = useCallback(async () => {
    if (!supported) return;
    setLoading(true);
    try {
      if (Capacitor.isNativePlatform()) {
        await PushNotifications.removeAllListeners();
      } else if (!isLocalhost) {
        const reg = swRegRef.current ?? await navigator.serviceWorker.ready;
        const sub = await reg?.pushManager.getSubscription();
        await sub?.unsubscribe();
      }

      if (user?.$id) {
        try {
          await databases.updateDocument(DB_ID, USERS_COL, user.$id, { pushSubscription: null });
        } catch { }
      }

      localStorage.removeItem(LS_SUB_KEY);
      localStorage.removeItem(LS_OPTED_IN_KEY);
      setSubscribed(false);
    } catch (err) {
      console.error("[Push] Unsubscribe failed:", err);
    }
    setLoading(false);
  }, [supported, user, isLocalhost]);

  // ── Send via Worker fanning ───────────────────────────────────────────────
  const sendViaWorker = useCallback(async ({ title, body, url, tag, type, subscription }) => {
    if (!PUSH_WORKER_URL) return false;

    const isChatPush = url?.replace(/\/$/, "") === "/chat" ||
      type === "reply" || type === "mention";

    console.log("[Push] sendViaWorker called", { isChatPush, isChatroomActive: isChatroomActive(), url, type });

    if (isChatPush && isChatroomActive()) {
      console.log("[Push] sendViaWorker BLOCKED — chatroom active");
      return false;
    }

    try {
      const sub = subscription ?? JSON.parse(localStorage.getItem(LS_SUB_KEY) ?? "null");
      if (!sub) return false;
      const res = await fetchCloudflareWorker(`${PUSH_WORKER_URL}/send`, {
        timeoutMs: 8000,
        workerName: "Push worker",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub, title, body, url, tag, type }),
      });
      return res.ok;
    } catch (err) {
      if (!isWorkerUnavailableError(err)) {
        console.error("[Push] Worker send failed:", err);
      }
      return false;
    }
  }, []);

  // ── Send local fallback in-app ────────────────────────────────────────────
  const sendLocal = useCallback(({ title = "Bantai", body = "", url = "/dashboard", tag }) => {
    if (Capacitor.isNativePlatform()) return; // Native doesn't need browser local notification API fallback
    if (!("Notification" in window)) return;
    if (localStorage.getItem(LS_OPTED_IN_KEY) !== "1") return;
    if (Notification.permission !== "granted") return;

    const n = new Notification(title, {
      body,
      icon: "/logo.png",
      badge: "/favicon.svg",
      tag,
    });

    n.onclick = (e) => {
      e.preventDefault();
      window.focus();
      
      let target = "/dashboard";
      try {
        target = url.startsWith("http")
          ? new URL(url).pathname
          : url;
      } catch (urlErr) {
        target = url;
      }

      // Dispatch custom event for smooth client-side React Router navigation
      window.dispatchEvent(
        new CustomEvent("capacitor-push-navigate", { detail: { path: target } })
      );
    };
  }, []);

  return {
    supported,
    subscribed,
    permission,
    loading,
    isLocalhost,
    subscribe,
    unsubscribe,
    sendLocal,
    sendViaWorker,
  };
}
