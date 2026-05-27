/**
 * karmaService.js
 * Fire-and-forget karma updates for vote events (Reddit-style: votes only).
 * Never throws — always best-effort so vote UI is never blocked.
 *
 * Karma delta rules:
 *   upvote cast       → +3
 *   upvote removed    → -3
 *   downvote cast     → -1
 *   downvote removed  → +1
 *   switch up→down    → -3 + (-1) = -4
 *   switch down→up    → +1 + 3   = +4
 */

import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const USERS_COL   = import.meta.env.VITE_APPWRITE_COLLECTION_USERS || "users";

// Cache authorId (Appwrite user $id) → users-collection doc $id
// Avoids repeated listDocuments on every vote
const _docIdCache = new Map();

async function getUserDocId(authorId) {
  if (_docIdCache.has(authorId)) return _docIdCache.get(authorId);

  const res = await databases.listDocuments(DATABASE_ID, USERS_COL, [
    Query.equal("user_id", authorId),
    Query.limit(1),
    Query.select(["$id"]),
  ]);

  const docId = res.documents[0]?.$id ?? null;
  if (docId) _docIdCache.set(authorId, docId);
  return docId;
}

/**
 * Compute the karma delta from a vote state transition.
 * @param {string|null} prevVote  "up" | "down" | null
 * @param {string|null} newVote   "up" | "down" | null
 * @returns {number}
 */
export function computeKarmaDelta(prevVote, newVote) {
  let delta = 0;

  // Undo previous vote effect
  if (prevVote === "up")   delta -= 3;
  if (prevVote === "down") delta += 1;

  // Apply new vote effect
  if (newVote === "up")   delta += 3;
  if (newVote === "down") delta -= 1;

  return delta;
}

/**
 * Update karma for a content author after a vote.
 * Call fire-and-forget — never awaited from the vote hook.
 *
 * @param {string} authorId  The Appwrite Auth $id of the content author
 * @param {number} delta     Karma change (positive or negative)
 */
export async function updateKarmaForVote(authorId, delta) {
  if (!authorId || delta === 0) return;

  try {
    const docId = await getUserDocId(authorId);
    if (!docId) return;

    const doc = await databases.getDocument(DATABASE_ID, USERS_COL, docId);
    await databases.updateDocument(DATABASE_ID, USERS_COL, docId, {
      karma: Math.max(0, (doc.karma ?? 0) + delta),
    });
  } catch (err) {
    // Best-effort: never surface karma errors to users
    console.warn("[karmaService] Karma update failed (non-critical):", err.message);
  }
}
