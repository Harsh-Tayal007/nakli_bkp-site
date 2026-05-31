import { useState, useEffect, useCallback } from "react";
import { Capacitor } from "@capacitor/core";
import { LiveUpdate } from "@capawesome/capacitor-live-update";
import { otaService } from "@/services/updates/otaService";

export function useOtaUpdater() {
  const [updateAvailable, setUpdateAvailable] = useState(null); // holds release doc if update available
  const [whatsNewRelease, setWhatsNewRelease] = useState(null); // holds release doc to show in What's New
  const [isAlertOpen, setIsAlertOpen] = useState(false);
  const [isWhatsNewOpen, setIsWhatsNewOpen] = useState(false);

  // Initialize rollout group
  const getRolloutGroup = useCallback(() => {
    let group = localStorage.getItem("hb_rollout_group");
    if (!group) {
      // Random group between 1 and 100
      const randomGroup = Math.floor(Math.random() * 100) + 1;
      localStorage.setItem("hb_rollout_group", String(randomGroup));
      return randomGroup;
    }
    return parseInt(group, 10) || 100;
  }, []);

  const checkForUpdates = useCallback(async () => {
    if (!Capacitor.isNativePlatform()) return;

    try {
      // 1. Notify Capacitor Live Update plugin that app has loaded successfully.
      // This is crucial to prevent the native layer from performing an automatic rollback.
      let readyResult;
      try {
        readyResult = await LiveUpdate.ready();
        console.log("[OTA] LiveUpdate.ready resolved:", readyResult);
      } catch (err) {
        console.warn("[OTA] LiveUpdate.ready failed or unsupported:", err);
        readyResult = { currentBundleId: null, rollback: false };
      }

      const { currentBundleId } = readyResult;

      // 2. Fetch Native APK Version Name
      let nativeApkVersion = "1.0.0";
      try {
        const { versionName } = await LiveUpdate.getVersionName();
        nativeApkVersion = versionName || "1.0.0";
      } catch (err) {
        console.warn("[OTA] Failed to get native app version name:", err);
      }

      const runningVersion = currentBundleId || nativeApkVersion;
      console.log(`[OTA] Currently running bundle/APK version: ${runningVersion}`);

      // 3. Handle "What's New" display
      const lastSeenVersion = localStorage.getItem("hb_last_seen_ota_version");
      if (currentBundleId && currentBundleId !== lastSeenVersion) {
        console.log(`[OTA] New bundle detected (current: ${currentBundleId}, last seen: ${lastSeenVersion}). Querying release notes...`);
        // Query release notes for the current active bundle
        try {
          const releases = await otaService.list(50, 0);
          const currentRelease = releases.documents.find(
            (r) => r.version === currentBundleId
          );
          if (currentRelease) {
            setWhatsNewRelease(currentRelease);
            setIsWhatsNewOpen(true);
          } else {
            // Fallback if not found in db
            setWhatsNewRelease({
              version: currentBundleId,
              title: "Update Completed Successfully",
              changelog: "<p>The app was updated to the latest version.</p>",
            });
            setIsWhatsNewOpen(true);
          }
        } catch (err) {
          console.warn("[OTA] Failed to fetch release details for What's New modal:", err);
        }
      }

      // 4. Query DB for newer active release matching rollout and version rules
      const rolloutGroup = getRolloutGroup();
      const targetGroup = "production"; // Default production channel

      const latestRelease = await otaService.getLatestActive(
        nativeApkVersion,
        targetGroup,
        rolloutGroup
      );

      if (!latestRelease) {
        console.log("[OTA] No active updates found matching constraints.");
        return;
      }

      console.log(`[OTA] Latest active update in DB: ${latestRelease.version}`);

      // If database version is different from the currently running version, trigger update
      if (latestRelease.version !== runningVersion) {
        console.log(`[OTA] Update available! DB version ${latestRelease.version} is different from running version ${runningVersion}.`);

        // Check if bundle is already downloaded
        let isDownloaded = false;
        try {
          const { bundleIds } = await LiveUpdate.getDownloadedBundles();
          isDownloaded = bundleIds.includes(latestRelease.version);
        } catch (err) {
          console.warn("[OTA] Failed to get downloaded bundles:", err);
        }

        if (!isDownloaded) {
          console.log(`[OTA] Downloading bundle: ${latestRelease.version}...`);
          const downloadUrl = otaService.getDownloadUrl(latestRelease.fileId);
          if (!downloadUrl) {
            console.warn("[OTA] Could not get download URL for release file.");
            return;
          }

          // Download the bundle
          await LiveUpdate.downloadBundle({
            bundleId: latestRelease.version,
            url: downloadUrl,
            checksum: latestRelease.checksum || undefined,
          });
          console.log("[OTA] Download completed and verified successfully.");
        } else {
          console.log("[OTA] Bundle already downloaded previously.");
        }

        // Show alert modal
        setUpdateAvailable(latestRelease);
        setIsAlertOpen(true);
      }
    } catch (err) {
      // Silent recovery pathway: catch errors so app never crashes/bricks
      console.error("[OTA] Background updater caught an error during check/download:", err);
    }
  }, [getRolloutGroup]);

  // Execute update
  const applyUpdate = useCallback(async () => {
    if (!updateAvailable) return;
    try {
      console.log(`[OTA] Setting next bundle: ${updateAvailable.version}`);
      await LiveUpdate.setNextBundle({ bundleId: updateAvailable.version });
      
      console.log("[OTA] Reloading webview...");
      await LiveUpdate.reload();
    } catch (err) {
      console.error("[OTA] Failed to apply update and reload:", err);
      throw err;
    }
  }, [updateAvailable]);

  // Decline update (postpone reload, but queue it for next boot)
  const postponeUpdate = useCallback(async () => {
    if (!updateAvailable) return;
    try {
      console.log(`[OTA] Postponing update. Queuing bundle ${updateAvailable.version} for next restart.`);
      await LiveUpdate.setNextBundle({ bundleId: updateAvailable.version });
      setIsAlertOpen(false);
    } catch (err) {
      console.error("[OTA] Failed to postpone/queue next bundle:", err);
    }
  }, [updateAvailable]);

  // Dismiss What's New modal
  const dismissWhatsNew = useCallback(() => {
    if (whatsNewRelease) {
      localStorage.setItem("hb_last_seen_ota_version", whatsNewRelease.version);
    }
    setIsWhatsNewOpen(false);
  }, [whatsNewRelease]);

  // Run update check on mount
  useEffect(() => {
    checkForUpdates();
  }, [checkForUpdates]);

  return {
    updateAvailable,
    whatsNewRelease,
    isAlertOpen,
    isWhatsNewOpen,
    applyUpdate,
    postponeUpdate,
    dismissWhatsNew,
  };
}
