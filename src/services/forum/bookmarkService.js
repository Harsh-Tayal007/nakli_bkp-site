import { databases, ID } from "@/lib/appwrite";
import { Query, Permission, Role } from "appwrite";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const BOOKMARKS_COL = import.meta.env.VITE_APPWRITE_COLLECTION_FORUM_BOOKMARKS || "forum_bookmarks";
const THREADS_COL = import.meta.env.VITE_APPWRITE_COLLECTION_FORUM_THREADS || "forum_threads";

/**
 * Fetch all bookmarked thread documents for a user
 * Performs a fast relational lookup to resolve the actual thread objects
 * @param {string} userId
 * @returns {Promise<Array>}
 */
export async function fetchBookmarks(userId) {
  if (!userId) return [];
  
  // 1. Get bookmark entries sorted by created date descending
  const res = await databases.listDocuments(DATABASE_ID, BOOKMARKS_COL, [
    Query.equal("userId", userId),
    Query.orderDesc("$createdAt"),
    Query.limit(100),
  ]);
  
  if (res.documents.length === 0) return [];
  
  const threadIds = res.documents.map(doc => doc.threadId);
  
  // 2. Fetch the corresponding thread documents in a single batched query
  // Chunking in batches of 100 to avoid query parameter cap (in case limits are reached)
  const chunk = (arr, size) => Array.from({ length: Math.ceil(arr.length / size) }, (_, i) => arr.slice(i * size, i * size + size));
  const chunks = chunk(threadIds, 100);
  
  const threadResponses = await Promise.all(
    chunks.map(ids => 
      databases.listDocuments(DATABASE_ID, THREADS_COL, [
        Query.equal("$id", ids),
        Query.equal("deleted", false), // only return non-deleted active threads
      ])
    )
  );
  
  // Map back sorted by bookmark order
  const threadsMap = {};
  threadResponses.flatMap(r => r.documents).forEach(t => {
    threadsMap[t.$id] = t;
  });
  
  return threadIds.map(id => threadsMap[id]).filter(Boolean);
}

/**
 * Check if a thread is bookmarked by a user
 * @param {string} userId
 * @param {string} threadId
 * @returns {Promise<boolean>}
 */
export async function isThreadBookmarked(userId, threadId) {
  if (!userId || !threadId) return false;
  const res = await databases.listDocuments(DATABASE_ID, BOOKMARKS_COL, [
    Query.equal("userId", userId),
    Query.equal("threadId", threadId),
    Query.limit(1),
  ]);
  return res.documents.length > 0;
}

/**
 * Toggle the bookmark/save state of a thread for a user
 * @param {string} userId
 * @param {string} threadId
 * @returns {Promise<boolean>} - Returns true if bookmarked, false if unbookmarked
 */
export async function toggleBookmark(userId, threadId) {
  if (!userId || !threadId) throw new Error("User ID and Thread ID are required.");
  
  // Query to check if bookmark already exists
  const existing = await databases.listDocuments(DATABASE_ID, BOOKMARKS_COL, [
    Query.equal("userId", userId),
    Query.equal("threadId", threadId),
    Query.limit(1),
  ]);
  
  if (existing.documents.length > 0) {
    // Already bookmarked -> remove bookmark
    await databases.deleteDocument(DATABASE_ID, BOOKMARKS_COL, existing.documents[0].$id);
    return false;
  } else {
    // Not bookmarked -> add bookmark
    await databases.createDocument(
      DATABASE_ID,
      BOOKMARKS_COL,
      ID.unique(),
      {
        userId,
        threadId,
      },
      [
        Permission.read(Role.user(userId)),
        Permission.update(Role.user(userId)),
        Permission.delete(Role.user(userId)),
      ]
    );
    return true;
  }
}
