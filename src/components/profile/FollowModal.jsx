/**
 * FollowModal.jsx
 * Bottom sheet on mobile, centered dialog on desktop.
 * Shows a scrollable list of followers or following users.
 */

import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { X, Loader2 } from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey } from "@/lib/queryCache";
import { FollowButton } from "./FollowButton";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const USERS_COL   = import.meta.env.VITE_APPWRITE_COLLECTION_USERS || "users";

// ── Individual user row ───────────────────────────────────────────────────────
function UserListItem({ userId, onClose }) {
  const navigate = useNavigate();
  const { user: currentUser } = useAuthStore();

  const { data: userDoc, loading } = useQuery(
    cacheKey("user-list-item", userId),
    async () => {
      const res = await databases.listDocuments(DATABASE_ID, USERS_COL, [
        Query.equal("user_id", userId),
        Query.limit(1),
        Query.select(["user_id", "username", "bio", "avatar_url"]),
      ]);
      return res.documents[0] ?? null;
    },
    { ttl: 5 * 60 * 1000, enabled: !!userId, deps: [userId] }
  );

  if (loading) {
    return (
      <div className="flex items-center gap-3 px-4 py-3 animate-pulse">
        <div className="w-10 h-10 rounded-full bg-zinc-800 shrink-0" />
        <div className="flex-1 space-y-1.5">
          <div className="h-3 bg-zinc-800 rounded w-24" />
          <div className="h-3 bg-zinc-800 rounded w-16" />
        </div>
      </div>
    );
  }

  if (!userDoc) return null;

  const isOwn = currentUser?.$id === userId;
  const initial = userDoc.username?.charAt(0).toUpperCase() || "?";

  return (
    <div className="flex items-center gap-3 px-4 py-3 hover:bg-zinc-900/60 transition-colors">
      {/* Avatar */}
      <button
        onClick={() => { navigate(`/profile/${userDoc.username}`); onClose(); }}
        className="shrink-0"
      >
        {userDoc.avatar_url ? (
          <img
            src={userDoc.avatar_url}
            alt={userDoc.username}
            className="w-10 h-10 rounded-full object-cover border border-zinc-800"
          />
        ) : (
          <div className="w-10 h-10 rounded-full bg-[#D0021B]/20 border border-[#D0021B]/25 flex items-center justify-center text-sm font-bold text-[#D0021B]">
            {initial}
          </div>
        )}
      </button>

      {/* Name + bio */}
      <button
        className="flex-1 min-w-0 text-left"
        onClick={() => { navigate(`/profile/${userDoc.username}`); onClose(); }}
      >
        <p className="text-sm font-semibold text-zinc-100 truncate">@{userDoc.username}</p>
        {userDoc.bio && (
          <p className="text-xs text-zinc-500 truncate mt-0.5">{userDoc.bio}</p>
        )}
      </button>

      {/* Follow button (not on own profile) */}
      {!isOwn && (
        <FollowButton targetUserId={userId} size="sm" />
      )}
    </div>
  );
}

// ── Modal shell ───────────────────────────────────────────────────────────────
/**
 * @param {object}   props
 * @param {boolean}  props.isOpen
 * @param {function} props.onClose
 * @param {string}   props.title
 * @param {string[]} props.userIds
 * @param {boolean}  props.isLoading
 */
export function FollowModal({ isOpen, onClose, title, userIds = [], isLoading }) {
  // Lock scroll on open
  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col justify-end sm:justify-center sm:items-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Sheet */}
      <div
        className="
          relative w-full sm:max-w-md
          bg-zinc-950 rounded-t-2xl sm:rounded-2xl
          border border-zinc-800 shadow-2xl z-10
          max-h-[80vh] flex flex-col
        "
        style={{ animation: "slideUp 0.2s ease-out" }}
      >
        {/* Drag handle (mobile) */}
        <div className="w-10 h-1 bg-zinc-700 rounded-full mx-auto mt-3 mb-1 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-zinc-800 shrink-0">
          <h2 className="text-sm font-semibold text-zinc-100">{title}</h2>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full flex items-center justify-center text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
          >
            <X size={15} />
          </button>
        </div>

        {/* List */}
        <div className="overflow-y-auto flex-1 no-scrollbar">
          {isLoading ? (
            <div className="py-16 flex justify-center">
              <Loader2 size={20} className="animate-spin text-[#D0021B]" />
            </div>
          ) : userIds.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-sm text-zinc-500">No one here yet.</p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-800/60">
              {userIds.map((id) => (
                <UserListItem key={id} userId={id} onClose={onClose} />
              ))}
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes slideUp {
          from { transform: translateY(20px); opacity: 0; }
          to   { transform: translateY(0);    opacity: 1; }
        }
      `}</style>
    </div>
  );
}

export default FollowModal;
