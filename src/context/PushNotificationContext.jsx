import { createContext, useContext } from "react";
import { usePushNotifications } from "@/hooks/usePushNotifications";

const PushCtx = createContext(null);

export function PushNotificationProvider({ children }) {
  // Initiated at the root to maintain state across all layouts
  const push = usePushNotifications();
  return <PushCtx.Provider value={push}>{children}</PushCtx.Provider>;
}

export function usePush() {
  const ctx = useContext(PushCtx);
  if (!ctx) {
    throw new Error("usePush must be used inside a <PushNotificationProvider>");
  }
  return ctx;
}
