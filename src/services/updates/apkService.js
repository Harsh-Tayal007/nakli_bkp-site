import { databases, storage, ID } from "@/lib/appwrite";
import { Query, Permission, Role } from "appwrite";

const DATABASE_ID = "nakli_bkp_db";
const COLLECTION_ID = import.meta.env.VITE_APPWRITE_COLLECTION_APK_RELEASES || "apk_releases";
const CONFIG_COLLECTION_ID = import.meta.env.VITE_APPWRITE_COLLECTION_HOMEPAGE_CONFIG || "homepage_config";
const BUCKET_ID = import.meta.env.VITE_APPWRITE_BUCKET_APK || "hailbantai_assets";

/* ─── Mock Fallbacks ─── */
const MOCK_RELEASES = [
  {
    $id: "mock-1",
    $createdAt: new Date("2026-06-10T13:00:00.000Z").toISOString(),
    name: "HailBantai Android App",
    version: "1.6.0",
    fileId: "mock-file-1",
    releaseNotes: "• Save images from live chat, user profiles, and art gallery to device gallery\n• Notification suppression fixed — no alerts when you're actively in chat\n• Artist Hub redesigned with full-bleed banner, stats strip, and share button\n• ArtistHub editor: upload/edit hero banner and stats strip\n• Notification bell now shows max 5 previews\n• Updates page UI overhauled with spacious timeline layout\n• Message overlap issue fixed in chatroom\n• Draft message improvements\n• Push Service Worker chatroom gate improved",
    fileSize: "8.7 MB",
    uploadedAt: new Date("2026-06-10T13:00:00.000Z").toISOString()
  },
  {
    $id: "mock-2",
    $createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
    name: "HailBantai Android App",
    version: "1.1.0",
    fileId: "mock-file-2",
    releaseNotes: "Initial beta release of the HailBantai mobile command center, complete with verified proofs collection and leaderboard climbing.",
    fileSize: "13.8 MB",
    uploadedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString()
  }
];

/* ─── Helper to update active release reference in homepage config ─── */
async function updateActiveReleaseInConfig(releaseId) {
  try {
    const doc = await databases.getDocument(DATABASE_ID, CONFIG_COLLECTION_ID, "settings");
    let parsed = {};
    if (doc?.config) {
      parsed = JSON.parse(doc.config);
    }
    parsed.activeReleaseId = releaseId;
    await databases.updateDocument(DATABASE_ID, CONFIG_COLLECTION_ID, "settings", {
      config: JSON.stringify(parsed)
    });
    localStorage.setItem("hb_homepage_config", JSON.stringify(parsed));
    window.dispatchEvent(new Event("storage"));
  } catch (err) {
    console.error("Failed to update activeReleaseId in homepage_config settings document:", err);
    if (err.code === 404) {
      try {
        const initialConfig = { activeReleaseId: releaseId };
        await databases.createDocument(DATABASE_ID, CONFIG_COLLECTION_ID, "settings", {
          config: JSON.stringify(initialConfig)
        });
        localStorage.setItem("hb_homepage_config", JSON.stringify(initialConfig));
        window.dispatchEvent(new Event("storage"));
      } catch (e) {
        console.error("Failed to create settings document for activeReleaseId:", e);
      }
    }
  }
}

export const apkService = {
  /* List all releases with pagination */
  list: async (limit = 20, offset = 0) => {
    try {
      const res = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [
        Query.orderDesc("uploadedAt"),
        Query.limit(limit),
        Query.offset(offset)
      ]);
      return {
        documents: res.documents,
        total: res.total
      };
    } catch (err) {
      console.warn("apkService.list: failed, falling back to mock releases.", err);
      return {
        documents: MOCK_RELEASES.slice(offset, offset + limit),
        total: MOCK_RELEASES.length
      };
    }
  },

  /* Get the latest active release.
   * @param {string|null} [knownActiveReleaseId] - Pass activeReleaseId from an already-fetched
   *   homepage config to skip the redundant settings document read.
   */
  getLatest: async (knownActiveReleaseId) => {
    try {
      // 1. Use the provided activeReleaseId or fetch it from homepage config
      let activeReleaseId = knownActiveReleaseId ?? null;
      if (!activeReleaseId) {
        try {
          const configDoc = await databases.getDocument(DATABASE_ID, CONFIG_COLLECTION_ID, "settings");
          if (configDoc?.config) {
            const parsed = JSON.parse(configDoc.config);
            activeReleaseId = parsed.activeReleaseId;
          }
        } catch (e) {
          console.warn("Failed to fetch activeReleaseId from homepage config", e);
        }
      }

      if (!activeReleaseId) {
        // Fallback: search for latest uploaded
        const listRes = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [
          Query.orderDesc("uploadedAt"),
          Query.limit(1)
        ]);
        return listRes.documents[0] || null;
      }

      // 2. Fetch the document matching activeReleaseId
      return await databases.getDocument(DATABASE_ID, COLLECTION_ID, activeReleaseId);
    } catch (err) {
      console.warn("apkService.getLatest: failed, falling back to top mock release.", err);
      // Derive activeReleaseId if present in localStorage config
      try {
        const local = localStorage.getItem("hb_homepage_config");
        if (local) {
          const parsed = JSON.parse(local);
          const found = MOCK_RELEASES.find(r => r.$id === parsed.activeReleaseId);
          if (found) return found;
        }
      } catch { }
      return MOCK_RELEASES[0] || null;
    }
  },

  /* Create/upload a new release */
  create: async ({ name, version, file, releaseNotes = "", isActive = false, onProgress }) => {
    // 1. Client-side Validation
    const extension = file.name.split(".").pop().toLowerCase();
    const isValidExtension = extension === "apk";
    const isValidMime = file.type === "application/vnd.android.package-archive" || file.type === ""; // Android package types are sometimes empty on desktop browsers

    if (!isValidExtension) {
      throw new Error("Invalid file type. Only .apk files are allowed.");
    }

    // 2. Upload APK to Storage (simulated progress tracking to prevent permissions array issues)
    // Force the correct Android package mime type. Desktop browsers often recognize APKs as ZIP files,
    // or leave their type empty, causing Appwrite to serve them with a MIME type like application/zip or application/octet-stream.
    // When mobile browsers download such files, they see the ZIP header, notice the mismatch, and auto-convert/rename the file to .zip.
    const apkFileWithCorrectMime = new File([file], file.name, {
      type: "application/vnd.android.package-archive"
    });

    let progressTracker = null;
    if (onProgress) {
      let currentProgress = 0;
      const interval = setInterval(() => {
        if (currentProgress < 85) {
          currentProgress += Math.random() * 12 + 5;
        } else if (currentProgress < 98) {
          currentProgress += Math.random() * 1.5 + 0.2;
        }
        onProgress({ progress: Math.min(Math.round(currentProgress), 99) });
      }, 100);
      progressTracker = {
        stop: () => {
          clearInterval(interval);
          onProgress({ progress: 100 });
        }
      };
    }

    let uploadedFile;
    try {
      uploadedFile = await storage.createFile(
        BUCKET_ID,
        ID.unique(),
        apkFileWithCorrectMime,
        [Permission.read(Role.any())]
      );
      if (progressTracker) progressTracker.stop();
    } catch (err) {
      if (progressTracker) clearInterval(progressTracker.stop);
      throw err;
    }

    // 3. Compute readable size (MB)
    const sizeInMB = (file.size / (1024 * 1024)).toFixed(1) + " MB";

    // 4. Create Document in database
    const payload = {
      name,
      version,
      fileId: uploadedFile.$id,
      releaseNotes,
      fileSize: sizeInMB,
      uploadedAt: new Date().toISOString()
    };

    const doc = await databases.createDocument(
      DATABASE_ID,
      COLLECTION_ID,
      ID.unique(),
      payload
    );

    // 5. If isActive is true, sync activeReleaseId in homepage_config settings document
    if (isActive) {
      await updateActiveReleaseInConfig(doc.$id);
    }

    return doc;
  },

  /* Update package metadata and active toggles */
  update: async (docId, patch, isActive) => {
    let doc = null;
    if (patch && Object.keys(patch).length > 0) {
      doc = await databases.updateDocument(
        DATABASE_ID,
        COLLECTION_ID,
        docId,
        patch
      );
    } else {
      // If patch is empty, just fetch the existing document or fallback to mocks
      try {
        if (docId.startsWith("mock-")) {
          doc = MOCK_RELEASES.find(r => r.$id === docId);
        } else {
          doc = await databases.getDocument(DATABASE_ID, COLLECTION_ID, docId);
        }
      } catch (err) {
        console.warn("apkService.update: could not fetch document, using mock fallback.", err);
        doc = MOCK_RELEASES.find(r => r.$id === docId) || { $id: docId };
      }
    }

    if (isActive) {
      await updateActiveReleaseInConfig(docId);
    } else {
      // If we explicitly set this to false, let's see if it's the current active release and remove it
      try {
        const configDoc = await databases.getDocument(DATABASE_ID, CONFIG_COLLECTION_ID, "settings");
        if (configDoc?.config) {
          const parsed = JSON.parse(configDoc.config);
          if (parsed.activeReleaseId === docId) {
            parsed.activeReleaseId = null;
            await databases.updateDocument(DATABASE_ID, CONFIG_COLLECTION_ID, "settings", {
              config: JSON.stringify(parsed)
            });
            localStorage.setItem("hb_homepage_config", JSON.stringify(parsed));
            window.dispatchEvent(new Event("storage"));
          }
        }
      } catch (e) {
        console.error("Failed to unset active release ID in settings", e);
      }
    }

    return doc;
  },

  /* Delete a release and its storage binary */
  delete: async (docId, fileId) => {
    // 1. Delete document from database
    await databases.deleteDocument(DATABASE_ID, COLLECTION_ID, docId);

    // 2. Delete binary from storage bucket
    if (fileId && !fileId.startsWith("mock-")) {
      try {
        await storage.deleteFile(BUCKET_ID, fileId);
      } catch (e) {
        console.warn("Storage binary could not be deleted or did not exist", e);
      }
    }

    // 3. Remove activeReleaseId from config if this was the active release
    try {
      const configDoc = await databases.getDocument(DATABASE_ID, CONFIG_COLLECTION_ID, "settings");
      if (configDoc?.config) {
        const parsed = JSON.parse(configDoc.config);
        if (parsed.activeReleaseId === docId) {
          parsed.activeReleaseId = null;
          await databases.updateDocument(DATABASE_ID, CONFIG_COLLECTION_ID, "settings", {
            config: JSON.stringify(parsed)
          });
          localStorage.setItem("hb_homepage_config", JSON.stringify(parsed));
          window.dispatchEvent(new Event("storage"));
        }
      }
    } catch (e) {
      console.warn("Failed to check or remove activeReleaseId reference after deletion", e);
    }
  },

  /* Returns a downloadable file link */
  getDownloadUrl: (fileId) => {
    if (!fileId) return "";
    if (fileId.startsWith("mock-")) {
      // Mock release fallback link (a safe mock download url)
      return "#mock-download-apk";
    }
    const url = storage.getFileDownload(BUCKET_ID, fileId);
    return url ? url.toString() : "";
  }
};
