import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowUpCircle, RefreshCw, AlertTriangle, ShieldCheck } from "lucide-react";

export function UpdateAlertModal({
  isOpen,
  version,
  title,
  message,
  mandatory = false,
  onUpdate,
  onCancel,
  progress = null,
}) {
  const [updating, setUpdating] = useState(false);
  const isCurrentlyUpdating = updating || progress !== null;

  const handleUpdate = async () => {
    setUpdating(true);
    try {
      await onUpdate();
    } catch (err) {
      setUpdating(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 99999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
            fontFamily: "'Inter', sans-serif",
            paddingTop: "calc(20px + env(safe-area-inset-top, 0px))",
            paddingBottom: "calc(20px + env(safe-area-inset-bottom, 0px))",
          }}
        >
          {/* Backdrop overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={mandatory ? undefined : onCancel}
            style={{
              position: "absolute",
              inset: 0,
              background: "rgba(0, 0, 0, 0.8)",
              backdropFilter: "blur(8px)",
              WebkitBackdropFilter: "blur(8px)",
            }}
          />

          {/* Modal Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            style={{
              position: "relative",
              width: "100%",
              maxWidth: "400px",
              background: "#111113",
              border: "1.5px solid rgba(232, 184, 75, 0.15)",
              borderRadius: "24px",
              padding: "24px",
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.5), 0 0 40px rgba(232, 184, 75, 0.03)",
              color: "#fff",
              display: "flex",
              flexDirection: "column",
              gap: "20px",
              boxSizing: "border-box",
            }}
          >
            {/* Header Icon & Version Tag */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div
                style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "14px",
                  background: mandatory ? "rgba(248, 113, 113, 0.08)" : "rgba(232, 184, 75, 0.08)",
                  border: `1.5px solid ${mandatory ? "rgba(248, 113, 113, 0.2)" : "rgba(232, 184, 75, 0.2)"}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: mandatory ? "#F87171" : "#E8B84B",
                }}
              >
                {mandatory ? (
                  <AlertTriangle style={{ width: "22px", height: "22px" }} />
                ) : (
                  <ArrowUpCircle style={{ width: "22px", height: "22px" }} />
                )}
              </div>
              
              <div
                style={{
                  fontFamily: "'DM Mono', monospace",
                  fontSize: "11px",
                  fontWeight: 600,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: "#E8B84B",
                  background: "rgba(232, 184, 75, 0.08)",
                  padding: "4px 10px",
                  borderRadius: "8px",
                  border: "1px solid rgba(232, 184, 75, 0.15)",
                }}
              >
                v{version}
              </div>
            </div>

            {/* Description */}
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <h2
                style={{
                  margin: 0,
                  fontSize: "18px",
                  fontWeight: 800,
                  letterSpacing: "-0.01em",
                  color: "#fff",
                }}
              >
                {title || "Update Available"}
              </h2>
              <p
                style={{
                  margin: 0,
                  fontSize: "13.5px",
                  color: "rgba(255,255,255,0.45)",
                  lineHeight: "1.5",
                }}
              >
                {message || "A new update is available with performance improvements and bug fixes."}
              </p>
            </div>

            {/* Info Box (Mandatory Alert) */}
            {mandatory && (
              <div
                style={{
                  display: "flex",
                  gap: "10px",
                  padding: "12px 14px",
                  background: "rgba(248, 113, 113, 0.05)",
                  border: "1px solid rgba(248, 113, 113, 0.15)",
                  borderRadius: "12px",
                  fontSize: "12px",
                  lineHeight: "1.4",
                  color: "#F87171",
                  alignItems: "flex-start",
                }}
              >
                <AlertTriangle style={{ width: "16px", height: "16px", flexShrink: 0, marginTop: "2px" }} />
                <div>
                  <strong>Mandatory Update:</strong> This update contains critical fixes and is required to continue using the application.
                </div>
              </div>
            )}

            {/* Actions */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                width: "100%",
                marginTop: "4px",
              }}
            >
              <button
                onClick={handleUpdate}
                disabled={isCurrentlyUpdating}
                style={{
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  height: "48px",
                  width: "100%",
                  background: isCurrentlyUpdating ? "rgba(232, 184, 75, 0.2)" : "#E8B84B",
                  border: isCurrentlyUpdating ? "1.5px solid rgba(232, 184, 75, 0.3)" : "none",
                  borderRadius: "14px",
                  color: isCurrentlyUpdating ? "#fff" : "#111113",
                  fontWeight: 700,
                  fontSize: "14px",
                  cursor: isCurrentlyUpdating ? "not-allowed" : "pointer",
                  transition: "all 0.2s ease",
                  boxShadow: isCurrentlyUpdating ? "none" : "0 4px 20px rgba(232, 184, 75, 0.15)",
                  overflow: "hidden",
                }}
              >
                {isCurrentlyUpdating && progress !== null && (
                  <div
                    style={{
                      position: "absolute",
                      left: 0,
                      top: 0,
                      bottom: 0,
                      width: `${Math.max(progress, 3)}%`,
                      background: "rgba(232, 184, 75, 0.3)",
                      transition: "width 0.1s linear",
                      zIndex: 0,
                    }}
                  />
                )}
                <span style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", gap: "8px" }}>
                  {isCurrentlyUpdating ? (
                    <>
                      <RefreshCw style={{ width: "16px", height: "16px", animation: "spin 1s linear infinite" }} />
                      {progress !== null ? `Downloading... ${progress}%` : "Applying Update..."}
                    </>
                  ) : (
                    <>
                      <RefreshCw style={{ width: "16px", height: "16px" }} />
                      Update Now
                    </>
                  )}
                </span>
              </button>

              {!mandatory && !isCurrentlyUpdating && (
                <button
                  onClick={onCancel}
                  style={{
                    height: "48px",
                    width: "100%",
                    background: "rgba(255, 255, 255, 0.02)",
                    border: "1px solid rgba(255, 255, 255, 0.08)",
                    borderRadius: "14px",
                    color: "rgba(255, 255, 255, 0.6)",
                    fontWeight: 600,
                    fontSize: "14px",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "rgba(255, 255, 255, 0.04)";
                    e.currentTarget.style.color = "#fff";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "rgba(255, 255, 255, 0.02)";
                    e.currentTarget.style.color = "rgba(255, 255, 255, 0.6)";
                  }}
                >
                  Later
                </button>
              )}
            </div>
          </motion.div>
          <style>{`
            @keyframes spin { to { transform: rotate(360deg); } }
          `}</style>
        </div>
      )}
    </AnimatePresence>
  );
}
