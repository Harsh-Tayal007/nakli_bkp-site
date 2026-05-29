import { createContext, useContext, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, AlertCircle, X } from "lucide-react";

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((type, message, duration = 4000) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, type, message }]);

    if (duration > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    }
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showSuccess = useCallback((msg, dur) => addToast("success", msg, dur), [addToast]);
  const showError = useCallback((msg, dur) => addToast("error", msg, dur), [addToast]);

  return (
    <ToastContext.Provider value={{ showSuccess, showError }}>
      {children}
      {/* Toast Container */}
      <div 
        style={{
          position: "fixed",
          top: "calc(16px + env(safe-area-inset-top, 0px))",
          right: "16px",
          zIndex: 9999,
          display: "flex",
          flexDirection: "column",
          gap: "8px",
          pointerEvents: "none"
        }}
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
              style={{
                pointerEvents: "auto",
                display: "flex",
                alignItems: "center",
                gap: "12px",
                padding: "12px 16px",
                borderRadius: "10px",
                border: toast.type === "success" 
                  ? "1px solid rgba(232,184,75,0.3)" 
                  : "1px solid rgba(220,60,60,0.3)",
                background: toast.type === "success"
                  ? "rgba(14,14,16,0.9)"
                  : "rgba(20,15,15,0.9)",
                color: toast.type === "success" ? "#E8B84B" : "#f47373",
                boxShadow: "0 10px 30px rgba(0,0,0,0.5)",
                backdropFilter: "blur(12px)",
                minWidth: "300px",
                maxWidth: "380px",
                fontFamily: "'Inter', sans-serif"
              }}
            >
              {toast.type === "success" ? (
                <CheckCircle2 style={{ height: "20px", width: "20px", flexShrink: 0, color: "#E8B84B" }} />
              ) : (
                <AlertCircle style={{ height: "20px", width: "20px", flexShrink: 0, color: "#f47373" }} />
              )}
              <p style={{ margin: 0, fontSize: "14px", fontWeight: 500, flex: 1, marginRight: "8px" }}>{toast.message}</p>
              <button
                onClick={() => removeToast(toast.id)}
                style={{
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  color: "currentColor",
                  opacity: 0.7,
                  padding: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}
                onMouseEnter={(e) => e.currentTarget.style.opacity = 1}
                onMouseLeave={(e) => e.currentTarget.style.opacity = 0.7}
              >
                <X style={{ height: "16px", width: "16px" }} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
};
