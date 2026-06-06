// src/lib/appEvents.js
export const analytics = {
  track: (eventName, properties = {}) => {
    // Extensible analytics hook: logs to console in dev mode, and silently no-ops when no production provider is active
    try {
      console.log(`[Analytics Event] "${eventName}":`, properties);
      if (window.analyticsProvider && typeof window.analyticsProvider.track === "function") {
        window.analyticsProvider.track(eventName, properties);
      }
    } catch (e) {
      console.warn("Analytics track failed: ", e);
    }
  }
};
