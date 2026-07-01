import { databases, ID } from "@/lib/appwrite";
import { Query, Permission, Role } from "appwrite";
import { createNotification, getUserIdByUsername } from "@/services/notification/notificationService";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const REPLIES_COL = import.meta.env.VITE_APPWRITE_COLLECTION_FORUM_REPLIES || "forum_replies";
const THREADS_COL = import.meta.env.VITE_APPWRITE_COLLECTION_FORUM_THREADS || "forum_threads";
const VOTES_COL = import.meta.env.VITE_APPWRITE_COLLECTION_FORUM_VOTES || "forum_votes";
const USERS_COL = import.meta.env.VITE_APPWRITE_COLLECTION_USERS || "users";

/* ─── Cloudinary deletion helpers ─────────────────────────────── */
const getPublicIdFromUrl = (url) => {
  if (!url || !url.includes("cloudinary.com")) return null;
  try {
    const parts = url.split("/");
    const idx = parts.indexOf("upload");
    if (idx === -1) return null;
    return parts.slice(idx + 2).join("/").replace(/\.[^/.]+$/, "");
  } catch { return null; }
};

const deleteFromCloudinary = async (publicId) => {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
  const apiKey = import.meta.env.VITE_CLOUDINARY_API_KEY;
  const apiSecret = import.meta.env.VITE_CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return;
  const timestamp = Math.round(Date.now() / 1000);
  try {
    const msgBuffer = new TextEncoder().encode(`public_id=${publicId}&timestamp=${timestamp}${apiSecret}`);
    const hashBuffer = await window.crypto.subtle.digest("SHA-1", msgBuffer);
    const signature = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, "0")).join("");
    const fd = new FormData();
    fd.append("public_id", publicId); fd.append("api_key", apiKey);
    fd.append("timestamp", String(timestamp)); fd.append("signature", signature);
    await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, { method: "POST", body: fd });
  } catch (err) {
    console.error("[Cloudinary delete failed]", err);
  }
};

/**
 * Fetch all replies for a thread
 * Relational username/avatar join + current user votes are dynamically batch-queried
 * @param {string} threadId
 * @param {string} [currentUserId]
 * @returns {Promise<{ documents: Array, profilesMap: object, votesMap: object }>}
 */
export async function fetchRepliesByThread(threadId, currentUserId = null) {
  if (!threadId) throw new Error("Thread ID is required.");
  
  // 1. Fetch flat replies
  const repliesRes = await databases.listDocuments(DATABASE_ID, REPLIES_COL, [
    Query.equal("threadId", threadId),
    Query.limit(150),
  ]);
  
  const replies = repliesRes.documents;
  
  // 2. Fetch live profiles in chunked batched query
  const authorIds = new Set(replies.map(r => r.authorId));
  const profilesMap = {};
  
  if (authorIds.size > 0) {
    const idsArray = Array.from(authorIds);
    const chunk = (arr, size) => Array.from({ length: Math.ceil(arr.length / size) }, (_, i) => arr.slice(i * size, i * size + size));
    const chunks = chunk(idsArray, 100);
    
    const profileResponses = await Promise.all(
      chunks.map(ids => 
        databases.listDocuments(DATABASE_ID, USERS_COL, [
          Query.equal("user_id", ids),
          Query.limit(100),
        ])
      )
    );
    
    profileResponses.flatMap(r => r.documents).forEach(u => {
      profilesMap[u.user_id] = u;
    });
  }
  
  // 3. Resolve user votes map
  const votesMap = {};
  if (currentUserId && replies.length > 0) {
    const replyIds = replies.map(r => r.$id);
    const chunk = (arr, size) => Array.from({ length: Math.ceil(arr.length / size) }, (_, i) => arr.slice(i * size, i * size + size));
    const chunks = chunk(replyIds, 100);
    
    const voteResponses = await Promise.all(
      chunks.map(ids => 
        databases.listDocuments(DATABASE_ID, VOTES_COL, [
          Query.equal("userId", currentUserId),
          Query.equal("replyId", ids),
          Query.limit(100),
        ])
      )
    );
    
    voteResponses.flatMap(r => r.documents).forEach(v => {
      votesMap[v.replyId] = { vote: v.vote, voteDocId: v.$id };
    });
  }
  
  return {
    documents: replies,
    profilesMap,
    votesMap,
  };
}

/**
 * Create a new reply document with single-write batch updates and compensating upload rollbacks
 * @param {object} param0
 * @param {string} param0.threadId
 * @param {string} param0.content
 * @param {string} [param0.gifUrl]
 * @param {string} [param0.imageUrl]
 * @param {string} [param0.imagePublicId]
 * @param {string} param0.authorId
 * @param {string} [param0.parentReplyId]
 * @returns {Promise<object>}
 */
export async function createReply({
  threadId,
  content = "",
  gifUrl = null,
  imageUrl = null,
  imagePublicId = null,
  authorId,
  parentReplyId = null,
}) {
  if (!authorId) throw new Error("Authentication required.");
  if (!threadId) throw new Error("Thread ID is required.");
  if (!content?.trim() && !gifUrl && !imageUrl) {
    throw new Error("Reply content cannot be empty.");
  }

  let replyDoc = null;
  try {
    const replyId = ID.unique();
    // 1. Create Reply Document in Appwrite with default upvotes: 1
    replyDoc = await databases.createDocument(
      DATABASE_ID,
      REPLIES_COL,
      replyId,
      {
        threadId,
        parentReplyId: parentReplyId || null,
        content: content ? content.trim() : null,
        gifUrl: gifUrl || null,
        imageUrl: imageUrl || null,
        imagePublicId: imagePublicId || null,
        authorId,
        upvotes: 1,
        isPinned: false,
        deleted: false,
        modDeleted: false,
        editedAt: null,
      },
      [
        Permission.read(Role.any()),
        Permission.update(Role.any()),
        Permission.delete(Role.user(authorId)),
      ]
    );

    // Create the default author upvote document in forum_votes
    try {
      await databases.createDocument(
        DATABASE_ID,
        VOTES_COL,
        ID.unique(),
        {
          userId: authorId,
          replyId,
          vote: "up",
        },
        [
          Permission.read(Role.any()),
          Permission.update(Role.user(authorId)),
          Permission.delete(Role.user(authorId)),
        ]
      );
    } catch (vErr) {
      console.warn("[ReplyService] Failed to create default comment upvote doc:", vErr);
    }

    // 2. Increment repliesCount and set lastActivityAt in parent thread in a SINGLE batch write
    const thread = await databases.getDocument(DATABASE_ID, THREADS_COL, threadId);
    await databases.updateDocument(DATABASE_ID, THREADS_COL, threadId, {
      repliesCount: (thread.repliesCount ?? 0) + 1,
      lastActivityAt: new Date().toISOString(),
    });

    // 3. Post-create background notification trigger
    (async () => {
      try {
        const authorProfile = await databases.getDocument(DATABASE_ID, USERS_COL, authorId);
        const notifiedUserIds = new Set();
        notifiedUserIds.add(authorId);

        let replyRecipientId = null;
        if (parentReplyId) {
          try {
            const parentReply = await databases.getDocument(DATABASE_ID, REPLIES_COL, parentReplyId);
            replyRecipientId = parentReply.authorId;
          } catch (pErr) {
            console.warn("[ReplyService] Parent reply load failed:", pErr.message);
          }
        } else {
          replyRecipientId = thread.authorId;
        }

        if (replyRecipientId && !notifiedUserIds.has(replyRecipientId)) {
          notifiedUserIds.add(replyRecipientId);
          await createNotification({
            recipientId: replyRecipientId,
            type: "reply",
            actorId: authorId,
            actorName: authorProfile.username || authorProfile.name || "Someone",
            actorAvatar: authorProfile.avatar_url || null,
            actorUsername: authorProfile.username || null,
            threadId,
            replyId,
            replyContent: content,
            message: `replied to your post on "${thread.title}"`,
          });
        }

        // Parse mentions e.g. @username
        const mentionRegex = /@([a-zA-Z0-9_]{3,15})/g;
        const matches = [...content.matchAll(mentionRegex)];
        const mentionedUsernames = [...new Set(matches.map(m => m[1].toLowerCase()))];

        if (mentionedUsernames.length > 0) {
          await Promise.all(
            mentionedUsernames.map(async (uname) => {
              try {
                const resolved = await getUserIdByUsername(uname);
                if (resolved && !notifiedUserIds.has(resolved.userId)) {
                  notifiedUserIds.add(resolved.userId);
                  await createNotification({
                    recipientId: resolved.userId,
                    type: "mention",
                    actorId: authorId,
                    actorName: authorProfile.username || authorProfile.name || "Someone",
                    actorAvatar: authorProfile.avatar_url || null,
                    actorUsername: authorProfile.username || null,
                    threadId,
                    replyId,
                    replyContent: content,
                    message: `mentioned you in a post on "${thread.title}"`,
                  });
                }
              } catch (mErr) {
                console.warn(`[ReplyService] Mention fail for @${uname}:`, mErr.message);
              }
            })
          );
        }
      } catch (notifErr) {
        console.warn("[ReplyService] Background notification setup failed:", notifErr.message);
      }
    })();

    return replyDoc;
  } catch (err) {
    console.error("[ReplyService] createReply error:", err);
    // Compensating Transaction: delete CDN file if document insertion fails to prevent orphaned assets
    if (imagePublicId) {
      await deleteFromCloudinary(imagePublicId);
    }
    throw err;
  }
}

/**
 * Edit a reply with a strict 15-minute window authorship check
 * @param {string} replyId
 * @param {string} newContent
 * @param {string} userId
 * @returns {Promise<object>}
 */
export async function editReply(replyId, newContent, userId) {
  if (!replyId || !userId) throw new Error("Authentication required.");
  if (!newContent?.trim()) throw new Error("Reply content cannot be empty.");

  const reply = await databases.getDocument(DATABASE_ID, REPLIES_COL, replyId);
  if (reply.authorId !== userId) {
    throw new Error("You are not authorized to edit this reply.");
  }
  if (reply.deleted) {
    throw new Error("Cannot edit a deleted reply.");
  }

  // 15-minute edit window check
  const createdTime = new Date(reply.$createdAt).getTime();
  const now = Date.now();
  if (now - createdTime > 15 * 60 * 1000) {
    throw new Error("The 15-minute edit window has closed.");
  }

  return await databases.updateDocument(DATABASE_ID, REPLIES_COL, replyId, {
    content: newContent.trim(),
    editedAt: new Date().toISOString(),
  });
}

/**
 * Soft-delete a reply (Sets placeholder text, deleted flag, and media links cleared)
 * Batch decrements repliesCount in thread
 * @param {string} replyId
 * @param {boolean} [modDeleted]
 * @returns {Promise<object>}
 */
async function checkAndCleanParent(parentId, hardDeletedIds = []) {
  let parent;
  try {
    parent = await databases.getDocument(DATABASE_ID, REPLIES_COL, parentId);
  } catch (err) {
    return hardDeletedIds;
  }

  if (!parent.deleted) return hardDeletedIds;

  const siblings = await databases.listDocuments(DATABASE_ID, REPLIES_COL, [
    Query.equal("parentReplyId", parentId),
    Query.limit(1)
  ]);

  if (siblings.total === 0) {
    if (parent.imagePublicId) {
      await deleteFromCloudinary(parent.imagePublicId).catch(() => {});
    }
    await databases.deleteDocument(DATABASE_ID, REPLIES_COL, parentId);
    hardDeletedIds.push(parentId);
    if (parent.parentReplyId) {
      return await checkAndCleanParent(parent.parentReplyId, hardDeletedIds);
    }
  }
  return hardDeletedIds;
}

async function autoResolveAssociatedReports(targetId) {
  const REPORTS_COL = "forum_reports";
  try {
    const list = await databases.listDocuments(DATABASE_ID, REPORTS_COL, [
      Query.equal("targetId", targetId),
      Query.equal("resolved", false)
    ]);
    if (list.documents.length > 0) {
      await Promise.all(list.documents.map(doc => 
        databases.updateDocument(DATABASE_ID, REPORTS_COL, doc.$id, {
          resolved: true,
          resolvedBy: "system-cleanup",
          resolvedAt: new Date().toISOString()
        })
      ));
    }
  } catch (err) {
    console.warn("Failed to auto-resolve reports for target:", targetId, err);
  }
}

/**
 * Soft-delete or hard-delete a reply depending on whether it has children.
 * Recursively hard-deletes parent comments if they are soft-deleted and have no other children.
 * @param {string} replyId
 * @param {boolean} [modDeleted]
 * @returns {Promise<object>}
 */
export async function deleteReply(replyId, modDeleted = false) {
  if (!replyId) throw new Error("Reply ID is required.");
  
  const reply = await databases.getDocument(DATABASE_ID, REPLIES_COL, replyId);
  
  // Wipes media + text to appropriate placeholders
  const placeholder = modDeleted ? "[deleted by MODS]" : "[deleted]";
  
  // Auto-resolve any pending reports against this comment
  await autoResolveAssociatedReports(replyId);
  
  // Check if it has child replies
  const children = await databases.listDocuments(DATABASE_ID, REPLIES_COL, [
    Query.equal("parentReplyId", replyId),
    Query.limit(1)
  ]);
  const hasChildren = children.total > 0;
  
  if (hasChildren) {
    if (reply.imagePublicId) {
      await deleteFromCloudinary(reply.imagePublicId).catch(() => {});
    }
    const updatedDoc = await databases.updateDocument(DATABASE_ID, REPLIES_COL, replyId, {
      content: placeholder,
      deleted: true,
      modDeleted: modDeleted,
      gifUrl: null,
      imageUrl: null,
      imagePublicId: null,
    });
    
    // Decrement visible repliesCount inside thread document (only if not already deleted)
    if (!reply.deleted) {
      const thread = await databases.getDocument(DATABASE_ID, THREADS_COL, reply.threadId);
      await databases.updateDocument(DATABASE_ID, THREADS_COL, reply.threadId, {
        repliesCount: Math.max(0, (thread.repliesCount ?? 1) - 1),
      });
    }
    
    return { ...updatedDoc, softDeleted: true };
  } else {
    // Hard delete
    if (reply.imagePublicId) {
      await deleteFromCloudinary(reply.imagePublicId).catch(() => {});
    }
    await databases.deleteDocument(DATABASE_ID, REPLIES_COL, replyId);
    
    // Decrement visible repliesCount inside thread document (only if not already deleted)
    if (!reply.deleted) {
      const thread = await databases.getDocument(DATABASE_ID, THREADS_COL, reply.threadId);
      await databases.updateDocument(DATABASE_ID, THREADS_COL, reply.threadId, {
        repliesCount: Math.max(0, (thread.repliesCount ?? 1) - 1),
      });
    }
    
    let hardDeletedIds = [replyId];
    if (reply.parentReplyId) {
      await checkAndCleanParent(reply.parentReplyId, hardDeletedIds);
    }
    
    return { $id: replyId, deleted: true, hardDeleted: true, hardDeletedIds };
  }
}

/**
 * Toggle/apply vote state on a reply (up, down, or clear)
 * @param {string} replyId
 * @param {string} userId
 * @param {string} voteType - "up" or "down"
 * @returns {Promise<{ voted: string|null, score: number }>}
 */
/**
 * Toggle a vote on a reply.
 *
 * When the caller passes `currentVote`, `currentVoteDocId`, and `currentScore`
 * (all available from the `votesMap` + reply document already in memory),
 * the two read queries (listDocuments + getDocument) are skipped entirely,
 * cutting the request count from 4 → 1 (clear/new) or 2 (vote switch).
 *
 * @param {string}      replyId
 * @param {string}      userId
 * @param {string}      voteType         - "up" | "down"
 * @param {string|null} [currentVote]    - caller's known vote state ("up","down",null)
 * @param {string|null} [currentVoteDocId] - Appwrite doc ID of the existing vote record
 * @param {number}      [currentScore]   - caller's known score (upvotes field)
 */
export async function toggleVoteReply(
  replyId,
  userId,
  voteType,
  currentVote = undefined,
  currentVoteDocId = undefined,
  currentScore = undefined,
) {
  if (!replyId || !userId) throw new Error("Authentication required.");
  if (voteType !== "up" && voteType !== "down") throw new Error("Invalid vote type.");

  const VOTES_COL = import.meta.env.VITE_APPWRITE_COLLECTION_FORUM_VOTES || "forum_votes";

  // ── Fast path: caller supplied current state ───────────────────────────────
  if (currentVote !== undefined && currentScore !== undefined) {
    let newScore = currentScore;

    if (currentVote === voteType) {
      // Undo the existing same-type vote
      if (currentVoteDocId) {
        await databases.deleteDocument(DATABASE_ID, VOTES_COL, currentVoteDocId);
      }
      const delta = voteType === "up" ? -1 : 1;
      newScore += delta;
      await databases.updateDocument(DATABASE_ID, REPLIES_COL, replyId, { upvotes: newScore });
      return { voted: null, score: newScore };

    } else if (currentVote !== null && currentVoteDocId) {
      // Switch vote direction (up→down or down→up) — 2 writes
      await databases.updateDocument(DATABASE_ID, VOTES_COL, currentVoteDocId, { vote: voteType });
      const delta = voteType === "up" ? 2 : -2;
      newScore += delta;
      await databases.updateDocument(DATABASE_ID, REPLIES_COL, replyId, { upvotes: newScore });
      return { voted: voteType, score: newScore };

    } else {
      // No previous vote — create new
      await databases.createDocument(
        DATABASE_ID, VOTES_COL, ID.unique(),
        { userId, replyId, vote: voteType },
        [Permission.read(Role.any()), Permission.update(Role.user(userId)), Permission.delete(Role.user(userId))]
      );
      newScore += voteType === "up" ? 1 : -1;
      await databases.updateDocument(DATABASE_ID, REPLIES_COL, replyId, { upvotes: newScore });
      return { voted: voteType, score: newScore };
    }
  }

  // ── Slow path: caller didn't supply state — fall back to DB reads ──────────
  const existing = await databases.listDocuments(DATABASE_ID, VOTES_COL, [
    Query.equal("userId", userId),
    Query.equal("replyId", replyId),
    Query.limit(1),
  ]);

  const reply = await databases.getDocument(DATABASE_ID, REPLIES_COL, replyId);
  let newScore = reply.upvotes ?? 0;

  if (existing.documents.length > 0) {
    const existingDoc = existing.documents[0];
    const prevVote = existingDoc.vote;

    if (prevVote === voteType) {
      await databases.deleteDocument(DATABASE_ID, VOTES_COL, existingDoc.$id);
      newScore += voteType === "up" ? -1 : 1;
      await databases.updateDocument(DATABASE_ID, REPLIES_COL, replyId, { upvotes: newScore });
      return { voted: null, score: newScore };
    } else {
      await databases.updateDocument(DATABASE_ID, VOTES_COL, existingDoc.$id, { vote: voteType });
      newScore += voteType === "up" ? 2 : -2;
      await databases.updateDocument(DATABASE_ID, REPLIES_COL, replyId, { upvotes: newScore });
      return { voted: voteType, score: newScore };
    }
  } else {
    await databases.createDocument(
      DATABASE_ID, VOTES_COL, ID.unique(),
      { userId, replyId, vote: voteType },
      [Permission.read(Role.any()), Permission.update(Role.user(userId)), Permission.delete(Role.user(userId))]
    );
    newScore += voteType === "up" ? 1 : -1;
    await databases.updateDocument(DATABASE_ID, REPLIES_COL, replyId, { upvotes: newScore });
    return { voted: voteType, score: newScore };
  }
}

/**
 * Pin a reply (OP or Admin) and unpins any previous pins
 * @param {string} replyId
 * @param {string} threadId
 * @param {string} [currentPinnedReplyId]
 * @returns {Promise<object>}
 */
export async function pinReply(replyId, threadId, currentPinnedReplyId = null) {
  if (currentPinnedReplyId && currentPinnedReplyId !== replyId) {
    await databases.updateDocument(DATABASE_ID, REPLIES_COL, currentPinnedReplyId, {
      isPinned: false,
    });
  }

  return await databases.updateDocument(DATABASE_ID, REPLIES_COL, replyId, {
    isPinned: true,
  });
}

/**
 * Unpin a reply
 * @param {string} replyId
 * @returns {Promise<object>}
 */
export async function unpinReply(replyId) {
  return await databases.updateDocument(DATABASE_ID, REPLIES_COL, replyId, {
    isPinned: false,
  });
}
