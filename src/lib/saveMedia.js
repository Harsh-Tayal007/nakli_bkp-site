import { Capacitor } from "@capacitor/core";

async function urlToBase64(url) {
  const res = await fetch(url);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result); // keep full data URI — "data:image/jpeg;base64,..."
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Get or create an album by name and return its identifier (required on Android ≥ v5).
 * On Android, albumIdentifier is a content URI like content://media/external/...
 * On iOS, identifier is a UUID string.
 */
async function getOrCreateAlbum(Media, albumName) {
  // 1. Try to find existing album
  try {
    const { albums } = await Media.getAlbums();
    const existing = (albums || []).find(a => a.name === albumName);
    if (existing?.identifier) return existing.identifier;
  } catch (e) {
    console.warn("[saveMedia] getAlbums failed:", e?.message);
  }

  // 2. Create it if not found
  try {
    await Media.createAlbum({ name: albumName });
  } catch (e) {
    // "Album already exists" can fire even when getAlbums returned empty — safe to ignore
    console.warn("[saveMedia] createAlbum:", e?.message);
  }

  // 3. Re-fetch to get the identifier (Android requires the identifier, not the name)
  try {
    const { albums } = await Media.getAlbums();
    const created = (albums || []).find(a => a.name === albumName);
    if (created?.identifier) return created.identifier;
  } catch (e) {
    console.warn("[saveMedia] getAlbums (post-create) failed:", e?.message);
  }

  return null; // will try without albumIdentifier as last resort
}

/**
 * saveImageToDevice(url, fileName?)
 *
 * Native: uses @capacitor-community/media — supports base64 data URIs, web URLs, local paths.
 *         On Android, albumIdentifier is REQUIRED (v5+) or the save silently does nothing.
 * Web:    falls back to anchor-download.
 */
export async function saveImageToDevice(url, fileName) {
  const name = fileName || `image-${Date.now()}.jpg`;
  const ALBUM_NAME = "BKP";

  if (Capacitor.isNativePlatform()) {
    try {
      const { Media } = await import("@capacitor-community/media");

      // Fetch once and convert to a full base64 data URI
      const dataUri = await urlToBase64(url);

      // Get or create the album and retrieve its identifier
      const albumIdentifier = await getOrCreateAlbum(Media, ALBUM_NAME);

      // Build options — albumIdentifier is required on Android, optional on iOS
      const saveOptions = {
        path: dataUri,
        fileName: name.replace(/\.[^/.]+$/, ""), // no extension on Android
        ...(albumIdentifier ? { albumIdentifier } : {}),
      };

      await Media.savePhoto(saveOptions);

      return { success: true, message: "Saved to gallery" };
    } catch (err) {
      console.error("[saveMedia] Native save failed:", err);

      // Last resort: open in system browser so user can long-press to save
      try {
        const { Browser } = await import("@capacitor/browser");
        await Browser.open({ url });
      } catch {
        window.open(url, "_blank");
      }
      return { success: false, message: err?.message || "Save failed" };
    }
  }

  // ── Web / browser fallback ──────────────────────────────────────
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(objectUrl);
    return { success: true, message: "Saved to gallery" };
  } catch {
    window.open(url, "_blank");
    return { success: false, message: "Opened in new tab" };
  }
}