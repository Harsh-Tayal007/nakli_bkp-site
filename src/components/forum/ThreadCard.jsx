import React, { useState, useRef, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useThreadVotes } from "@/hooks/forum/useThreadVotes";
import {
  ArrowUp, ArrowDown, MessageSquare, Eye, Pin, Lock, User, Calendar, Tag, Bookmark, MoreHorizontal, Copy
} from "lucide-react";
import ConfirmModal from "./ConfirmModal";
import { useAuthStore } from "@/store/useAuthStore";
import { useToast } from "@/context/ToastContext";
import { databases } from "@/lib/appwrite";
import { getSiteUrl } from "@/utils/url";

/**
 * Premium glassmorphic ThreadCard aligned with nakli_bkp-site aesthetics
 * @param {object} param0
 * @param {object} param0.thread
 * @param {object} [param0.authorProfile] - resolved dynamically from parent batch lookup
 * @param {object} [param0.flair] - resolved dynamically from parent flairs map
 * @param {string} [param0.currentUserId]
 * @param {boolean} [param0.isBookmarked]
 * @param {function} [param0.onBookmarkToggle]
 * @param {boolean} [param0.isAdmin]
 * @param {function} [param0.onDelete] - admin soft-delete action
 * @param {boolean} [param0.isProfileView] - true if rendered inside profile page
 * @param {boolean} [param0.isProfilePinned] - true if pinned to profile by owner
 * @param {boolean} [param0.isOwnProfile] - true if viewing own profile
 * @param {function} [param0.onProfilePinToggle] - pins/unpins this post on profile
 * @returns {React.ReactElement}
 */
export function ThreadCard({
  thread,
  authorProfile,
  flair,
  currentUserId = null,
  isBookmarked = false,
  onBookmarkToggle = null,
  isAdmin = false,
  onDelete = null,
  onPinToggle = null,
  isProfileView = false,
  isProfilePinned = false,
  isOwnProfile = false,
  onProfilePinToggle = null
}) {
  const { profile: currentUserProfile, setProfile: setCurrentUserProfile } = useAuthStore();
  const { showSuccess, showError } = useToast();
  const navigate = useNavigate();

  const { score, upvoted, downvoted, handleVote } = useThreadVotes(thread.$id, currentUserId, thread.upvotes || 0, thread.authorId ?? null);

  // Compute profile pin status dynamically
  const isPostPinnedToProfile = authorProfile?.pinned_thread_id === thread.$id || 
                                (currentUserProfile?.user_id === thread.authorId && currentUserProfile?.pinned_thread_id === thread.$id);

  const isCurrentlyPinned = currentUserProfile?.pinned_thread_id === thread.$id;

  const handleProfilePinToggleLocal = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!currentUserProfile) return;

    const isCurrentlyPinned = currentUserProfile.pinned_thread_id === thread.$id;
    const newPinnedId = isCurrentlyPinned ? "" : thread.$id;

    try {
      const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
      const COLLECTION_ID = import.meta.env.VITE_APPWRITE_COLLECTION_USERS || "users";

      await databases.updateDocument(DATABASE_ID, COLLECTION_ID, currentUserProfile.$id, {
        pinned_thread_id: newPinnedId
      });

      // Update global auth store state
      const updatedProfile = { ...currentUserProfile, pinned_thread_id: newPinnedId };
      setCurrentUserProfile(updatedProfile);

      // Trigger parent callback if provided
      if (onProfilePinToggle) {
        onProfilePinToggle(thread.$id);
      } else {
        showSuccess(isCurrentlyPinned ? "Post unpinned from profile." : "Post pinned to profile!");
      }
    } catch (err) {
      console.error(err);
      showError("Failed to update pinned post.");
    }
  };
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const buttonRef = useRef(null);

  const getRelativeTime = (dateStr) => {
    try {
      const diff = Date.now() - new Date(dateStr).getTime();
      const mins = Math.floor(diff / 60000);
      if (mins < 1) return "just now";
      if (mins < 60) return `${mins} min. ago`;
      const hrs = Math.floor(mins / 60);
      if (hrs < 24) return `${hrs} hr. ago`;
      const days = Math.floor(hrs / 24);
      if (days < 7) return `${days} days ago`;
      const weeks = Math.floor(days / 7);
      if (weeks < 4) return `${weeks} weeks ago`;
      const months = Math.floor(days / 30);
      if (months < 12) return `${months} months ago`;
      const years = Math.floor(days / 365);
      return `${years} yr. ago`;
    } catch {
      return "";
    }
  };

  const formattedDate = useMemo(() => getRelativeTime(thread.$createdAt), [thread.$createdAt]);

  const username = authorProfile?.username || "unknown";
  const avatarUrl = authorProfile?.avatar_url || "";
  const initial = username.charAt(0).toUpperCase();

  // In profile view, global forum pin is hidden to avoid visual clutter
  const isPinned = !isProfileView && thread.isPinned === true;
  const isLocked = thread.isLocked === true;
  const flairColor = flair?.color || "#71717a";

  const handleMenuToggle = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!showMenu && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      
      let scrollContainer = null;
      let cur = buttonRef.current.parentElement;
      while (cur && cur !== document.documentElement) {
        const { overflowY } = window.getComputedStyle(cur);
        if (overflowY === "scroll" || overflowY === "auto") {
          scrollContainer = cur;
          break;
        }
        cur = cur.parentElement;
      }
      
      const spaceBelow = (scrollContainer?.getBoundingClientRect().bottom ?? window.innerHeight) - rect.bottom;
      setOpenUpward(spaceBelow < 180);
    }
    setShowMenu(!showMenu);
  };

  const handleCardClick = (e) => {
    navigate(`/forum/${thread.$id}`);
  };

  return (
    <>
      <div
        onClick={handleCardClick}
        className={`relative transition-all duration-200 group/card cursor-pointer block overflow-visible
          px-4 py-3.5 border-b border-zinc-900/70 hover:bg-zinc-900/[0.08]
          sm:rounded-2xl sm:border sm:border-zinc-800/80 sm:hover:border-rose-500/20
          sm:bg-zinc-950/60 sm:hover:bg-zinc-950/80 sm:p-5 sm:mb-0 sm:border-b-transparent
          ${isProfilePinned
            ? "sm:border-emerald-500/35 sm:shadow-[0_0_15px_rgba(16,185,129,0.06)] border-l-2 border-l-emerald-500/40"
            : isPinned
              ? "sm:border-amber-500/25 border-l-2 border-l-amber-500/40"
              : "border-zinc-800/80"}`}
      >
        {/* Glow: desktop only */}
        <div className="hidden sm:block absolute inset-0 rounded-2xl bg-radial-gradient from-rose-500/3 via-transparent to-transparent opacity-0 group-hover/card:opacity-100 transition-opacity duration-300 pointer-events-none" />

        <div className="flex gap-3 relative">

          {/* Top-Right Pin Indicator & Options Actions */}
          <div className="absolute right-4 top-4 flex items-center gap-2 z-20">
            {/* Green Profile Pin - only shown in profile view */}
            {isProfileView && isPostPinnedToProfile && (
              <div
                className="text-emerald-500 p-1 cursor-help hover:scale-105 transition-transform"
                title="Stickied post"
              >
                <Pin size={13} className="fill-emerald-500 rotate-45" />
              </div>
            )}

            {/* Three-dots options button */}
            <button
              ref={buttonRef}
              onClick={handleMenuToggle}
              className="p-1 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900 transition-colors cursor-pointer"
              title="Options"
            >
              <MoreHorizontal size={15} />
            </button>

            {/* Options Dropdown Menu */}
            {showMenu && (
              <>
                {/* Backdrop interceptor overlay */}
                <div
                  className="fixed inset-0 z-40 cursor-default"
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShowMenu(false); }}
                />

                <div
                  className={`absolute right-0 w-48 bg-zinc-950 border border-zinc-800 rounded-xl py-1.5 shadow-2xl z-50 flex flex-col font-sans text-xs text-zinc-300
                    ${openUpward ? "bottom-8 mb-1" : "top-8 mt-1"}`}
                  onClick={(e) => { e.stopPropagation(); }}
                >
                  {/* Pin/Unpin on profile option - only available on user's own profile page */}
                  {isProfileView && isOwnProfile && currentUserProfile && currentUserProfile.user_id === thread.authorId && (
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setShowMenu(false);
                        handleProfilePinToggleLocal(e);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-zinc-900 hover:text-white flex items-center gap-2 transition-colors cursor-pointer font-semibold"
                    >
                      <Pin size={12} className={isCurrentlyPinned ? "text-emerald-500 fill-emerald-500" : ""} />
                      {isCurrentlyPinned ? "Unpin Post From Profile" : "Pin Post To Profile"}
                    </button>
                  )}

                  {/* Bookmark Toggle option */}
                  {onBookmarkToggle && (
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setShowMenu(false);
                        onBookmarkToggle(thread);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-zinc-900 hover:text-white flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Bookmark size={12} className={isBookmarked ? "text-amber-500 fill-amber-500" : ""} />
                      {isBookmarked ? "Remove Bookmark" : "Save Discussion"}
                    </button>
                  )}

                  {/* Copy Link Option */}
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setShowMenu(false);
                      const url = `${getSiteUrl()}/forum/${thread.$id}`;
                      navigator.clipboard.writeText(url)
                        .then(() => showSuccess("Link copied to clipboard!"))
                        .catch(() => showError("Failed to copy link."));
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-zinc-900 hover:text-white flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Copy size={12} />
                    Copy Link
                  </button>

                  {/* Global Pin/Unpin option (Admin only) */}
                  {isAdmin && onPinToggle && (
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setShowMenu(false);
                        onPinToggle(thread.$id, !thread.isPinned);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-zinc-900 hover:text-white flex items-center gap-2 transition-colors cursor-pointer font-semibold"
                    >
                      <Pin size={12} className={thread.isPinned ? "text-amber-500 fill-amber-500" : ""} />
                      {thread.isPinned ? "Unpin Discussion" : "Pin Discussion"}
                    </button>
                  )}

                  {/* Delete option (Admin only) */}
                  {isAdmin && onDelete && (
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setShowMenu(false);
                        setIsConfirmOpen(true);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-zinc-900 hover:text-red-400 text-red-500/80 border-t border-zinc-900 flex items-center gap-2 transition-colors cursor-pointer font-semibold"
                    >
                      Delete Discussion
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          {/* User avatar Column */}
          <Link
            to={`/profile/${username}`}
            onClick={(e) => e.stopPropagation()}
            className="shrink-0 w-7 h-7 sm:w-9 sm:h-9 rounded-full overflow-hidden border border-zinc-800 bg-zinc-900/80 flex items-center justify-center text-sm font-bold text-rose-500 select-none hover:opacity-85"
          >
            {avatarUrl ? (
              <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <span>{initial}</span>
            )}
          </Link>

          {/* Content Column */}
          <div className="flex-1 min-w-0 space-y-2">
            {/* Metadata Row */}
            {isPinned && (
              <div className="flex items-center gap-1 mb-1.5 text-[9px] font-bold uppercase tracking-[.12em] text-amber-500">
                <Pin size={9} className="fill-current rotate-45" />
                Pinned
              </div>
            )}
            <div className="flex items-center gap-2 flex-wrap text-[10px] font-mono text-zinc-500 pr-16">
              <Link
                to={`/profile/${username}`}
                onClick={(e) => e.stopPropagation()}
                className="font-semibold text-rose-400 hover:text-rose-300 hover:underline transition-colors"
              >
                @{username}
              </Link>
              <span>·</span>
              <span>{formattedDate}</span>
              {isLocked && (
                <>
                  <span>·</span>
                  <span className="flex items-center gap-0.5 px-2 py-0.5 rounded-full border border-zinc-700 bg-zinc-800 text-zinc-400 font-bold uppercase text-[9px] tracking-widest">
                    <Lock size={8} /> Locked
                  </span>
                </>
              )}
            </div>

            {/* Title */}
            <h3 className="font-heading font-extrabold text-base tracking-tight text-zinc-100 group-hover/card:text-rose-400 transition-colors uppercase leading-snug line-clamp-2 pr-16">
              {thread.title}
            </h3>

            {/* Optional Content Preview */}
            {thread.content && (
              <p className="text-xs font-light leading-relaxed text-zinc-400/85 line-clamp-2 font-body italic">
                "{thread.content}"
              </p>
            )}

            {/* Badges & Actions footer */}
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-zinc-900 flex-nowrap">
              {/* Left: Dynamic Flair Badge */}
              {flair ? (
                <span
                  style={{
                    borderColor: `${flairColor}35`,
                    color: flairColor,
                    backgroundColor: `${flairColor}08`
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[9px] font-black uppercase tracking-widest max-w-[100px] truncate"
                >
                  <Tag size={10} className="shrink-0" />
                  <span className="truncate">{flair.name}</span>
                </span>
              ) : (
                <div /> // Spacer
              )}

              {/* Right: Metrics Column */}
              <div className="flex items-center gap-2 ml-auto text-zinc-500 font-mono text-[11px] select-none shrink-0 flex-nowrap">
                {/* Upvote / Downvote system */}
                <div
                  className="flex items-center gap-0.5 bg-zinc-900/60 border border-zinc-800/80 rounded-xl px-1 py-0.5 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleVote("up"); }}
                    className={`p-1 rounded-lg transition-all active:scale-75 cursor-pointer
                      ${upvoted
                        ? "text-rose-500 bg-rose-500/10"
                        : "text-zinc-500 hover:text-rose-400 hover:bg-rose-500/5"}`}
                    title="Upvote"
                  >
                    <ArrowUp size={11} className={upvoted ? "stroke-[3px]" : ""} />
                  </button>
                  <span className={`px-1 font-bold font-mono text-[10px] text-center min-w-[12px]
                    ${upvoted ? "text-rose-500" : downvoted ? "text-blue-500" : "text-zinc-400"}`}>
                    {score}
                  </span>
                  <button
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleVote("down"); }}
                    className={`p-1 rounded-lg transition-all active:scale-75 cursor-pointer
                      ${downvoted
                        ? "text-blue-500 bg-blue-500/10"
                        : "text-zinc-500 hover:text-blue-400 hover:bg-blue-500/5"}`}
                    title="Downvote"
                  >
                    <ArrowDown size={11} className={downvoted ? "stroke-[3px]" : ""} />
                  </button>
                </div>

                {/* Replies count */}
                <div className="flex items-center gap-1 px-1.5 py-1 shrink-0">
                  <MessageSquare size={12} />
                  <span>{thread.repliesCount ?? 0}</span>
                </div>

                {/* Views count - hidden on mobile */}
                <div className="hidden sm:flex items-center gap-1 px-1.5 py-1 shrink-0">
                  <Eye size={12} />
                  <span>{thread.viewCount ?? 0}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ConfirmModal lives outside the Link to prevent nested interactive elements */}
      {isAdmin && onDelete && (
        <ConfirmModal
          isOpen={isConfirmOpen}
          title="Delete Thread"
          message={`Are you sure you want to soft-delete the thread "${thread.title}"?`}
          confirmLabel="Delete"
          onConfirm={() => {
            setIsConfirmOpen(false);
            onDelete(thread.$id);
          }}
          onCancel={() => setIsConfirmOpen(false)}
        />
      )}
    </>
  );
}

export default ThreadCard;
