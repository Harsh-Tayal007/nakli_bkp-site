import React from "react";
import { OfflineScreen } from "./OfflineScreen";

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
    // Force reload the page to clear the cache and fetch chunks again
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      // Detect if it is a module load/chunk fetch error (common when network drops during SPA route transition)
      const errorMsg = this.state.error?.message || "";
      const errorName = this.state.error?.name || "";
      
      const isChunkError = 
        errorName === "ChunkLoadError" || 
        /Failed to fetch dynamically imported module/i.test(errorMsg) ||
        /Loading chunk/i.test(errorMsg);

      if (isChunkError || !navigator.onLine) {
        return (
          <OfflineScreen 
            onRetry={this.handleRetry} 
            retrying={false} 
          />
        );
      }

      // Fallback for general rendering errors
      return (
        <div style={{
          position: "fixed",
          inset: 0,
          background: "#09090b",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          fontFamily: "'Inter', sans-serif",
          color: "#fff",
          textAlign: "center"
        }}>
          <h1 style={{ fontSize: "22px", fontWeight: 800, color: "#E11D48", marginBottom: "12px" }}>
            Something went wrong
          </h1>
          <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "14px", maxWidth: "400px", marginBottom: "24px", lineHeight: 1.6 }}>
            An unexpected error occurred while running the application. Please try reloading.
          </p>
          <button
            onClick={this.handleRetry}
            style={{
              padding: "12px 24px",
              background: "#E11D48",
              border: "none",
              borderRadius: "12px",
              color: "#fff",
              fontWeight: 700,
              cursor: "pointer",
              boxShadow: "0 4px 20px rgba(225,29,72,0.15)"
            }}
          >
            Reload App
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
