import { databases, storage, ID } from "@/lib/appwrite";
import { Permission, Role } from "appwrite";

const DATABASE_ID = "nakli_bkp_db";
const COLLECTION_ID = import.meta.env.VITE_APPWRITE_COLLECTION_MOCKUP_CONFIG || "mockup_config";
const BUCKET_ID = import.meta.env.VITE_APPWRITE_BUCKET_MOCKUP_ASSETS || "hailbantai_assets";
const DOC_ID = "landing_mockup";

const DEFAULT_CONFIG = {
  slides: [],
  autoplayInterval: 4000,
  activeSlideIndex: 0,
  overlayEnabled: true,
  updatedAt: new Date().toISOString()
};

export const mockupService = {
  /* Fetch landing_mockup settings, falls back to fallback mock if 404/error */
  getConfig: async () => {
    try {
      const doc = await databases.getDocument(DATABASE_ID, COLLECTION_ID, DOC_ID);
      
      // Parse serialized slide strings back to JSON objects
      let slides = [];
      if (doc?.slides) {
        slides = doc.slides.map(slideStr => {
          try {
            return JSON.parse(slideStr);
          } catch {
            return null;
          }
        }).filter(Boolean);
      }

      return {
        $id: doc.$id,
        slides,
        autoplayInterval: doc.autoplayInterval ?? 4000,
        activeSlideIndex: doc.activeSlideIndex ?? 0,
        overlayEnabled: doc.overlayEnabled ?? true,
        updatedAt: doc.updatedAt ?? doc.$createdAt
      };
    } catch (err) {
      if (err.code === 404) {
        console.log("mockupService.getConfig: Settings document 'landing_mockup' not found. Provisioning default configuration document...");
        try {
          const payload = {
            slides: [],
            autoplayInterval: 4000,
            activeSlideIndex: 0,
            overlayEnabled: true,
            updatedAt: new Date().toISOString()
          };
          const createdDoc = await databases.createDocument(DATABASE_ID, COLLECTION_ID, DOC_ID, payload);
          return {
            $id: createdDoc.$id,
            slides: [],
            autoplayInterval: 4000,
            activeSlideIndex: 0,
            overlayEnabled: true,
            updatedAt: createdDoc.updatedAt
          };
        } catch (createErr) {
          console.warn("Failed to automatically provision landing_mockup document:", createErr);
        }
      } else {
        console.warn("mockupService.getConfig: failed, using default (HTML JSX mock fallback).", err);
      }
      
      // Attempt to load from localStorage cache if present
      try {
        const local = localStorage.getItem("hb_mockup_config");
        if (local) return JSON.parse(local);
      } catch {}

      return DEFAULT_CONFIG;
    }
  },

  /* Validates image file constraints and uploads to mockup_assets storage bucket */
  uploadSlide: async (file, onProgress) => {
    // 1. Extension check
    const extension = file.name.split(".").pop().toLowerCase();
    const validExtensions = ["png", "jpeg", "jpg", "webp"];
    if (!validExtensions.includes(extension)) {
      throw new Error("Invalid image format. Allowed formats: PNG, JPEG, WEBP.");
    }

    // 2. MIME type check
    const validMimes = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
    if (file.type && !validMimes.includes(file.type)) {
      throw new Error("Invalid image type. Allowed types: PNG, JPEG, WEBP.");
    }

    // 3. GIF rejection
    if (file.type === "image/gif" || extension === "gif") {
      throw new Error("GIFs are not allowed in mockup frames for professional style consistency.");
    }

    // 4. File size check (5MB limit)
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      throw new Error("Screenshot exceeds 5MB size limit.");
    }

    // 5. Upload File (simulated progress tracking to prevent permissions array issues)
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
        file,
        [Permission.read(Role.any())]
      );
      if (progressTracker) progressTracker.stop();
    } catch (err) {
      if (progressTracker) clearInterval(progressTracker.stop);
      throw err;
    }

    return uploadedFile.$id;
  },

  /* Saves / Upserts mockup config with self-healing bounds checks */
  saveConfig: async (configObj) => {
    // Self-healing bounds-check for slide indices
    let activeIdx = Number(configObj.activeSlideIndex) || 0;
    if (activeIdx < 0 || activeIdx >= configObj.slides.length) {
      activeIdx = 0;
    }

    // Serialize each slide object into a JSON string to fit in Appwrite String List
    const serializedSlides = configObj.slides.map(s => {
      if (typeof s === "string") return s;
      return JSON.stringify({
        fileId: s.fileId,
        label: s.label || "",
        fitMode: s.fitMode || "cover",
        offsetX: Number(s.offsetX) || 0,
        offsetY: Number(s.offsetY) || 0,
        scale: Number(s.scale) || 1.0
      });
    });

    const payload = {
      slides: serializedSlides,
      autoplayInterval: Number(configObj.autoplayInterval) || 0,
      activeSlideIndex: activeIdx,
      overlayEnabled: Boolean(configObj.overlayEnabled),
      updatedAt: new Date().toISOString()
    };

    let doc;
    try {
      // Try updating
      doc = await databases.updateDocument(DATABASE_ID, COLLECTION_ID, DOC_ID, payload);
    } catch (err) {
      if (err.code === 404) {
        // Document not found, let's create it
        doc = await databases.createDocument(DATABASE_ID, COLLECTION_ID, DOC_ID, payload);
      } else {
        throw err;
      }
    }

    // Cache updated config locally
    const cachedConfig = {
      ...payload,
      slides: configObj.slides, // cache as un-serialized JSON array
      $id: DOC_ID
    };
    localStorage.setItem("hb_mockup_config", JSON.stringify(cachedConfig));
    window.dispatchEvent(new Event("storage"));

    return cachedConfig;
  },

  /* Deletes image slide from storage bucket */
  deleteSlide: async (fileId) => {
    if (!fileId || fileId.startsWith("mock-")) return;
    try {
      await storage.deleteFile(BUCKET_ID, fileId);
    } catch (e) {
      console.warn(`mockupService.deleteSlide: binary ${fileId} deletion failed or did not exist.`, e);
    }
  },

  /* Returns image preview URL - falls back to getFileView to bypass Appwrite Cloud Free Plan image transformation restrictions */
  getImageUrl: (fileId) => {
    if (!fileId) return "";
    if (fileId.startsWith("mock-")) {
      return "#mock-slide-preview";
    }
    try {
      const urlObj = storage.getFileView(
        BUCKET_ID,
        fileId
      );
      return urlObj ? urlObj.toString() : "";
    } catch (e) {
      console.warn("Failed to get view URL from Appwrite Storage", e);
      return "";
    }
  }
};
