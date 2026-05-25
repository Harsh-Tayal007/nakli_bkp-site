import { databases, ID } from "@/lib/appwrite";
import { Query } from "appwrite";

const DATABASE_ID = "nakli_bkp_db";
const COLLECTION_ID = "update_logs";

export const updateLogsService = {
  /**
   * Fetches all update logs.
   * @param {boolean} onlyPublished - If true, retrieves only published updates.
   */
  async list(onlyPublished = false) {
    const queries = [
      Query.limit(100)
    ];

    if (onlyPublished) {
      queries.push(Query.equal("isPublished", true));
    }

    const response = await databases.listDocuments(
      DATABASE_ID,
      COLLECTION_ID,
      queries
    );

    return response.documents;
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
   * @param {object} data - Update log fields (title, body, version, tags, isPublished, pinned, etc.)
   */
  async create(data) {
    const defaultData = {
      title: data.title,
      body: data.body,
      version: data.version || "",
      tags: data.tags || [],
      isPublished: data.isPublished ?? false,
      pinned: data.pinned ?? false,
      created_at: new Date().toISOString(),
      publishedAt: data.isPublished ? new Date().toISOString() : null,
    };

    return await databases.createDocument(
      DATABASE_ID,
      COLLECTION_ID,
      ID.unique(),
      defaultData
    );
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

    return await databases.updateDocument(
      DATABASE_ID,
      COLLECTION_ID,
      id,
      updatedData
    );
  },

  /**
   * Deletes an update log by ID.
   * @param {string} id - Appwrite document ID.
   */
  async delete(id) {
    return await databases.deleteDocument(DATABASE_ID, COLLECTION_ID, id);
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


