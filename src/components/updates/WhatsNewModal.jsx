import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Check } from "lucide-react";

export function WhatsNewModal({
  isOpen,
  version,
  title,
  changelogHtml,
  onDismiss,
}) {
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
            onClick={onDismiss}
            style={{
              position: "absolute",
              inset: 0,
              background: "var(--modal-backdrop-bg, rgba(0, 0, 0, 0.85))",
              backdropFilter: "var(--modal-backdrop-filter, blur(10px))",
              WebkitBackdropFilter: "var(--modal-backdrop-filter, blur(10px))",
            }}
          />

          {/* Modal Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", stiffness: 350, damping: 28 }}
            style={{
              position: "relative",
              width: "100%",
              maxWidth: "460px",
              maxHeight: "85vh",
              background: "#0d0d0f",
              border: "1.5px solid rgba(232, 184, 75, 0.15)",
              borderRadius: "28px",
              padding: "26px",
              boxShadow: "0 25px 60px rgba(0, 0, 0, 0.6), 0 0 50px rgba(232, 184, 75, 0.04)",
              color: "#fff",
              display: "flex",
              flexDirection: "column",
              boxSizing: "border-box",
            }}
          >
            {/* Header Badge */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px", flexShrink: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <div
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "10px",
                    background: "rgba(232, 184, 75, 0.08)",
                    border: "1px solid rgba(232, 184, 75, 0.2)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#E8B84B",
                  }}
                >
                  <Sparkles style={{ width: "16px", height: "16px" }} />
                </div>
                <span
                  style={{
                    fontFamily: "'DM Mono', monospace",
                    fontSize: "11px",
                    fontWeight: 600,
                    letterSpacing: "0.1em",
                    textTransform: "uppercase",
                    color: "rgba(255,255,255,0.4)",
                  }}
                >
                  What's New
                </span>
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

            {/* Title */}
            <h2
              style={{
                margin: "0 0 16px 0",
                fontSize: "24px",
                fontWeight: 900,
                letterSpacing: "-0.02em",
                color: "#fff",
                lineHeight: "1.2",
                flexShrink: 0,
              }}
            >
              {title || "Welcome to the latest version!"}
            </h2>

            {/* Scrollable Rich Text Body */}
            <div
              style={{
                flex: "1 1 auto",
                overflowY: "auto",
                paddingRight: "6px",
                marginBottom: "20px",
                fontSize: "14px",
                color: "rgba(255,255,255,0.7)",
                lineHeight: "1.65",
              }}
              className="custom-scrollbar"
            >
              {changelogHtml ? (
                <div
                  className="tiptap-prose"
                  style={{ fontSize: "0.875rem" }}
                  dangerouslySetInnerHTML={{ __html: changelogHtml }}
                />
              ) : (
                <p style={{ margin: 0, opacity: 0.5, fontStyle: "italic" }}>
                  No release details provided. Enjoy the latest stability improvements!
                </p>
              )}
            </div>

            {/* Dismiss CTA */}
            <div style={{ flexShrink: 0 }}>
              <button
                onClick={onDismiss}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  height: "48px",
                  width: "100%",
                  background: "#E8B84B",
                  border: "none",
                  borderRadius: "14px",
                  color: "#111113",
                  fontWeight: 700,
                  fontSize: "14px",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                  boxShadow: "0 4px 20px rgba(232, 184, 75, 0.15)",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "#dca93a";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "#E8B84B";
                }}
              >
                <Check style={{ width: "16px", height: "16px" }} />
                Dope, Let's Go
              </button>
            </div>
          </motion.div>
          <style>{`
            .custom-scrollbar::-webkit-scrollbar {
              width: 5px;
            }
            .custom-scrollbar::-webkit-scrollbar-track {
              background: transparent;
            }
            .custom-scrollbar::-webkit-scrollbar-thumb {
              background: rgba(255,255,255,0.1);
              border-radius: 99px;
            }
            .custom-scrollbar::-webkit-scrollbar-thumb:hover {
              background: rgba(255,255,255,0.2);
            }
          `}</style>
        </div>
      )}
    </AnimatePresence>
  );
}
