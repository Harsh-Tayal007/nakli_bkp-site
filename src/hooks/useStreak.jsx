import { useEffect, useRef } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { useToast } from "@/context/ToastContext";
import { databases } from "@/lib/appwrite";
import { awardXP } from "@/lib/xp";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLLECTION_USERS = import.meta.env.VITE_APPWRITE_COLLECTION_USERS || "users";

export function useStreak() {
  const { user, profile, setProfile } = useAuthStore();
  const { showSuccess } = useToast();
  const checkedRef = useRef(false);

  useEffect(() => {
    // Only run if user is logged in, profile is loaded, and we haven't checked yet in this session
    if (!user || !profile || checkedRef.current) return;
    
    const checkStreak = async () => {
      try {
        checkedRef.current = true;
        
        // Fetch fresh profile from Appwrite database to bypass any stale cached store data
        const freshProfile = await databases.getDocument(DATABASE_ID, COLLECTION_USERS, user.$id);
        
        const today = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
        const lastLogin = freshProfile.last_login_date;
        
        // If already logged in today, update our local store/cache and exit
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
            // Consecutive day
            streakDays += 1;
          } else if (diffDays > 1) {
            // Missed a day. Check freeze
            if (freezeCount > 0) {
              freezeCount -= 1;
              streakDays += 1; // Kept streak
            } else {
              streakDays = 1; // Reset
            }
          }
        } else {
          // First login ever since tracking
          streakDays = 1;
        }

        // Update database
        const updatePayload = {
          last_login_date: today,
          streak_days: streakDays,
          streak_freeze_count: freezeCount
        };

        await databases.updateDocument(DATABASE_ID, COLLECTION_USERS, user.$id, updatePayload);
        
        // Update local zustand store (and write cache)
        const updatedProfile = { ...freshProfile, ...updatePayload };
        setProfile(updatedProfile);

        // Award +2 XP for daily login
        const xpRes = await awardXP(user.$id, 2, "Daily login");

        // Show rich gamified toast with animated flickers and bouncy streak count
        const toastMsg = (
          <span className="flex flex-wrap items-center gap-1.5 leading-snug">
            <span>Daily login! <strong>+2 XP</strong>.</span>
            {streakDays > 1 && (
              <span className="inline-flex items-center gap-1 bg-orange-500/20 text-orange-500 px-2 py-0.5 rounded-full text-xs font-black border border-orange-500/30 animate-bounce">
                <span className="animate-flame">🔥</span>
                <span>{streakDays} Day Streak!</span>
              </span>
            )}
            {xpRes.rankedUp && (
              <span className="text-amber-500 font-black animate-pulse">🎉 {xpRes.newRank.label}!</span>
            )}
          </span>
        );
        
        showSuccess(toastMsg);

      } catch (err) {
        console.error("Failed to check streak:", err);
      }
    };

    checkStreak();
  }, [user, profile, setProfile, showSuccess]);
}
