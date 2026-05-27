import React, { useState, useEffect, useMemo, useRef } from "react";
import { useParams, useSearchParams, Link, useNavigate } from "react-router-dom";
import { useAuthStore } from "@/store/useAuthStore";
import { fetchThreadById, incrementViewCount, deleteThread } from "@/services/forum/threadService";
import { useThreadVotes } from "@/hooks/forum/useThreadVotes";
import { useFlairs } from "@/hooks/forum/useFlairs";
import { useBookmarks } from "@/hooks/forum/useBookmarks";
import { RepliesProvider, RepliesSection, ConfirmModal, ReportModal } from "@/components/forum";
import {
  ArrowLeft, ArrowUp, ArrowDown, MessageSquare, Eye,
  Pin, Lock, Calendar, Tag, Bookmark, ShieldAlert, Trash2, Share2, Flag, MoreHorizontal
} from "lucide-react";
import { useToast } from "@/context/ToastContext";
import { databases } from "@/lib/appwrite";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";

export function ThreadDetail() {
  const { threadId } = useParams();
  const [searchParams] = useSearchParams();
  const focusReplyId = searchParams.get("focus");

  const { user, profile } = useAuthStore();
  const navigate = useNavigate();

  const [thread, setThread] = useState(null);
  const [authorProfile, setAuthorProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const { flairs } = useFlairs();
  const flair = useMemo(() => {
    if (!thread || !thread.flairId) return null;
    return flairs.find(f => f.$id === thread.flairId);
  }, [thread, flairs]);

  const flairColor = flair?.color || "#71717a";

  useEffect(() => {
    if (!threadId) return;

    const loadThreadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const doc = await fetchThreadById(threadId);
        setThread(doc);

        try {
          const userDoc = await databases.getDocument(DATABASE_ID, "users", doc.authorId);
          setAuthorProfile(userDoc);
        } catch (uErr) {
          console.warn("[ThreadDetail] Failed to load thread author profile:", uErr);
        }

        if (user?.$id) {
          incrementViewCount(threadId, user.$id);
        }
      } catch (err) {
        setError(err.message || "Failed to load thread details.");
      } finally {
        setLoading(false);
      }
    };

    loadThreadData();
  }, [threadId, user]);

  const { score, upvoted, downvoted, handleVote } = useThreadVotes(
    threadId,
    user?.$id,
    thread?.upvotes || 0,
    thread?.authorId ?? null
  );

  const { isBookmarked, toggle: handleBookmarkToggle } = useBookmarks(user?.$id);

  const { showSuccess, showError } = useToast();
  const handleShare = () => {
    const link = `${window.location.origin}/forum/${threadId}`;
    navigator.clipboard.writeText(link);
    showSuccess("Discussion link copied to clipboard!");
  };

  // State & Ref for unified options menu
  const [showMenu, setShowMenu] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const menuButtonRef = useRef(null);

  const handleMenuToggle = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!showMenu && menuButtonRef.current) {
      const rect = menuButtonRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpward(spaceBelow < 180);
    }
    setShowMenu(!showMenu);
  };

  const handleProfilePinToggle = async () => {
    if (!profile || user?.$id !== thread?.authorId) return;
    
    const isCurrentlyPinned = profile.pinned_thread_id === threadId;
    const newPinnedId = isCurrentlyPinned ? "" : threadId;
    
    try {
      const COLLECTION_ID = import.meta.env.VITE_APPWRITE_COLLECTION_USERS || "users";
      await databases.updateDocument(DATABASE_ID, COLLECTION_ID, profile.$id, {
        pinned_thread_id: newPinnedId
      });
      
      // Update global auth store state
      const { setProfile } = useAuthStore.getState();
      const updatedProfile = { ...profile, pinned_thread_id: newPinnedId };
      setProfile(updatedProfile);
      
      showSuccess(isCurrentlyPinned ? "Post unpinned from profile." : "Post pinned to profile!");
    } catch (err) {
      console.error(err);
      showError("Failed to update pinned post.");
    }
  };

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);
  const isAdmin = user && (user.labels?.includes("admin") || profile?.role === "super_admin" || profile?.role === "admin");
  const handleAdminDelete = () => {
    setDeleteConfirmOpen(true);
  };

  const executeAdminDelete = async () => {
    setDeleteConfirmOpen(false);
    try {
      await deleteThread(threadId);
      navigate("/forum");
    } catch (err) {
      showError("Failed to delete thread: " + err.message);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center text-rose-500">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-rose-500 border-t-transparent animate-spin" />
          <span className="text-xs font-mono font-bold tracking-widest uppercase">Loading discussion…</span>
        </div>
      </div>
    );
  }

  if (error || !thread) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-3xl border border-zinc-900 bg-zinc-950/40 p-8 text-center space-y-4">
          <div className="flex justify-center text-rose-500">
            <ShieldAlert size={40} className="animate-bounce" />
          </div>
          <h2 className="font-heading font-black text-xl text-white uppercase tracking-wider">Discussion unavailable</h2>
          <p className="text-xs font-light text-zinc-400 font-body">
            {error || "This thread could not be retrieved, or it was soft-deleted by moderation."}
          </p>
          <Link
            to="/forum"
            className="inline-flex items-center gap-1 text-xs font-bold text-rose-500 hover:text-rose-400 font-mono uppercase tracking-wider hover:underline"
          >
            <ArrowLeft size={12} /> Return to Discussions
          </Link>
        </div>
      </div>
    );
  }

  const username = authorProfile?.username || "unknown";
  const avatarUrl = authorProfile?.avatar_url || "";
  const initial = username.charAt(0).toUpperCase();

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

  const formattedDate = getRelativeTime(thread.$createdAt);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-body relative overflow-hidden pb-20">
      {/* Visual background glow */}
      <div className="absolute top-0 right-1/4 w-[400px] h-[400px] bg-rose-500/5 rounded-full blur-[100px] pointer-events-none select-none" />

      {/* Main Container */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 space-y-6 relative z-10">

        {/* Breadcrumb */}
        <div className="flex items-center justify-between text-xs font-mono select-none">
          <Link
            to="/forum"
            className="flex items-center gap-1.5 text-zinc-500 hover:text-rose-400 transition-colors uppercase tracking-wider font-bold"
          >
            <ArrowLeft size={13} />
            <span>Go Back</span>
          </Link>
          <div className="text-zinc-600 font-light truncate max-w-[200px] sm:max-w-none">
            Forum {flair && ` / ${flair.name}`} / <span className="text-zinc-500 font-normal">{thread.title}</span>
          </div>
        </div>

        {/* Thread OP Header Card */}
        <div className="relative overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-950/60 shadow-xl group/card hover:bg-zinc-950/80 transition-all duration-200">
          {/* Radial glow on hover */}
          <div className="absolute inset-0 bg-radial-gradient from-rose-500/3 via-transparent to-transparent opacity-0 group-hover/card:opacity-100 transition-opacity duration-300 pointer-events-none select-none" />

          {/* Card body */}
          <div className="p-5 sm:p-7 space-y-5 relative z-10">

            {/* ── Row 1: Title + Action Buttons ── */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">

              {/* Title block */}
              <div className="flex-1 min-w-0 space-y-2.5">
                <h1 className="font-heading font-extrabold text-xl sm:text-2xl tracking-tight text-white uppercase leading-snug break-words">
                  {thread.title}
                </h1>

                {/* Badges */}
                <div className="flex flex-wrap gap-1.5 select-none items-center">
                  {flair && (
                    <span
                      style={{
                        borderColor: `${flairColor}35`,
                        color: flairColor,
                        backgroundColor: `${flairColor}08`
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-widest"
                    >
                      <Tag size={8} />
                      {flair.name}
                    </span>
                  )}
                  {thread.isPinned && (
                    <span className="flex items-center gap-0.5 px-2.5 py-0.5 rounded-full border border-amber-500/25 bg-amber-500/8 text-amber-500 font-extrabold uppercase text-[9px] tracking-widest">
                      <Pin size={8} className="fill-amber-500" /> Pinned
                    </span>
                  )}
                  {thread.isLocked && (
                    <span className="flex items-center gap-0.5 px-2.5 py-0.5 rounded-full border border-zinc-700 bg-zinc-800 text-zinc-400 font-extrabold uppercase text-[9px] tracking-widest">
                      <Lock size={8} /> Locked
                    </span>
                  )}
                  
                  {/* Green Profile Pin - Stickied Post hover alert popup */}
                  {(authorProfile?.pinned_thread_id === thread.$id || (profile?.user_id === thread.authorId && profile?.pinned_thread_id === thread.$id)) && (
                    <div 
                      className="text-emerald-500 p-1 cursor-help hover:scale-105 transition-transform"
                      title="Stickied post"
                    >
                      <Pin size={13} className="fill-emerald-500 rotate-45" />
                    </div>
                  )}
                </div>
              </div>

              {/* ── Share + Options buttons ── always on same row, right-aligned */}
              <div className="flex items-center gap-2 shrink-0 self-start sm:pt-1 relative">
                {/* Share Button — uses Share2 icon for a proper share arrow */}
                <button
                  onClick={handleShare}
                  className="flex items-center gap-1.5 h-8 px-3.5 rounded-full border border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 hover:bg-zinc-800/70 text-[10px] font-mono font-bold uppercase tracking-wider transition-all duration-150 cursor-pointer active:scale-95 select-none"
                  title="Share this discussion"
                >
                  <Share2 size={11} className="text-rose-500" />
                  <span>Share</span>
                </button>

                {/* Three-dots options button */}
                <button
                  ref={menuButtonRef}
                  onClick={handleMenuToggle}
                  className="flex items-center justify-center w-8 h-8 rounded-full border border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 hover:bg-zinc-800/70 transition-colors cursor-pointer select-none"
                  title="Options"
                >
                  <MoreHorizontal size={14} />
                </button>

                {/* Options Dropdown Menu */}
                {showMenu && (
                  <>
                    <div 
                      className="fixed inset-0 z-40 cursor-default" 
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShowMenu(false); }} 
                    />
                    
                    <div 
                      className={`absolute right-0 w-48 bg-zinc-950 border border-zinc-800 rounded-xl py-1.5 shadow-2xl z-50 flex flex-col font-sans text-xs text-zinc-300
                        ${openUpward ? "bottom-9 mb-1" : "top-9 mt-1"}`}
                      onClick={(e) => { e.stopPropagation(); }}
                    >
                      {/* Save / Unsave (Bookmark) option */}
                      <button
                        onClick={(e) => { 
                          e.preventDefault(); 
                          e.stopPropagation(); 
                          setShowMenu(false); 
                          handleBookmarkToggle(thread); 
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-zinc-900 hover:text-white flex items-center gap-2 transition-colors cursor-pointer font-medium"
                      >
                        <Bookmark size={12} className={isBookmarked(threadId) ? "text-amber-500 fill-amber-500" : "text-zinc-500"} />
                        {isBookmarked(threadId) ? "Remove Bookmark" : "Save Discussion"}
                      </button>

                      {/* Pin/Unpin on profile option - only for author */}
                      {user && user.$id === thread.authorId && profile && (
                        <button
                          onClick={(e) => { 
                            e.preventDefault(); 
                            e.stopPropagation(); 
                            setShowMenu(false); 
                            handleProfilePinToggle(); 
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-zinc-900 hover:text-white flex items-center gap-2 transition-colors cursor-pointer font-semibold border-t border-zinc-900"
                        >
                          <Pin size={12} className={profile.pinned_thread_id === threadId ? "text-emerald-500 fill-emerald-500" : "text-zinc-500"} />
                          {profile.pinned_thread_id === threadId ? "Unpin From Profile" : "Pin to Profile"}
                        </button>
                      )}

                      {/* Report option - only for non-authors */}
                      {user && thread.authorId !== user.$id && (
                        <button
                          onClick={(e) => { 
                            e.preventDefault(); 
                            e.stopPropagation(); 
                            setShowMenu(false); 
                            setReportTarget({
                              targetType: "thread",
                              targetId: threadId,
                              targetAuthorId: thread.authorId,
                              targetAuthorUsername: username,
                              contentPreview: thread.title,
                            });
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-zinc-900 hover:text-rose-400 flex items-center gap-2 transition-colors cursor-pointer font-medium border-t border-zinc-900"
                        >
                          <Flag size={12} className="text-zinc-500" />
                          <span>Report Discussion</span>
                        </button>
                      )}

                      {/* Delete option - only for Admin */}
                      {isAdmin && (
                        <button
                          onClick={(e) => { 
                            e.preventDefault(); 
                            e.stopPropagation(); 
                            setShowMenu(false); 
                            handleAdminDelete(); 
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-zinc-900 hover:text-red-400 text-red-500/80 flex items-center gap-2 transition-colors cursor-pointer font-semibold border-t border-zinc-900"
                        >
                          <Trash2 size={12} />
                          <span>Delete Discussion</span>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* ── Row 2: Author profile row ── */}
            <div className="flex items-center gap-2">
              <Link
                to={`/profile/${username}`}
                className="w-7 h-7 rounded-full overflow-hidden border border-zinc-800 bg-zinc-900 flex items-center justify-center font-bold text-rose-500 hover:opacity-80 transition-opacity shrink-0"
              >
                {avatarUrl ? (
                  <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-[10px]">{initial}</span>
                )}
              </Link>
              <div className="flex items-center gap-2 text-xs text-zinc-400 min-w-0">
                <Link
                  to={`/profile/${username}`}
                  className="font-bold text-zinc-200 hover:text-rose-400 transition-colors truncate"
                >
                  @{username}
                </Link>
                <span className="text-zinc-700 shrink-0">·</span>
                <span className="text-[10px] text-zinc-500 font-mono font-medium shrink-0">{formattedDate}</span>
              </div>
            </div>

            {/* ── Body content ── */}
            {thread.content && (
              <div className="pt-1 border-t border-zinc-900/60">
                <p className="text-sm font-light leading-relaxed text-zinc-300 font-body whitespace-pre-wrap">
                  {thread.content}
                </p>
              </div>
            )}

            {/* ── Metrics footer ── */}
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-zinc-900/60 flex-wrap">
              <div className="flex items-center gap-3 text-zinc-500 font-mono text-[10px] select-none">

                {/* Vote row */}
                <div className="flex items-center gap-0.5 bg-zinc-900/70 border border-zinc-800/80 rounded-xl px-1.5 py-0.5">
                  <button
                    onClick={(e) => { e.preventDefault(); handleVote("up"); }}
                    className={`p-1 rounded-lg transition-all active:scale-75 cursor-pointer
                      ${upvoted
                        ? "text-rose-500 bg-rose-500/10"
                        : "text-zinc-500 hover:text-rose-400 hover:bg-rose-500/5"}`}
                    title="Upvote"
                  >
                    <ArrowUp size={13} className={upvoted ? "stroke-[3px]" : ""} />
                  </button>
                  <span className={`px-1 font-bold font-mono text-[10px] text-center min-w-[16px]
                    ${upvoted ? "text-rose-500" : downvoted ? "text-blue-400" : "text-zinc-400"}`}>
                    {score}
                  </span>
                  <button
                    onClick={(e) => { e.preventDefault(); handleVote("down"); }}
                    className={`p-1 rounded-lg transition-all active:scale-75 cursor-pointer
                      ${downvoted
                        ? "text-blue-400 bg-blue-500/10"
                        : "text-zinc-500 hover:text-blue-400 hover:bg-blue-500/5"}`}
                    title="Downvote"
                  >
                    <ArrowDown size={13} className={downvoted ? "stroke-[3px]" : ""} />
                  </button>
                </div>

                {/* Reply count */}
                <div className="flex items-center gap-1.5 px-1 py-1">
                  <MessageSquare size={13} />
                  <span>{thread.repliesCount ?? 0}</span>
                </div>

                {/* View count */}
                <div className="flex items-center gap-1.5 px-1 py-1">
                  <Eye size={13} />
                  <span>{thread.viewCount ?? 0}</span>
                </div>
              </div>

              {/* Admin Delete */}
              {isAdmin && (
                <button
                  onClick={handleAdminDelete}
                  className="flex items-center gap-1.5 h-7 px-3 rounded-full border border-transparent bg-red-950/30 text-red-500/70 hover:text-red-400 hover:bg-red-950/50 transition-all duration-150 text-[10px] font-mono font-bold uppercase tracking-wider cursor-pointer"
                  title="Admin Delete Thread"
                >
                  <Trash2 size={11} />
                  <span>Delete</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Locked banner */}
        {thread.isLocked && (
          <div className="rounded-2xl border border-zinc-800/85 bg-zinc-950/50 p-4 flex gap-3 items-center select-none shadow-md">
            <Lock size={16} className="text-zinc-500 shrink-0 animate-pulse" />
            <div className="text-[11px] font-mono tracking-wide text-zinc-400 uppercase leading-none">
              This discussion has been locked by moderation. New replies are disabled.
            </div>
          </div>
        )}

        {/* Comments Tree */}
        <div className="space-y-4">
          <RepliesProvider threadId={threadId} currentUserId={user?.$id} focusReplyId={focusReplyId}>
            <RepliesSection
              threadAuthor={thread.authorId}
              focusReplyId={focusReplyId}
              currentUser={{
                ...user,
                activeBan: thread.isLocked
                  ? { banType: "temporary", reason: "discussion is locked" }
                  : user?.activeBan
              }}
            />
          </RepliesProvider>
        </div>
      </div>

      <ConfirmModal
        isOpen={deleteConfirmOpen}
        title="Delete Discussion"
        message={`Are you sure you want to delete "${thread?.title}"? This will soft-delete the discussion thread for all users.`}
        confirmLabel="Delete Thread"
        onConfirm={executeAdminDelete}
        onCancel={() => setDeleteConfirmOpen(false)}
      />

      <ReportModal
        isOpen={!!reportTarget}
        onClose={() => setReportTarget(null)}
        target={reportTarget}
      />
    </div>
  );
}

export default ThreadDetail;