import { databases, storage, ID } from "@/lib/appwrite";
import { Query, Permission, Role } from "appwrite";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLLECTION_ID = import.meta.env.VITE_APPWRITE_COLLECTION_OTA_RELEASES || "ota_releases";
// Use a dedicated OTA bucket if configured, otherwise fall back to shared assets bucket.
// IMPORTANT: The bucket used here MUST allow .zip / application/zip in its Appwrite Console settings.
const BUCKET_ID = import.meta.env.VITE_APPWRITE_BUCKET_OTA || import.meta.env.VITE_APPWRITE_BUCKET_APK || "hailbantai_assets";

// Fallbacks for testing before collection created in Appwrite
const MOCK_OTA_RELEASES = [];

export const otaService = {
  /**
   * Fetches all OTA releases.
   */
  async list(limit = 40, offset = 0) {
    try {
      const response = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [
        Query.orderDesc("createdAt"),
        Query.limit(limit),
        Query.offset(offset)
      ]);
      return {
        documents: response.documents,
        total: response.total
      };
    } catch (err) {
      console.warn("otaService.list: collection not created or query failed, using empty mock", err);
      return {
        documents: MOCK_OTA_RELEASES,
        total: MOCK_OTA_RELEASES.length
      };
    }
  },

  /**
   * Creates a new OTA release and uploads the ZIP archive to unified bucket.
   */
  async create({ version, title, shortMessage, changelog, file, checksum, minSupportedVersion, maxSupportedVersion, mandatory, alertUser, rolloutPercent, targetGroup, onProgress }) {
    if (!file) throw new Error("A bundle ZIP file is required for OTA release.");
    
    const extension = file.name.split(".").pop().toLowerCase();
    if (extension !== "zip") {
      throw new Error(`Invalid file type ".${extension}". Only .zip web bundle packages are allowed. Use the "Select Build Folder" mode to auto-zip your dist/ folder.`);
    }

    // 1. Upload ZIP to existing unified bucket
    let progressInterval;
    if (onProgress) {
      let progress = 0;
      progressInterval = setInterval(() => {
        if (progress < 90) progress += Math.random() * 15 + 2;
        onProgress({ progress: Math.min(Math.round(progress), 99) });
      }, 100);
    }

    let uploadedFile;
    try {
      // Force correct MIME type for ZIP download integrity
      const zipFileWithMime = new File([file], file.name, {
        type: "application/zip"
      });
      uploadedFile = await storage.createFile(BUCKET_ID, ID.unique(), zipFileWithMime, [
        Permission.read(Role.any())
      ]);
      if (progressInterval) {
        clearInterval(progressInterval);
        onProgress({ progress: 100 });
      }
    } catch (err) {
      if (progressInterval) clearInterval(progressInterval);
      throw err;
    }

    // 2. Create document in Appwrite
    const payload = {
      version,
      title,
      shortMessage,
      changelog,
      bucketId: BUCKET_ID,
      fileId: uploadedFile.$id,
      checksum: checksum || "", // SHA-256 integrity hash
      minSupportedVersion: minSupportedVersion || "1.0.0",
      maxSupportedVersion: maxSupportedVersion || "9.9.9",
      mandatory: mandatory ?? false,
      alertUser: alertUser ?? true,
      rolloutPercent: rolloutPercent ?? 100,
      status: "draft",
      targetGroup: targetGroup || "production",
      createdAt: new Date().toISOString()
    };

    try {
      return await databases.createDocument(DATABASE_ID, COLLECTION_ID, ID.unique(), payload);
    } catch (err) {
      // Cleanup uploaded storage file if database creation failed
      try {
        await storage.deleteFile(BUCKET_ID, uploadedFile.$id);
      } catch (e) {
        console.warn("Storage cleanup failed after database error:", e);
      }
      throw err;
    }
  },

  /**
   * Updates an existing OTA release.
   */
  async update(id, data) {
    return await databases.updateDocument(DATABASE_ID, COLLECTION_ID, id, data);
  },

  /**
   * Deletes an OTA release and programmatically removes the ZIP file from Appwrite Storage.
   */
  async delete(docId, fileId) {
    // 1. Delete document from database
    await databases.deleteDocument(DATABASE_ID, COLLECTION_ID, docId);

    // 2. Delete ZIP from storage to reclaim space
    if (fileId && !fileId.startsWith("mock-")) {
      try {
        await storage.deleteFile(BUCKET_ID, fileId);
      } catch (err) {
        console.warn("otaService.delete: failed to delete storage file from bucket", err);
      }
    }
  },

  /**
   * Queries the latest active OTA release that matches client constraints.
   */
  async getLatestActive(appVersion, targetGroup = "production", rolloutGroup = 100) {
    try {
      const response = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [
        Query.equal("status", "published"),
        Query.equal("targetGroup", targetGroup),
        Query.orderDesc("createdAt"),
        Query.limit(50) // Scan recent releases
      ]);

      // Filter based on client constraints client-side to handle complex semver math
      const matched = response.documents.find(release => {
        // Staged Rollout Group Check
        if (rolloutGroup > (release.rolloutPercent ?? 100)) {
          return false;
        }

        // Native App Min/Max Version Check
        const minApp = release.minSupportedVersion || "1.0.0";
        const maxApp = release.maxSupportedVersion || "9.9.9";

        const parseVer = (v) => v.replace(/^v/i, "").split(".").map(x => parseInt(x, 10) || 0);
        const compare = (a, b) => {
          const aParts = parseVer(a);
          const bParts = parseVer(b);
          for (let i = 0; i < Math.max(aParts.length, bParts.length); i++) {
            const ap = aParts[i] || 0;
            const bp = bParts[i] || 0;
            if (ap !== bp) return ap - bp;
          }
          return 0;
        };

        const current = appVersion || "1.0.0";
        const matchesMin = compare(current, minApp) >= 0;
        const matchesMax = compare(current, maxApp) <= 0;

        return matchesMin && matchesMax;
      });

      return matched || null;
    } catch (err) {
      console.warn("otaService.getLatestActive: query failed, no active OTA update available", err);
      return null;
    }
  },

  /**
   * Returns a downloadable file link for the ZIP archive.
   */
  getDownloadUrl(fileId) {
    if (!fileId) return "";
    const url = storage.getFileDownload(BUCKET_ID, fileId);
    return url ? url.toString() : "";
  }
};
