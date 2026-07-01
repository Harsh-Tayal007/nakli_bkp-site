import { useEffect, useRef } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { databases } from "@/lib/appwrite";
import { awardXP } from "@/lib/xp";
import { useStreakToastStore } from "@/store/useStreakToastStore";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLLECTION_USERS = import.meta.env.VITE_APPWRITE_COLLECTION_USERS || "users";

export function useStreak() {
  const { user, profile, setProfile } = useAuthStore();
  const { showStreakToast } = useStreakToastStore();

  useEffect(() => {
    if (!user || !profile) return;

    const sessionKey = `hb_streak_checked_${user.$id}`;
    if (sessionStorage.getItem(sessionKey)) return;

    const checkStreak = async () => {
      try {
        sessionStorage.setItem(sessionKey, "1");

        const freshProfile = await databases.getDocument(DATABASE_ID, COLLECTION_USERS, user.$id);

        const today = new Date().toISOString().split("T")[0];
        const lastLogin = freshProfile.last_login_date;

        if (lastLogin === today) {
          setProfile(freshProfile);
          return;
        }

        let streakDays = freshProfile.streak_days || 0;
        let freezeCount = freshProfile.streak_freeze_count || 0;

        if (lastLogin) {
          const lastDate = new Date(lastLogin);
          const currentDate = new Date(today);
          const diffTime = Math.abs(currentDate - lastDate);
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

          if (diffDays === 1) {
            streakDays += 1;
          } else if (diffDays > 1) {
            if (freezeCount > 0) {
              freezeCount -= 1;
              streakDays += 1;
            } else {
              streakDays = 1;
            }
          }
        } else {
          // If there is no lastLogin date (e.g. first login or missing date due to previous 401 errors),
          // preserve the current streak_days if it's already set, otherwise default to 1.
          if (streakDays === 0) {
            streakDays = 1;
          }
        }

        const updatePayload = {
          last_login_date: today,
          streak_days: streakDays,
          streak_freeze_count: freezeCount,
        };

        await databases.updateDocument(DATABASE_ID, COLLECTION_USERS, user.$id, updatePayload);

        const updatedProfile = { ...freshProfile, ...updatePayload };
        setProfile(updatedProfile);

        const xpRes = await awardXP(user.$id, 2, "Daily login");

        showStreakToast({
          days: streakDays,
          xp: 2,
          rankUp: xpRes?.rankedUp ? xpRes.newRank.label : null,
        });

      } catch (err) {
        console.error("Failed to check streak:", err);
      }
    };

    checkStreak();
  }, [user, profile, setProfile, showStreakToast]);
}