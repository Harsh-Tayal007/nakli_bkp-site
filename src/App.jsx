import { useState, useEffect } from "react";
import { AnimatePresence, m, LazyMotion, domAnimation } from "framer-motion";
import { ThemeProvider } from "@/components/theme-provider";
import { ToastProvider } from "@/context/ToastContext";
import { SidebarProvider } from "@/context/SidebarContext";
import { AppRoutes } from "@/routes/AppRoutes";
import { OfflineScreen, useOnlineStatus } from "@/components/OfflineScreen";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { SplashScreen } from "@capacitor/splash-screen";
import { PushNotificationProvider } from "@/context/PushNotificationContext";

// OTA Update Imports
import { useOtaUpdater } from "@/hooks/updates/useOtaUpdater";
import { useApkUpdater } from "@/hooks/updates/useApkUpdater";
import { UpdateAlertModal } from "@/components/updates/UpdateAlertModal";
import { WhatsNewModal } from "@/components/updates/WhatsNewModal";

function App() {
  const isOnline = useOnlineStatus();
  const [retrying, setRetrying] = useState(false);

  // Invoke global OTA check and management hook
  const {
    updateAvailable,
    whatsNewRelease,
    isAlertOpen,
    isWhatsNewOpen,
    applyUpdate,
    postponeUpdate,
    dismissWhatsNew,
  } = useOtaUpdater();

  const {
    apkUpdateAvailable,
    whatsNewApkRelease,
    isApkAlertOpen,
    isWhatsNewApkOpen,
    applyApkUpdate,
    postponeApkUpdate,
    dismissWhatsNewApk,
    downloadProgress,
  } = useApkUpdater();

  // Fade out the app startup loader once mounted
  useEffect(() => {
    // Hide the native splash screen smoothly if running in Capacitor
    SplashScreen.hide({
      fadeOutDuration: 400
    }).catch(() => {});

    const timer = setTimeout(() => {
      const loader = document.getElementById("app-startup-loader");
      if (loader) {
        loader.style.opacity = "0";
        loader.style.pointerEvents = "none";
        setTimeout(() => loader.remove(), 400);
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, []);

  // Unified global keyboard listener for "/" search shortcut
  useEffect(() => {
    const handler = (e) => {
      if (e.key === "/" && !e.target.matches("input,textarea,[contenteditable]")) {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("trigger-search-modal"));
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // Retry: actively fetch a tiny resource to confirm real connectivity
  const handleRetry = async () => {
    setRetrying(true);
    try {
      await fetch("https://www.gstatic.com/generate_204", {
        method: "HEAD",
        mode: "no-cors",
        cache: "no-store",
      });
      // If fetch resolves (even opaque), we likely have internet
      // navigator.onLine will update and the overlay will dismiss
    } catch {
      // Still offline — stays on screen
    } finally {
      // Give the browser a moment to fire the "online" event naturally
      setTimeout(() => setRetrying(false), 1200);
    }
  };

  return (
    <LazyMotion features={domAnimation}>
      <ThemeProvider defaultTheme="dark" storageKey="hailbantai-theme">
      <ToastProvider>
        <SidebarProvider>
          <ErrorBoundary>
            <PushNotificationProvider>
              <AppRoutes />
            </PushNotificationProvider>
          </ErrorBoundary>

          {/* Over-The-Air Update Alerts */}
          <UpdateAlertModal
            isOpen={isAlertOpen}
            version={updateAvailable?.version}
            title={updateAvailable?.title}
            message={updateAvailable?.shortMessage}
            mandatory={updateAvailable?.mandatory}
            onUpdate={applyUpdate}
            onCancel={postponeUpdate}
          />

          <WhatsNewModal
            isOpen={isWhatsNewOpen}
            version={whatsNewRelease?.version}
            title={whatsNewRelease?.title}
            changelogHtml={whatsNewRelease?.changelog}
            onDismiss={dismissWhatsNew}
          />

          {/* APK Native Update Alerts */}
          <UpdateAlertModal
            isOpen={isApkAlertOpen}
            version={apkUpdateAvailable?.version}
            title="New Version Available"
            message={apkUpdateAvailable?.cleanReleaseNotes || `A new version of HAILBANTAI is available (v${apkUpdateAvailable?.version}). Please update to the latest version to continue.`}
            mandatory={apkUpdateAvailable?.isMandatory || false}
            onUpdate={applyApkUpdate}
            onCancel={postponeApkUpdate}
            progress={downloadProgress}
          />

          <WhatsNewModal
            isOpen={isWhatsNewApkOpen}
            version={whatsNewApkRelease?.version}
            title={whatsNewApkRelease?.title || "What's Changed"}
            changelogHtml={whatsNewApkRelease?.body}
            onDismiss={dismissWhatsNewApk}
          />

          {/* Offline overlay — sits above everything including modals */}
          <AnimatePresence>
            {!isOnline && (
              <m.div
                key="offline-overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                style={{ position: "fixed", inset: 0, zIndex: 99999 }}
              >
                <OfflineScreen onRetry={handleRetry} retrying={retrying} />
              </m.div>
            )}
          </AnimatePresence>
        </SidebarProvider>
      </ToastProvider>
    </ThemeProvider>
  </LazyMotion>
);
}

export default App;

