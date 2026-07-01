import { databases, ID } from "@/lib/appwrite";
import { Query } from "appwrite";
import { clearCache } from "@/lib/queryCache";

const DATABASE_ID = "nakli_bkp_db";
const COLLECTION_ID = "update_logs";

export const updateLogsService = {
  /**
   * Fetches all update logs.
   * @param {boolean} onlyPublished - If true, retrieves only published updates.
   * @param {string} type - 'site' or 'app' to filter logs.
   */
  async list(onlyPublished = false, type = null) {
    const queries = [
      Query.limit(100)
    ];

    if (onlyPublished) {
      queries.push(Query.equal("isPublished", true));
    }

    try {
      const typeQueries = [...queries];
      if (type) {
        typeQueries.push(Query.equal("type", type));
      }
      const response = await databases.listDocuments(
        DATABASE_ID,
        COLLECTION_ID,
        typeQueries
      );
      return response.documents;
    } catch (err) {
      console.warn("updateLogsService.list: failed database type query, falling back to client-side filtering", err);
      // Fallback: fetch all and filter manually
      const response = await databases.listDocuments(
        DATABASE_ID,
        COLLECTION_ID,
        queries
      );
      if (type) {
        return response.documents.filter(doc => doc.type === type || (!doc.type && type === "site"));
      }
      return response.documents;
    }
  },

  /**
   * Fetches a single update log by ID.
   * @param {string} id - Appwrite document ID.
   */
  async get(id) {
    return await databases.getDocument(DATABASE_ID, COLLECTION_ID, id);
  },

  /**
   * Creates a new update log.
   * @param {object} data - Update log fields (title, body, version, tags, isPublished, pinned, type, etc.)
   */
  async create(data) {
    const defaultData = {
      title: data.title,
      body: data.body,
      version: data.version || "",
      tags: data.tags || [],
      isPublished: data.isPublished ?? false,
      pinned: data.pinned ?? false,
      type: data.type || "site",
      shortSummary: data.shortSummary || "",
      created_at: new Date().toISOString(),
      publishedAt: data.isPublished ? new Date().toISOString() : null,
    };

    try {
      const doc = await databases.createDocument(
        DATABASE_ID,
        COLLECTION_ID,
        ID.unique(),
        defaultData
      );
      clearCache("updates");
      return doc;
    } catch (err) {
      if (err.message?.includes("Unknown attribute") || err.message?.includes("structure")) {
        console.warn("updateLogsService.create: type or shortSummary not found, falling back to legacy schema creation", err);
        const legacyData = { ...defaultData };
        delete legacyData.type;
        delete legacyData.shortSummary;
        const doc = await databases.createDocument(
          DATABASE_ID,
          COLLECTION_ID,
          ID.unique(),
          legacyData
        );
        clearCache("updates");
        return doc;
      }
      throw err;
    }
  },

  /**
   * Updates an existing update log.
   * @param {string} id - Appwrite document ID.
   * @param {object} data - Fields to update.
   */
  async update(id, data) {
    const updatedData = { ...data };
    
    // Automatically set publishedAt timestamp if isPublished transitions to true
    if (data.isPublished && !data.publishedAt) {
      updatedData.publishedAt = new Date().toISOString();
    } else if (data.isPublished === false) {
      updatedData.publishedAt = null;
    }

    try {
      const doc = await databases.updateDocument(
        DATABASE_ID,
        COLLECTION_ID,
        id,
        updatedData
      );
      clearCache("updates");
      return doc;
    } catch (err) {
      if (err.message?.includes("Unknown attribute") || err.message?.includes("structure")) {
        console.warn("updateLogsService.update: type or shortSummary not found, falling back to legacy schema update", err);
        const legacyData = { ...updatedData };
        delete legacyData.type;
        delete legacyData.shortSummary;
        const doc = await databases.updateDocument(
          DATABASE_ID,
          COLLECTION_ID,
          id,
          legacyData
        );
        clearCache("updates");
        return doc;
      }
      throw err;
    }
  },

  /**
   * Deletes an update log by ID.
   * @param {string} id - Appwrite document ID.
   */
  async delete(id) {
    const result = await databases.deleteDocument(DATABASE_ID, COLLECTION_ID, id);
    clearCache("updates");
    return result;
  }
};

/**
 * Sorts update logs:
 * 1. Pinned items at the top
 * 2. Semantic version descending (higher version first)
 * 3. Fallback: Newest first (by publishedAt, created_at, or $createdAt)
 * @param {Array} logs - Array of update log documents
 */
export function sortUpdateLogs(logs) {
  if (!logs) return [];
  return [...logs].sort((a, b) => {
    // 1. Sort by pinned (pinned items first)
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;

    // 2. Sort by version descending semantically
    const versionA = (a.version || "").replace(/^v/i, "").trim();
    const versionB = (b.version || "").replace(/^v/i, "").trim();

    if (versionA || versionB) {
      if (!versionA) return 1;  // empty version goes last
      if (!versionB) return -1;

      const aParts = versionA.split(".").map(x => parseInt(x, 10) || 0);
      const bParts = versionB.split(".").map(x => parseInt(x, 10) || 0);

      for (let i = 0; i < Math.max(aParts.length, bParts.length); i++) {
        const aPart = aParts[i] || 0;
        const bPart = bParts[i] || 0;
        if (aPart !== bPart) {
          return bPart - aPart; // Descending (higher version first)
        }
      }
    }

    // 3. Fallback: Sort by date descending
    const dateA = new Date(a.publishedAt || a.created_at || a.$createdAt || 0);
    const dateB = new Date(b.publishedAt || b.created_at || b.$createdAt || 0);
    return dateB.getTime() - dateA.getTime();
  });
}


