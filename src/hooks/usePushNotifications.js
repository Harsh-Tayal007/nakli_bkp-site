import { useState, useEffect, useCallback, useRef } from "react";
import { databases } from "@/lib/appwrite";
import { useAuthStore } from "@/store/useAuthStore";
import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { fetchCloudflareWorker, isWorkerUnavailableError } from "@/services/shared/cloudflareWorkerClient";

const VAPID_KEY       = import.meta.env.VITE_VAPID_PUBLIC_KEY || "BKdzJmnvkF0PQkXEYtbWOVw12UIIXHKPcoaihTFR7lU2Ibc6Z870I1TdmIQ1KAoA5z8UGwPcfXeM2EFhl61e5JE";
const PUSH_WORKER_URL = import.meta.env.VITE_PUSH_WORKER_URL || "https://unizuya-push.harshtayal710.workers.dev";
const DB_ID           = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const USERS_COL       = import.meta.env.VITE_APPWRITE_COLLECTION_USERS || "users";

const LS_SUB_KEY      = "hb_push_sub";
const LS_OPTED_IN_KEY = "hb_push_opted_in";

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64  = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw     = atob(base64);
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)));
}

export function usePushNotifications() {
  const { user } = useAuthStore();
  const isLocalhost = location.hostname === "localhost" || location.hostname === "127.0.0.1";
  const isSecure    = location.protocol === "https:" || isLocalhost;

  const supported =
    Capacitor.isNativePlatform() ||
    ("serviceWorker" in navigator &&
     "PushManager"   in window    &&
     "Notification"  in window    &&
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

  // ── Listen for Native Push Actions deep linking ───────────────────────────
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const actionListener = PushNotifications.addListener(
      "pushNotificationActionPerformed",
      (action) => {
        const data = action.notification.data;
        const path = data?.url ?? "/dashboard";
        // Deep link redirection inside webview
        window.location.href = path.startsWith("http") ? path : window.location.origin + path;
      }
    );

    return () => {
      actionListener.then(l => l.remove());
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

      await PushNotifications.register();

      return new Promise((resolve) => {
        const regListener = PushNotifications.addListener("registration", async (token) => {
          regListener.remove();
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
          errListener.remove();
          setLoading(false);
          resolve({ ok: false, reason: err.error });
        });
      });
    } catch (err) {
      console.error("[Push] Native register failed:", err);
      setLoading(false);
      return { ok: false, reason: err.message };
    }
  }, [user]);

  // ── Auto-register on native startup ────────────────────────────────────────
  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !user) return;
    const optedIn = localStorage.getItem(LS_OPTED_IN_KEY);
    const denied = localStorage.getItem("hb_push_denied");
    // Already opted in → just re-register to refresh token
    // Never shown prompt (optedIn is null and not denied) → auto-request on first launch
    if (optedIn === "1" || (!optedIn && !denied)) {
      registerNative();
    }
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
        } catch {}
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

    const absoluteUrl = url.startsWith("http") ? url : window.location.origin + url;
    const n = new Notification(title, {
      body,
      icon: "/logo.png",
      badge: "/favicon.svg",
      tag,
    });

    n.onclick = (e) => {
      e.preventDefault();
      window.focus();
      window.location.href = absoluteUrl;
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
