import { databases, ID } from "@/lib/appwrite";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLLECTION_USERS = import.meta.env.VITE_APPWRITE_COLLECTION_USERS || "users";
const COLLECTION_NOTIFICATIONS = import.meta.env.VITE_APPWRITE_COLLECTION_NOTIFICATIONS || "notifications";
const COLLECTION_XP_HISTORY = import.meta.env.VITE_APPWRITE_COLLECTION_XP_HISTORY || "xp_history";

const RANKS = [
  { label: "Nakli", color: "gray", minXp: 0 },
  { label: "BKP Member", color: "blue", minXp: 100 },
  { label: "Macha", color: "purple", minXp: 500 },
  { label: "Bantai", color: "amber", minXp: 2000 },
  { label: "Legend", color: "red", minXp: 5000 },
];

export function getRank(xp) {
  let currentRank = RANKS[0];
  for (const rank of RANKS) {
    if (xp >= rank.minXp) {
      currentRank = rank;
    } else {
      break;
    }
  }
  return currentRank;
}

export async function awardXP(userId, amount, reason) {
  try {
    // We assume the user profile exists in the users collection with ID matching userId
    const userDoc = await databases.getDocument(DATABASE_ID, COLLECTION_USERS, userId);
    const oldXp = userDoc.xp || 0;
    const newXp = oldXp + amount;
    
    const oldRank = getRank(oldXp);
    const newRank = getRank(newXp);

    const updatePayload = {
      xp: newXp,
      rank: newRank.label
    };

    await databases.updateDocument(DATABASE_ID, COLLECTION_USERS, userId, updatePayload);

    // Log to xp_history collection for auditability and dashboard ledger
    try {
      await databases.createDocument(
        DATABASE_ID,
        COLLECTION_XP_HISTORY,
        "unique()",
        {
          user_id: userId,
          amount: amount,
          reason: reason || "Activity reward",
          timestamp: new Date().toISOString()
        }
      );
    } catch (historyErr) {
      console.error("Failed to log XP history event:", historyErr);
    }

    // Notify if rank increased
    if (newRank.label !== oldRank.label && newRank.minXp > oldRank.minXp) {
      await databases.createDocument(
        DATABASE_ID,
        COLLECTION_NOTIFICATIONS,
        ID.unique(),
        {
          user_id: userId,
          type: "rank_up",
          title: "Level Up!",
          body: `Congratulations! You've ranked up to ${newRank.label}. Keep grinding!`,
          link: "/dashboard",
          is_read: false,
          created_at: new Date().toISOString(),
        }
      );
    }
    
    return { success: true, newXp, newRank, rankedUp: newRank.label !== oldRank.label };
  } catch (error) {
    console.error("Failed to award XP:", error);
    return { success: false, error };
  }
}
