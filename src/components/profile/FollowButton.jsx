/**
 * FollowButton.jsx
 * Renders a Follow / Following button for a target user.
 * Hidden when viewing own profile.
 */

import { Loader2, UserPlus, UserCheck } from "lucide-react";
import { useFollowStatus } from "@/hooks/useFollowStatus";
import { useAuthStore } from "@/store/useAuthStore";

/**
 * @param {object} props
 * @param {string}  props.targetUserId   — Appwrite Auth $id of the user to follow
 * @param {"sm"|"md"|"lg"} [props.size]  — button size variant
 * @param {function} [props.onToggle]    — optional callback after toggle, receives (isNowFollowing)
 */
export function FollowButton({ targetUserId, size = "md", onToggle }) {
  const { user } = useAuthStore();
  const { isFollowing, isPending, toggle, checked } = useFollowStatus(targetUserId);

  // Don't render for own profile or unauthenticated users
  if (!user || !targetUserId || user.$id === targetUserId) return null;

  const sizeClasses = {
    sm: "px-3 py-1 text-xs gap-1 h-7",
    md: "px-4 py-1.5 text-sm gap-1.5 h-8",
    lg: "px-5 py-2 text-sm gap-2 h-9",
  }[size] ?? "px-4 py-1.5 text-sm gap-1.5 h-8";

  const handleClick = async () => {
    await toggle();
    onToggle?.(isFollowing ? false : true);
  };

  return (
    <button
      onClick={handleClick}
      disabled={isPending || !checked}
      className={`
        inline-flex items-center font-semibold rounded-xl border
        transition-all duration-150 active:scale-95 disabled:opacity-60 shrink-0
        ${sizeClasses}
        ${isFollowing
          ? "border-border text-muted-foreground hover:border-destructive hover:text-destructive hover:bg-destructive/5"
          : "border-[#D0021B] bg-[#D0021B] text-white hover:bg-[#a80015]"
        }
      `}
    >
      {isPending ? (
        <Loader2 size={12} className="animate-spin" />
      ) : isFollowing ? (
        <><UserCheck size={12} /> Following</>
      ) : (
        <><UserPlus size={12} /> Follow</>
      )}
    </button>
  );
}

export default FollowButton;
