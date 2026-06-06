/**
 * followService.js
 * Handles follow / unfollow operations and follow-list queries.
 * Adapted for nakli_bkp-site field conventions (user_id, avatar_url, etc.)
 * from Yorozuya-Campus profileService.js.
 *
 * NOTE: Follow/unfollow do NOT award karma (Reddit-style karma is vote-only).
 */

import { databases, ID } from "@/lib/appwrite";
import { Query } from "appwrite";
import { createNotification } from "@/services/notification/notificationService";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const USERS_COL   = import.meta.env.VITE_APPWRITE_COLLECTION_USERS || "users";
const FOLLOWS_COL = "follows";

// ── Follow ────────────────────────────────────────────────────────────────────
/**
 * Create a follow relationship.
 * @param {{ followerId: string, followingId: string }} param
 * @returns {Promise<string>} the follow document $id
 */
export async function followUser({ followerId, followingId }) {
  if (!followerId || !followingId) throw new Error("followerId and followingId are required.");
  if (followerId === followingId)  throw new Error("Cannot follow yourself.");

  // Create the follows doc
  const followDoc = await databases.createDocument(
    DATABASE_ID, FOLLOWS_COL, ID.unique(),
    { follower_id: followerId, following_id: followingId }
  );

  // Increment counters in parallel (best-effort — never block the UI)
  try {
    const [followerDoc, followingDoc] = await Promise.all([
      databases.getDocument(DATABASE_ID, USERS_COL, followerId),
      databases.getDocument(DATABASE_ID, USERS_COL, followingId),
    ]);
    await Promise.all([
      databases.updateDocument(DATABASE_ID, USERS_COL, followerId, {
        following_count: (followerDoc.following_count ?? 0) + 1,
      }),
      databases.updateDocument(DATABASE_ID, USERS_COL, followingId, {
        follower_count: (followingDoc.follower_count ?? 0) + 1,
        // No karma delta — Reddit-style (votes only)
      }),
      createNotification({
        recipientId: followingId,
        type: "follow",
        actorId: followerId,
        actorName: followerDoc.username || followerDoc.name || "Someone",
        actorAvatar: followerDoc.avatar_url || null,
        actorUsername: followerDoc.username || null,
        message: "started following you",
      }).catch(e => console.warn("[followService] Push notification fail:", e.message))
    ]);
  } catch (err) {
    // Counter update is best-effort; the follow relationship is already stored
    console.warn("[followService] Counter update failed:", err.message);
  }

  return followDoc.$id;
}

// ── Unfollow ──────────────────────────────────────────────────────────────────
/**
 * Remove a follow relationship.
 * @param {{ followDocId: string, followerId: string, followingId: string }} param
 */
export async function unfollowUser({ followDocId, followerId, followingId }) {
  if (!followDocId) throw new Error("followDocId is required.");

  // Delete the follows doc
  await databases.deleteDocument(DATABASE_ID, FOLLOWS_COL, followDocId);

  // Decrement counters in parallel (best-effort)
  try {
    const [followerDoc, followingDoc] = await Promise.all([
      databases.getDocument(DATABASE_ID, USERS_COL, followerId),
      databases.getDocument(DATABASE_ID, USERS_COL, followingId),
    ]);
    await Promise.all([
      databases.updateDocument(DATABASE_ID, USERS_COL, followerId, {
        following_count: Math.max(0, (followerDoc.following_count ?? 1) - 1),
      }),
      databases.updateDocument(DATABASE_ID, USERS_COL, followingId, {
        follower_count: Math.max(0, (followingDoc.follower_count ?? 1) - 1),
      }),
    ]);
  } catch (err) {
    console.warn("[followService] Counter decrement failed:", err.message);
  }
}

// ── Check follow status ───────────────────────────────────────────────────────
/**
 * Returns the $id of the follow document if it exists, otherwise null.
 * @param {{ followerId: string, followingId: string }} param
 * @returns {Promise<string|null>}
 */
export async function getFollowDoc({ followerId, followingId }) {
  if (!followerId || !followingId) return null;
  const res = await databases.listDocuments(DATABASE_ID, FOLLOWS_COL, [
    Query.equal("follower_id",  followerId),
    Query.equal("following_id", followingId),
    Query.limit(1),
    Query.select(["$id"]),
  ]);
  return res.total > 0 ? res.documents[0].$id : null;
}

// ── Get followers list ────────────────────────────────────────────────────────
/**
 * Returns an array of user_ids that follow `userId`.
 * @param {string} userId
 * @returns {Promise<string[]>}
 */
export async function getFollowers(userId) {
  const res = await databases.listDocuments(DATABASE_ID, FOLLOWS_COL, [
    Query.equal("following_id", userId),
    Query.orderDesc("$createdAt"),
    Query.limit(200),
    Query.select(["follower_id"]),
  ]);
  return res.documents.map((d) => d.follower_id);
}

// ── Get following list ────────────────────────────────────────────────────────
/**
 * Returns an array of user_ids that `userId` is following.
 * @param {string} userId
 * @returns {Promise<string[]>}
 */
export async function getFollowing(userId) {
  const res = await databases.listDocuments(DATABASE_ID, FOLLOWS_COL, [
    Query.equal("follower_id", userId),
    Query.orderDesc("$createdAt"),
    Query.limit(200),
    Query.select(["following_id"]),
  ]);
  return res.documents.map((d) => d.following_id);
}
