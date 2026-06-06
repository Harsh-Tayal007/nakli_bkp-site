import { useState, useEffect, useCallback } from "react";
import { Capacitor } from "@capacitor/core";
import { LiveUpdate } from "@capawesome/capacitor-live-update";
import { Browser } from "@capacitor/browser";
import { apkService } from "@/services/updates/apkService";
import { updateLogsService } from "@/services/updates/updateLogsService";

export function useApkUpdater() {
  const [apkUpdateAvailable, setApkUpdateAvailable] = useState(null);
  const [whatsNewApkRelease, setWhatsNewApkRelease] = useState(null);
  const [isApkAlertOpen, setIsApkAlertOpen] = useState(false);
  const [isWhatsNewApkOpen, setIsWhatsNewApkOpen] = useState(false);

  const getSiteUrl = useCallback(() => {
    const origin = window.location.origin;
    if (origin.includes("localhost") || origin.includes("127.0.0.1") || origin.includes("192.168.")) {
      return "http://localhost:5173";
    }
    return "https://hailbantai.in"; // Production domain fallback
  }, []);

  const checkForApkUpdates = useCallback(async () => {
    if (!Capacitor.isNativePlatform()) return;

    try {
      // Helper function to compare semver versions
      const compareVersions = (a, b) => {
        const parseVer = (v) => String(v || "").replace(/^v/i, "").split(".").map(x => parseInt(x, 10) || 0);
        const aParts = parseVer(a);
        const bParts = parseVer(b);
        for (let i = 0; i < Math.max(aParts.length, bParts.length); i++) {
          const ap = aParts[i] || 0;
          const bp = bParts[i] || 0;
          if (ap !== bp) return ap - bp;
        }
        return 0;
      };

      // 1. Get running native app version
      let nativeApkVersion = "1.0.0";
      try {
        const { versionName } = await LiveUpdate.getVersionName();
        nativeApkVersion = versionName || "1.0.0";
      } catch (err) {
        console.warn("[APK Updater] Failed to get native app version name:", err);
      }

      console.log(`[APK Updater] Local running native APK version: ${nativeApkVersion}`);

      // 2. Fetch latest active release from Appwrite
      const latestRelease = await apkService.getLatest();
      if (!latestRelease) {
        console.log("[APK Updater] No active APK releases found in database.");
        return;
      }

      console.log(`[APK Updater] Latest active APK in database: v${latestRelease.version}`);

      // 3. Compare versions
      const comparison = compareVersions(latestRelease.version, nativeApkVersion);
      if (comparison > 0) {
        console.log(`[APK Updater] Newer APK version available (v${latestRelease.version}). Displaying update alert...`);
        
        let isMandatory = false;
        let cleanReleaseNotes = latestRelease.releaseNotes || "";
        if (cleanReleaseNotes.startsWith("[MANDATORY]")) {
          isMandatory = true;
          cleanReleaseNotes = cleanReleaseNotes.substring("[MANDATORY]".length).trim();
        }

        setApkUpdateAvailable({
          ...latestRelease,
          isMandatory,
          cleanReleaseNotes
        });
        setIsApkAlertOpen(true);
      } else {
        console.log("[APK Updater] Native APK is up to date.");
        
        // 4. Handle "What's Changed" display for the updated APK
        const lastSeenApk = localStorage.getItem("hb_last_seen_apk_version");
        if (nativeApkVersion !== lastSeenApk) {
          console.log(`[APK Updater] New APK version detected (current: ${nativeApkVersion}, last seen: ${lastSeenApk}). Fetching changelog log...`);
          try {
            const logs = await updateLogsService.list(true, "app");
            const matchingLog = logs.find(
              (l) => l.version === `v${nativeApkVersion}` || l.version === nativeApkVersion
            );

            if (matchingLog) {
              setWhatsNewApkRelease(matchingLog);
              setIsWhatsNewApkOpen(true);
            }
          } catch (logErr) {
            console.warn("[APK Updater] Failed to query release notes for What's New:", logErr);
          }
        }
      }
    } catch (err) {
      console.error("[APK Updater] Failed during startup update checks:", err);
    }
  }, []);

  const applyApkUpdate = useCallback(async () => {
    setIsApkAlertOpen(false);
    const downloadUrl = `${getSiteUrl()}/#download`;
    try {
      console.log(`[APK Updater] Launching external browser for URL: ${downloadUrl}`);
      await Browser.open({ url: downloadUrl });
    } catch (err) {
      console.error("[APK Updater] Browser.open failed, falling back to window.open:", err);
      window.open(downloadUrl, "_blank");
    }
  }, [getSiteUrl]);

  const postponeApkUpdate = useCallback(() => {
    setIsApkAlertOpen(false);
  }, []);

  const dismissWhatsNewApk = useCallback(async () => {
    try {
      const { versionName } = await LiveUpdate.getVersionName();
      if (versionName) {
        localStorage.setItem("hb_last_seen_apk_version", versionName);
      }
    } catch {
      if (whatsNewApkRelease) {
        const cleanedVersion = String(whatsNewApkRelease.version || "").replace(/^v/i, "");
        localStorage.setItem("hb_last_seen_apk_version", cleanedVersion);
      }
    }
    setIsWhatsNewApkOpen(false);
  }, [whatsNewApkRelease]);

  // Check for APK updates on component mount
  useEffect(() => {
    checkForApkUpdates();
  }, [checkForApkUpdates]);

  return {
    apkUpdateAvailable,
    whatsNewApkRelease,
    isApkAlertOpen,
    isWhatsNewApkOpen,
    applyApkUpdate,
    postponeApkUpdate,
    dismissWhatsNewApk,
  };
}
