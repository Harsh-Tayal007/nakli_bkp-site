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

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const outputArray = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; ++i) {
    outputArray[i] = raw.charCodeAt(i);
  }
  return outputArray;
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

  const userId = user?.$id;
  const subKey = userId ? `hb_push_sub_${userId}` : "hb_push_sub";
  const optedInKey = userId ? `hb_push_opted_in_${userId}` : "hb_push_opted_in";
  const deniedKey = userId ? `hb_push_denied_${userId}` : "hb_push_denied";

  const [subscribed, setSubscribed] = useState(() => {
    if (typeof window === "undefined") return false;
    const initialOptedIn = localStorage.getItem(userId ? `hb_push_opted_in_${userId}` : "hb_push_opted_in") === "1";
    if (Capacitor.isNativePlatform()) return initialOptedIn;
    const notDenied = !("Notification" in window) || Notification.permission !== "denied";
    return initialOptedIn && notDenied;
  });

  const [permission, setPermission] = useState(() => {
    if (Capacitor.isNativePlatform()) return "default";
    if (!("Notification" in window)) return "unsupported";
    return Notification.permission === "prompt" ? "default" : Notification.permission;
  });

  const [loading, setLoading] = useState(false);
  const swRegRef = useRef(null);
  const regListenerRef = useRef(null);
  const errListenerRef = useRef(null);
  const hasRegisteredThisSessionRef = useRef(false);

  // Synchronize subscribed state when user changes
  useEffect(() => {
    if (typeof window === "undefined") return;
    const optedIn = localStorage.getItem(optedInKey) === "1";
    if (Capacitor.isNativePlatform()) {
      setSubscribed(optedIn);
    } else {
      const notDenied = !("Notification" in window) || Notification.permission !== "denied";
      setSubscribed(optedIn && notDenied);
    }
  }, [userId, optedInKey]);

  // ── Register Web Service Worker with query params ─────────────────────────
  // Deferred to after window.load so the SW never races with ES module fetches.
  // Firefox keeps stale SWs aggressively — updateViaCache:'none' forces it to
  // always re-fetch the SW script rather than serve a cached (broken) copy.
  useEffect(() => {
    if (Capacitor.isNativePlatform() || !supported) return;

    const doRegister = async () => {
      const swUrl = `/push-sw.js?workerUrl=${encodeURIComponent(PUSH_WORKER_URL)}`;

      try {
        const reg = await navigator.serviceWorker.getRegistration("/");
        if (reg && reg.active) {
          const activeUrl = new URL(reg.active.scriptURL);
          const currentUrl = new URL(swUrl, window.location.origin);
          if (activeUrl.pathname === currentUrl.pathname && activeUrl.search === currentUrl.search) {
            swRegRef.current = reg;
            if (!isLocalhost) {
              const sub = await reg.pushManager.getSubscription();
              if (sub) {
                setSubscribed(true);
                localStorage.setItem(optedInKey, "1");
                localStorage.setItem(subKey, JSON.stringify({ type: "web", sub }));
              }
            }
            return;
          }
        }
      } catch (e) {
        console.warn("[Push] SW registration check failed:", e);
      }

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
            localStorage.setItem(optedInKey, "1");
            localStorage.setItem(subKey, JSON.stringify({ type: "web", sub }));
          } else if (isLocalhost && localStorage.getItem(optedInKey) === "1") {
            setSubscribed(true);
          } else if (!sub && !isLocalhost) {
            setSubscribed(false);
            localStorage.removeItem(optedInKey);
            localStorage.removeItem(subKey);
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
  }, [supported, isLocalhost, optedInKey, subKey]);

  // ── Listen for Native Push Actions & Foreground Suppression ───────────────
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let active = true;
    let actionHandle = null;
    let receiveHandle = null;
    let localNotifActionHandle = null;

    PushNotifications.addListener(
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
    ).then(h => {
      if (active) actionHandle = h;
      else h.remove();
    });

    PushNotifications.addListener(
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
              id: (Date.now() + Math.floor(Math.random() * 100)) % 2147483647,
              title,
              body,
              extra: { url: data?.url || "/dashboard" },
              smallIcon: "ic_launcher",
              iconColor: "#E11D48",
            }]
          }).catch(e => console.warn("[Push] LocalNotification failed:", e));

        } catch (e) {
          console.warn("[Push] pushNotificationReceived handler error:", e);
        }
      }
    ).then(h => {
      if (active) receiveHandle = h;
      else h.remove();
    });

    LocalNotifications.addListener(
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
    ).then(h => {
      if (active) localNotifActionHandle = h;
      else h.remove();
    });

    return () => {
      active = false;
      if (actionHandle) actionHandle.remove();
      if (receiveHandle) receiveHandle.remove();
      if (localNotifActionHandle) localNotifActionHandle.remove();
    };
  }, []);

  // ── Watch browser permission ──────────────────────────────────────────────
  useEffect(() => {
    if (Capacitor.isNativePlatform() || !supported) return;
    navigator.permissions?.query({ name: "notifications" }).then(status => {
      const normalize = (state) => state === "prompt" ? "default" : state;
      setPermission(normalize(status.state));
      status.onchange = () => {
        const p = normalize(status.state);
        setPermission(p);
        if (p === "denied") {
          setSubscribed(false);
          localStorage.removeItem(optedInKey);
        }
      };
    });
  }, [supported, optedInKey]);

  // ── Native Mobile Registration ────────────────────────────────────────────
  const registerNative = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      let permStatus = await PushNotifications.checkPermissions();
      if (permStatus.receive !== "granted") {
        permStatus = await PushNotifications.requestPermissions();
      }
      setPermission(permStatus.receive);
      if (permStatus.receive !== "granted") {
        localStorage.setItem(deniedKey, "1");
        return { ok: false, reason: "denied" };
      }

      const result = await new Promise((resolve) => {
        // Clean up previous registration/error listeners if they exist
        if (regListenerRef.current) {
          regListenerRef.current.then(l => l.remove()).catch(() => {});
        }
        if (errListenerRef.current) {
          errListenerRef.current.then(l => l.remove()).catch(() => {});
        }

        const resolveAndCleanup = (val) => {
          if (regListenerRef.current) {
            regListenerRef.current.then(l => l.remove()).catch(() => {});
            regListenerRef.current = null;
          }
          if (errListenerRef.current) {
            errListenerRef.current.then(l => l.remove()).catch(() => {});
            errListenerRef.current = null;
          }
          resolve(val);
        };

        regListenerRef.current = PushNotifications.addListener("registration", (token) => {
          resolveAndCleanup({ ok: true, token: token.value });
        });

        errListenerRef.current = PushNotifications.addListener("registrationError", (err) => {
          resolveAndCleanup({ ok: false, reason: err.error });
        });

        PushNotifications.register().catch((err) => {
          resolveAndCleanup({ ok: false, reason: err.message });
        });
      });

      if (!result.ok) {
        return { ok: false, reason: result.reason };
      }

      const subJson = { type: "fcm", token: result.token };
      if (user?.$id) {
        try {
          await databases.updateDocument(DB_ID, USERS_COL, user.$id, {
            pushSubscription: JSON.stringify(subJson),
          });
        } catch (e) {
          console.warn("[Push] FCM token save failed:", e.message);
        }
      }

      localStorage.setItem(subKey, JSON.stringify(subJson));
      localStorage.setItem(optedInKey, "1");
      localStorage.removeItem(deniedKey);
      setSubscribed(true);
      hasRegisteredThisSessionRef.current = true;
      return { ok: true, sub: subJson };

    } catch (err) {
      console.error("[Push] Native register failed:", err);
      return { ok: false, reason: err.message };
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [user, subKey, optedInKey, deniedKey]);

  // ── Auto-register on native startup & resume ──────────────────────────────
  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !user) return;

    const checkAndRegister = async (isStartup = false) => {
      try {
        const permStatus = await PushNotifications.checkPermissions();
        const optedIn = localStorage.getItem(optedInKey);
        const denied = localStorage.getItem(deniedKey);

        if (permStatus.receive === "granted") {
          // If startup, we must call registerNative to bind FCM listener for this session.
          // If resume, only call registerNative if we haven't registered this session yet.
          if (isStartup || !hasRegisteredThisSessionRef.current) {
            registerNative(true);
          }
        } else {
          // If not granted, only auto-prompt if not opted in and not explicitly denied before
          // We only auto-prompt on startup, not on every app state change resume!
          if (isStartup && !optedIn && !denied) {
            registerNative(false);
          }
        }
      } catch (err) {
        console.warn("[Push] Error checking permissions:", err);
      }
    };

    // Run on startup
    App.getState().then(state => {
      if (state.isActive) {
        checkAndRegister(true);
      }
    }).catch(() => {
      checkAndRegister(true);
    });

    // Run on app resume (when user might have changed permission in settings)
    const handleAppStateChange = App.addListener("appStateChange", (state) => {
      if (state.isActive) {
        checkAndRegister(false);
      }
    });

    return () => {
      handleAppStateChange.then(l => l.remove());
    };
  }, [user, registerNative, optedInKey, deniedKey]);

  // ── Web VAPID Registration ────────────────────────────────────────────────
  const registerWeb = useCallback(async () => {
    setLoading(true);
    try {
      const perm = await Notification.requestPermission();
      const normalize = (state) => state === "prompt" ? "default" : state;
      setPermission(normalize(perm));
      if (perm !== "granted") {
        return { ok: false, reason: "denied" };
      }

      if (isLocalhost) {
        const mockSub = { type: "web", sub: { endpoint: "http://localhost/mock-endpoint", keys: { auth: "mock", p256dh: "mock" } } };
        localStorage.setItem(subKey, JSON.stringify(mockSub));
        localStorage.setItem(optedInKey, "1");
        setSubscribed(true);
        return { ok: true, sub: mockSub, localOnly: true };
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

      localStorage.setItem(subKey, JSON.stringify(subJson));
      localStorage.setItem(optedInKey, "1");
      setSubscribed(true);
      return { ok: true, sub: subJson };
    } catch (err) {
      console.error("[Push] Web register failed:", err);
      return { ok: false, reason: err.message };
    } finally {
      setLoading(false);
    }
  }, [user, isLocalhost, subKey, optedInKey]);

  // ── Unified Subscribe Trigger ─────────────────────────────────────────────
  const subscribe = useCallback(async () => {
    if (!supported || loading) return { ok: false, reason: "unsupported" };

    if (Capacitor.isNativePlatform()) {
      return registerNative(false);
    } else {
      return registerWeb();
    }
  }, [supported, loading, registerNative, registerWeb]);

  // ── Unsubscribe ───────────────────────────────────────────────────────────
  const unsubscribe = useCallback(async () => {
    if (!supported) return;
    setLoading(true);
    try {
      if (!Capacitor.isNativePlatform() && !isLocalhost) {
        const reg = swRegRef.current ?? await navigator.serviceWorker.ready;
        const sub = await reg?.pushManager.getSubscription();
        await sub?.unsubscribe();
      }

      if (user?.$id) {
        try {
          await databases.updateDocument(DB_ID, USERS_COL, user.$id, { pushSubscription: null });
        } catch { }
      }

      localStorage.removeItem(subKey);
      localStorage.removeItem(optedInKey);
      setSubscribed(false);
    } catch (err) {
      console.error("[Push] Unsubscribe failed:", err);
    } finally {
      setLoading(false);
    }
  }, [supported, user, isLocalhost, subKey, optedInKey]);

  // ── Send via Worker fanning ───────────────────────────────────────────────
  const sendViaWorker = useCallback(async ({ title, body, url, tag, type, subscription }) => {
    if (isLocalhost || !PUSH_WORKER_URL) return false;

    const isChatPush = url?.replace(/\/$/, "") === "/chat" ||
      type === "reply" || type === "mention";

    console.log("[Push] sendViaWorker called", { isChatPush, isChatroomActive: isChatroomActive(), url, type });

    if (isChatPush && isChatroomActive()) {
      console.log("[Push] sendViaWorker BLOCKED — chatroom active");
      return false;
    }

    try {
      const sub = subscription ?? JSON.parse(localStorage.getItem(subKey) ?? "null");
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
  }, [isLocalhost, subKey]);

  // ── Send local fallback in-app ────────────────────────────────────────────
  const sendLocal = useCallback(({ title = "Bantai", body = "", url = "/dashboard", tag }) => {
    if (Capacitor.isNativePlatform()) return; // Native doesn't need browser local notification API fallback
    if (!("Notification" in window)) return;
    if (localStorage.getItem(optedInKey) !== "1") return;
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
  }, [optedInKey]);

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
