import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { WifiOff, RefreshCw } from "lucide-react";

/* ─── Offline screen ───────────────────────────────────────────── */
export function OfflineScreen({ onRetry, retrying }) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 99999,
        background: "#09090b",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        fontFamily: "'Inter', sans-serif",
        paddingTop: "env(safe-area-inset-top, 0px)",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      {/* Ambient glow */}
      <div
        style={{
          position: "absolute",
          top: "20%",
          left: "50%",
          transform: "translateX(-50%)",
          width: "320px",
          height: "320px",
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(225,29,72,0.08) 0%, transparent 70%)",
          pointerEvents: "none",
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
        style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "28px", maxWidth: "320px", width: "100%", textAlign: "center" }}
      >
        {/* App logo */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "64px",
              height: "64px",
              borderRadius: "18px",
              overflow: "hidden",
              border: "1.5px solid rgba(225,29,72,0.25)",
              background: "rgba(225,29,72,0.06)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 0 0 8px rgba(225,29,72,0.04)",
            }}
          >
            <img
              src="/logo.png"
              alt="HailBantai"
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
              onError={(e) => {
                e.currentTarget.style.display = "none";
                e.currentTarget.parentElement.innerHTML =
                  `<span style="font-size:20px;font-weight:900;color:#E11D48">HB</span>`;
              }}
            />
          </div>

          {/* Wifi off icon badge */}
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "50%",
              background: "rgba(225,29,72,0.1)",
              border: "1px solid rgba(225,29,72,0.2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <WifiOff style={{ width: "22px", height: "22px", color: "#E11D48" }} />
          </div>
        </div>

        {/* Copy */}
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <h1
            style={{
              margin: 0,
              fontSize: "22px",
              fontWeight: 800,
              color: "#fafafa",
              letterSpacing: "-0.4px",
              lineHeight: 1.2,
            }}
          >
            No Internet Connection
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: "14px",
              color: "rgba(255,255,255,0.45)",
              lineHeight: 1.6,
            }}
          >
            HailBantai needs a connection to load.{"\n"}
            Check your Wi-Fi or mobile data and try again.
          </p>
        </div>

        {/* Retry button */}
        <motion.button
          onClick={onRetry}
          disabled={retrying}
          whileTap={{ scale: 0.96 }}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            width: "100%",
            height: "48px",
            background: retrying ? "rgba(225,29,72,0.5)" : "#E11D48",
            border: "none",
            borderRadius: "14px",
            color: "#fff",
            fontWeight: 700,
            fontSize: "14px",
            letterSpacing: "0.02em",
            cursor: retrying ? "not-allowed" : "pointer",
            transition: "background 0.2s",
            boxShadow: "0 4px 24px rgba(225,29,72,0.2)",
          }}
        >
          <motion.div
            animate={retrying ? { rotate: 360 } : { rotate: 0 }}
            transition={retrying ? { duration: 0.8, repeat: Infinity, ease: "linear" } : {}}
          >
            <RefreshCw style={{ width: "16px", height: "16px" }} />
          </motion.div>
          {retrying ? "Checking connection…" : "Try Again"}
        </motion.button>

        {/* Brand mark */}
        <p style={{ margin: 0, fontSize: "14px", color: "#ffffff", fontWeight: 700, letterSpacing: "0.05em" }}>
          <span style={{ color: "#E11D48" }}>HAIL</span>Bantai
        </p>
      </motion.div>
    </div>
  );
}

/* ─── Hook: network state ──────────────────────────────────────── */
// Uses @capacitor/network on native Android for reliable detection,
// falls back to browser online/offline events on web.
export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    let capacitorListener = null;

    async function initCapacitorNetwork() {
      try {
        const { Network } = await import("@capacitor/network");

        // Sync current status immediately
        const status = await Network.getStatus();
        setIsOnline(status.connected);

        // Listen to native network change events
        capacitorListener = await Network.addListener("networkStatusChange", (s) => {
          setIsOnline(s.connected);
        });
      } catch {
        // Not running in Capacitor native context — use browser events
        const goOnline  = () => setIsOnline(true);
        const goOffline = () => setIsOnline(false);
        window.addEventListener("online",  goOnline);
        window.addEventListener("offline", goOffline);
        return () => {
          window.removeEventListener("online",  goOnline);
          window.removeEventListener("offline", goOffline);
        };
      }
    }

    // Also always keep browser fallback listeners in case Capacitor events miss a change
    const goOnline  = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener("online",  goOnline);
    window.addEventListener("offline", goOffline);

    initCapacitorNetwork();

    return () => {
      window.removeEventListener("online",  goOnline);
      window.removeEventListener("offline", goOffline);
      if (capacitorListener?.remove) {
        capacitorListener.remove();
      }
    };
  }, []);

  return isOnline;
}
