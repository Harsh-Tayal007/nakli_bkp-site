import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useThreadVotes } from "@/hooks/forum/useThreadVotes";
import { 
  ArrowUp, ArrowDown, MessageSquare, Eye, Pin, Lock, User, Calendar, Tag, Bookmark
} from "lucide-react";
import ConfirmModal from "./ConfirmModal";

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
  onDelete = null
}) {
  const { score, upvoted, downvoted, handleVote } = useThreadVotes(thread.$id, currentUserId, thread.upvotes || 0);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const formattedDate = new Date(thread.$createdAt).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });

  const username = authorProfile?.username || "unknown";
  const avatarUrl = authorProfile?.avatar_url || "";
  const initial = username.charAt(0).toUpperCase();

  const isPinned = thread.isPinned === true;
  const isLocked = thread.isLocked === true;
  const flairColor = flair?.color || "#71717a";

  return (
    <>
      <Link
        to={`/forum/${thread.$id}`}
        className={`relative overflow-hidden rounded-2xl border transition-all duration-200 group/card bg-zinc-950/60 block
          ${isPinned 
            ? "border-amber-500/25 bg-gradient-to-br from-zinc-950/80 to-amber-500/5 shadow-[0_0_15px_rgba(232,184,75,0.06)]" 
            : "border-zinc-800/80 hover:border-rose-500/20 hover:bg-zinc-950/80"}`}
      >
        {/* Background radial glow on card hover */}
        <div className="absolute inset-0 bg-radial-gradient from-rose-500/3 via-transparent to-transparent opacity-0 group-hover/card:opacity-100 transition-opacity duration-300 pointer-events-none" />

        <div className="p-5 flex gap-4">
          {/* User avatar Column */}
          <Link 
            to={`/profile/${username}`}
            onClick={(e) => e.stopPropagation()}
            className="shrink-0 w-9 h-9 rounded-full overflow-hidden border border-zinc-800 bg-zinc-900/80 flex items-center justify-center text-sm font-bold text-rose-500 select-none hover:opacity-85"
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
            <div className="flex items-center gap-2 flex-wrap text-[10px] font-mono text-zinc-500 tracking-wider">
              <Link 
                to={`/profile/${username}`}
                onClick={(e) => e.stopPropagation()}
                className="font-semibold text-rose-400 hover:text-rose-300 hover:underline transition-colors"
              >
                @{username}
              </Link>
              <span>·</span>
              <div className="flex items-center gap-1">
                <Calendar size={10} />
                <span>{formattedDate}</span>
              </div>
              {isPinned && (
                <span className="flex items-center gap-0.5 px-2 py-0.5 rounded-full border border-amber-500/20 bg-amber-500/8 text-amber-500 font-bold uppercase text-[9px] tracking-widest">
                  <Pin size={8} /> Pinned
                </span>
              )}
              {isLocked && (
                <span className="flex items-center gap-0.5 px-2 py-0.5 rounded-full border border-zinc-700 bg-zinc-800 text-zinc-400 font-bold uppercase text-[9px] tracking-widest">
                  <Lock size={8} /> Locked
                </span>
              )}
            </div>

            {/* Title */}
            <h3 className="font-heading font-extrabold text-base tracking-tight text-zinc-100 group-hover/card:text-rose-400 transition-colors uppercase leading-snug line-clamp-2">
              {thread.title}
            </h3>

            {/* Optional Content Preview */}
            {thread.content && (
              <p className="text-xs font-light leading-relaxed text-zinc-400/85 line-clamp-2 font-body italic">
                "{thread.content}"
              </p>
            )}

            {/* Badges & Actions footer */}
            <div className="flex items-center justify-between gap-4 pt-2 border-t border-zinc-900 flex-wrap">
              {/* Left: Dynamic Flair Badge */}
              {flair ? (
                <span 
                  style={{
                    borderColor: `${flairColor}35`,
                    color: flairColor,
                    backgroundColor: `${flairColor}08`
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[9px] font-black uppercase tracking-widest"
                >
                  <Tag size={10} />
                  {flair.name}
                </span>
              ) : (
                <div /> // Spacer
              )}

              {/* Right: Metrics Row */}
              <div className="flex items-center gap-3.5 text-zinc-500 font-mono text-[11px] select-none">
                {/* Upvote / Downvote system */}
                <div
                  className="flex items-center gap-1 bg-zinc-900/60 border border-zinc-800/80 rounded-xl px-1.5 py-0.5"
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
                    <ArrowUp size={13} className={upvoted ? "stroke-[3px]" : ""} />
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
                    <ArrowDown size={13} className={downvoted ? "stroke-[3px]" : ""} />
                  </button>
                </div>
                {/* Replies count */}
                <div className="flex items-center gap-1 px-1.5 py-1">
                  <MessageSquare size={13} />
                  <span>{thread.repliesCount ?? 0}</span>
                </div>

                {/* Views count */}
                <div className="flex items-center gap-1 px-1.5 py-1">
                  <Eye size={13} />
                  <span>{thread.viewCount ?? 0}</span>
                </div>

                {/* Bookmark save */}
                {onBookmarkToggle && (
                  <button 
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); onBookmarkToggle(thread); }}
                    className={`p-1 rounded-lg border transition-colors cursor-pointer active:scale-[0.8]
                      ${isBookmarked 
                        ? "text-amber-500 border-amber-500/25 bg-amber-500/10" 
                        : "border-transparent hover:text-zinc-300 hover:bg-zinc-800"}`}
                    title={isBookmarked ? "Remove Bookmark" : "Save Discussion"}
                  >
                    <Bookmark size={13} className={isBookmarked ? "fill-amber-500" : ""} />
                  </button>
                )}

                {/* Admin Soft-Delete */}
                {isAdmin && onDelete && (
                  <button
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); setIsConfirmOpen(true); }}
                    className="p-1 rounded-lg hover:text-red-400 hover:bg-red-500/10 transition-colors text-red-500/60 font-semibold text-xs border border-transparent cursor-pointer"
                    title="Admin Delete Thread"
                  >
                    delete
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </Link>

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
