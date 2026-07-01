import { databases, ID } from "@/lib/appwrite";
import { Query, Permission, Role } from "appwrite";
import { getOrFetch, setCache, clearCache, cacheKey } from "@/lib/queryCache";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const THREADS_COL = import.meta.env.VITE_APPWRITE_COLLECTION_FORUM_THREADS || "forum_threads";
const VIEWS_COL = "forum_thread_views"; // Collection for unique view tracking

/**
 * Create a new forum thread
 * @param {object} param0
 * @param {string} param0.title
 * @param {string} param0.content
 * @param {string} param0.flairId
 * @param {string} param0.authorId
 * @returns {Promise<object>}
 */
export async function createThread({ title, content = "", flairId = null, authorId }) {
  if (!authorId) throw new Error("Authentication required.");
  if (!title?.trim()) throw new Error("Thread title is required.");
  if (title.trim().length > 200) throw new Error("Title exceeds 200 characters limit.");
  if (content && content.length > 10000) throw new Error("Content exceeds 10,000 characters limit.");

  const threadId = ID.unique();
  const now = new Date().toISOString();

  const threadDoc = await databases.createDocument(
    DATABASE_ID,
    THREADS_COL,
    threadId,
    {
      title: title.trim(),
      content: content ? content.trim() : null,
      authorId,
      flairId: flairId || null,
      repliesCount: 0,
      isPinned: false,
      isLocked: false,
      deleted: false,
      upvotes: 1,
      viewCount: 0,
      lastActivityAt: now,
    },
    [
      Permission.read(Role.any()),
      Permission.update(Role.any()),
      Permission.delete(Role.user(authorId)),
    ]
  );

  try {
    const THREAD_VOTES_COL = "forum_thread_votes";
    await databases.createDocument(
      DATABASE_ID,
      THREAD_VOTES_COL,
      ID.unique(),
      { userId: authorId, threadId, vote: "up" },
      [
        Permission.read(Role.any()),
        Permission.update(Role.user(authorId)),
        Permission.delete(Role.user(authorId)),
      ]
    );
  } catch (vErr) {
    console.warn("[ThreadService] Failed to create default author upvote doc:", vErr);
  }

  return threadDoc;
}

/**
 * Fetch threads list with infinite scroll and filters
 * @param {object} param0
 * @param {string} param0.flairId
 * @param {string} param0.search
 * @param {number} param0.limit
 * @param {number} param0.offset
 * @returns {Promise<{ documents: Array, total: number }>}
 */
export async function fetchThreadsPaginated({ flairId = null, search = "", limit = 15, offset = 0 }) {
  const queries = [
    Query.equal("deleted", false),
    Query.orderDesc("lastActivityAt"),
    Query.limit(limit),
    Query.offset(offset),
  ];

  if (flairId) {
    queries.push(Query.equal("flairId", flairId));
  }

  // Search filter if query is valid (>= 3 chars)
  if (search?.trim() && search.trim().length >= 3) {
    queries.push(Query.contains("title", search.trim()));
  }

  const response = await databases.listDocuments(DATABASE_ID, THREADS_COL, queries);
  return {
    documents: response.documents,
    total: response.total,
  };
}

/**
 * Fetch a single thread document by ID
 * @param {string} threadId
 * @returns {Promise<object>}
 */
export async function fetchThreadById(threadId) {
  if (!threadId) throw new Error("Thread ID is required.");

  return getOrFetch(
    cacheKey("forum", "thread", threadId),
    async () => {
      const thread = await databases.getDocument(DATABASE_ID, THREADS_COL, threadId);
      if (thread.deleted) throw new Error("This discussion has been deleted.");
      return thread;
    },
    60 * 1000 // 1-minute TTL — short so edits/pins show promptly
  );
}

export async function incrementViewCount(threadId, userId) {
  if (!threadId || !userId) return null;

  try {
    // 1. Try checking & logging unique views (fails for guests due to lack of VIEWS_COL write access)
    try {
      const existing = await databases.listDocuments(DATABASE_ID, VIEWS_COL, [
        Query.equal("userId", userId),
        Query.equal("threadId", threadId),
        Query.limit(1),
      ]);

      if (existing.documents.length > 0) {
        // Already viewed by this user -> skip increment
        return null;
      }

      await databases.createDocument(
        DATABASE_ID,
        VIEWS_COL,
        ID.unique(),
        {
          userId,
          threadId,
        },
        [
          Permission.read(Role.any()),
          Permission.update(Role.any()),
          Permission.delete(Role.any()),
        ]
      );
    } catch (viewErr) {
      // Gracefully handle permission errors (e.g. 403 for guest users)
      console.warn("[ThreadService] Unique view logging skipped/restricted:", viewErr.message);
    }

    // 2. Fetch latest doc, increment and update (always allowed as threads has Role.any() update perm)
    const thread = await databases.getDocument(DATABASE_ID, THREADS_COL, threadId);
    return await databases.updateDocument(DATABASE_ID, THREADS_COL, threadId, {
      viewCount: (thread.viewCount ?? 0) + 1,
    });
  } catch (err) {
    // Gracefully handle duplicate composite key error if concurrent triggers hit
    console.warn("[ThreadService] View increment failed:", err);
    return null;
  }
}

/**
 * Soft-delete a thread (setting deleted: true)
 * @param {string} threadId
 * @returns {Promise<object>}
 */
export async function deleteThread(threadId) {
  if (!threadId) throw new Error("Thread ID is required.");
  return await databases.updateDocument(DATABASE_ID, THREADS_COL, threadId, {
    deleted: true,
  });
}

/**
 * Lock/unlock a thread (Admin override or owner)
 * @param {string} threadId
 * @param {boolean} isLocked
 * @returns {Promise<object>}
 */
export async function lockThread(threadId, isLocked) {
  if (!threadId) throw new Error("Thread ID is required.");
  return await databases.updateDocument(DATABASE_ID, THREADS_COL, threadId, {
    isLocked,
  });
}

/**
 * Pin/unpin a thread (Admin override)
 * @param {string} threadId
 * @param {boolean} isPinned
 * @returns {Promise<object>}
 */
export async function pinThread(threadId, isPinned) {
  if (!threadId) throw new Error("Thread ID is required.");
  return await databases.updateDocument(DATABASE_ID, THREADS_COL, threadId, {
    isPinned,
  });
}

/**
 * Toggle/apply vote state on a thread (up, down, or clear)
 * @param {string} threadId
 * @param {string} userId
 * @param {string} voteType - "up" or "down"
 * @returns {Promise<{ voted: string|null, score: number }>}
 */
export async function toggleVoteThread(threadId, userId, voteType, currentScore = null) {
  if (!threadId || !userId) throw new Error("Authentication required.");
  if (voteType !== "up" && voteType !== "down") throw new Error("Invalid vote type.");
  
  const THREAD_VOTES_COL = "forum_thread_votes";
  
  // 1. Check if vote doc exists
  const existing = await databases.listDocuments(DATABASE_ID, THREAD_VOTES_COL, [
    Query.equal("userId", userId),
    Query.equal("threadId", threadId),
    Query.limit(1),
  ]);
  
  let newScore = 0;
  if (currentScore !== null) {
    newScore = currentScore;
  } else {
    const thread = await databases.getDocument(DATABASE_ID, THREADS_COL, threadId);
    newScore = thread.upvotes ?? 0;
  }
  
  if (existing.documents.length > 0) {
    const existingDoc = existing.documents[0];
    const prevVote = existingDoc.vote; // "up" or "down"
    
    if (prevVote === voteType) {
      // User clicked the same vote button -> Undoing/clearing the vote
      await databases.deleteDocument(DATABASE_ID, THREAD_VOTES_COL, existingDoc.$id);
      
      const delta = voteType === "up" ? -1 : 1;
      newScore = newScore + delta;
      
      await databases.updateDocument(DATABASE_ID, THREADS_COL, threadId, { upvotes: newScore });
      return { voted: null, score: newScore };
    } else {
      // User switched their vote from "up" to "down" or "down" to "up"
      await databases.updateDocument(DATABASE_ID, THREAD_VOTES_COL, existingDoc.$id, { vote: voteType });
      
      const delta = voteType === "up" ? 2 : -2;
      newScore = newScore + delta;
      
      await databases.updateDocument(DATABASE_ID, THREADS_COL, threadId, { upvotes: newScore });
      return { voted: voteType, score: newScore };
    }
  } else {
    // No previous vote -> Create a new vote
    await databases.createDocument(
      DATABASE_ID,
      THREAD_VOTES_COL,
      ID.unique(),
      { userId, threadId, vote: voteType },
      [
        Permission.read(Role.any()),
        Permission.update(Role.user(userId)),
        Permission.delete(Role.user(userId)),
      ]
    );
    
    const delta = voteType === "up" ? 1 : -1;
    newScore = newScore + delta;
    
    await databases.updateDocument(DATABASE_ID, THREADS_COL, threadId, { upvotes: newScore });
    return { voted: voteType, score: newScore };
  }
}

/**
 * Fetch threads authored by a specific user (for profile Posts tab).
 * @param {string} authorId  The Appwrite Auth $id of the author
 * @param {number} limit     Max documents to return (default 15)
 * @param {number} offset    Pagination offset (default 0)
 * @returns {Promise<{ documents: object[], total: number }>}
 */
export async function getThreadsByAuthor(authorId, limit = 15, offset = 0) {
  return databases.listDocuments(DATABASE_ID, THREADS_COL, [
    Query.equal("authorId", authorId),
    Query.equal("deleted", false),
    Query.orderDesc("$createdAt"),
    Query.limit(limit),
    Query.offset(offset),
  ]);
}


