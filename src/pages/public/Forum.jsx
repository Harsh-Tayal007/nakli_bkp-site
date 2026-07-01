import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useAuthStore } from "@/store/useAuthStore";
import { useThreads } from "@/hooks/forum/useThreads";
import { useFlairs } from "@/hooks/forum/useFlairs";
import { useBookmarks } from "@/hooks/forum/useBookmarks";
import { useThreadVotes } from "@/hooks/forum/useThreadVotes";
import { useToast } from "@/context/ToastContext";
import ConfirmModal from "@/components/forum/ConfirmModal";
import { createThread } from "@/services/forum/threadService";
import { getSiteUrl } from "@/utils/url";
import {
  Plus, Search, MessageSquare, Sparkles, Loader2,
  Tag, ChevronDown, X, Check, LayoutList, Pin,
  ArrowUp, ArrowDown, Eye, Bookmark, Share2, MoreHorizontal, Copy
} from "lucide-react";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { getCache, setCache, cacheKey } from "@/lib/queryCache";
import { AnimatePresence, motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";

/* ─── ForumFilterBar ─────────────────────────────────────────── */
function ForumFilterBar({ flairs, activeFlair, onFlairChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);

  useEffect(() => {
    const h = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, []);

  const selected = flairs.find(f => f.$id === activeFlair) ?? null;
  const color = selected?.color || "#ef4444";

  return (
    <div className="flex items-center gap-2 select-none shrink-0">
      {/* All pill */}
      <button
        onClick={() => onFlairChange(null)}
        className={`flex items-center gap-1.5 h-8 px-3 rounded-lg border text-[10px] font-black
          uppercase tracking-wider transition-all duration-150 cursor-pointer shrink-0 active:scale-95
          ${!activeFlair
            ? "bg-rose-500 border-rose-500/80 text-white shadow-sm shadow-rose-500/25"
            : "border-zinc-800 bg-zinc-900/40 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700 hover:bg-zinc-800/60"
          }`}
      >
        <LayoutList size={10} />
        <span>All</span>
      </button>

      {/* Flair dropdown */}
      <div ref={ref} className="relative">
        <button
          onClick={() => setOpen(v => !v)}
          className={`flex items-center gap-1.5 h-8 pl-2.5 pr-2 rounded-lg border text-[10px] font-black
            uppercase tracking-wider transition-all duration-150 cursor-pointer active:scale-95
            max-w-[160px] sm:max-w-[200px]
            ${selected
              ? "text-white"
              : "border-zinc-800 bg-zinc-900/40 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700 hover:bg-zinc-800/60"
            }`}
          style={selected ? { backgroundColor: `${color}15`, borderColor: `${color}40`, color } : {}}
        >
          <Tag size={9} style={selected ? { color } : {}} className={!selected ? "text-zinc-500" : ""} />
          <span className="truncate leading-none">{selected ? `#\u00a0${selected.name}` : "Tags"}</span>
          {selected ? (
            <span
              role="button" tabIndex={0}
              onClick={(e) => { e.stopPropagation(); onFlairChange(null); setOpen(false); }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); onFlairChange(null); } }}
              className="ml-0.5 p-0.5 rounded hover:bg-black/20 transition-colors cursor-pointer"
            >
              <X size={9} />
            </span>
          ) : (
            <ChevronDown size={10} className={`ml-0.5 shrink-0 transition-transform duration-200 text-zinc-500 ${open ? "rotate-180" : ""}`} />
          )}
        </button>

        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: -5, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -5, scale: 0.97 }}
              transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
              className="absolute top-full left-0 mt-1.5 w-52 z-[200] rounded-xl
                         border border-zinc-800 bg-zinc-950 shadow-2xl overflow-hidden origin-top-left"
            >
              <div className="px-3 pt-2.5 pb-1.5 border-b border-zinc-900">
                <p className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Filter by tag</p>
              </div>
              <div className="py-1 max-h-64 overflow-y-auto">
                <button
                  onClick={() => { onFlairChange(null); setOpen(false); }}
                  className={`flex items-center gap-2.5 w-full px-3 py-2 text-xs text-left cursor-pointer transition-colors
                    ${!activeFlair ? "text-rose-400 bg-rose-500/8 font-bold" : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/50 font-semibold"}`}
                >
                  <LayoutList size={12} className={!activeFlair ? "text-rose-500" : "text-zinc-600"} />
                  <span className="flex-1">All discussions</span>
                  {!activeFlair && <Check size={11} className="text-rose-500 shrink-0" />}
                </button>
                {flairs.length > 0 && <div className="mx-3 my-0.5 h-px bg-zinc-900" />}
                {flairs.length === 0
                  ? <p className="px-3 py-3 text-[10px] text-zinc-600 text-center">No tags yet</p>
                  : flairs.map((flair) => {
                    const isActive = activeFlair === flair.$id;
                    const c = flair.color || "#71717a";
                    return (
                      <button
                        key={flair.$id}
                        onClick={() => { onFlairChange(flair.$id); setOpen(false); }}
                        className={`flex items-center gap-2.5 w-full px-3 py-2 text-xs text-left cursor-pointer transition-colors font-semibold
                            ${isActive ? "bg-zinc-900/60" : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/40"}`}
                        style={isActive ? { color: c } : {}}
                      >
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c }} />
                        <span className="flex-1 truncate">{flair.name}</span>
                        {isActive && <Check size={11} className="shrink-0" style={{ color: c }} />}
                      </button>
                    );
                  })
                }
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ─── FlairPicker — inside create modal ─────────────────────── */
function FlairPicker({ flairs, value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", h, true);
    return () => document.removeEventListener("mousedown", h, true);
  }, [open]);

  useEffect(() => {
    const h = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, []);

  const selected = flairs.find(f => f.$id === value) ?? null;
  const color = selected?.color || "#71717a";

  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className={`flex items-center gap-2 h-8 pl-3 pr-2.5 rounded-lg border text-xs font-bold
          uppercase tracking-wide transition-all duration-150 cursor-pointer active:scale-95
          ${selected
            ? "text-white"
            : "border-zinc-700 bg-zinc-800/60 text-zinc-400 hover:text-zinc-200 hover:border-zinc-600"
          }`}
        style={selected ? { backgroundColor: `${color}18`, borderColor: `${color}50`, color } : {}}
      >
        <Tag size={11} style={selected ? { color } : { color: "#71717a" }} />
        <span>{selected ? selected.name : "Add tag"}</span>
        {selected ? (
          <span
            role="button"
            onClick={(e) => { e.stopPropagation(); onChange(null); setOpen(false); }}
            className="ml-0.5 p-0.5 rounded hover:bg-black/20 transition-colors"
          >
            <X size={10} />
          </span>
        ) : (
          <ChevronDown size={11} className={`ml-0.5 text-zinc-500 transition-transform duration-150 ${open ? "rotate-180" : ""}`} />
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.96 }}
            transition={{ duration: 0.13, ease: [0.16, 1, 0.3, 1] }}
            className="absolute bottom-full left-0 mb-1.5 w-52 z-[600] rounded-xl
                       border border-zinc-700 bg-zinc-900 shadow-2xl overflow-hidden origin-bottom-left"
          >
            <div className="px-3 pt-2.5 pb-1.5 border-b border-zinc-800">
              <p className="text-[9px] font-black uppercase tracking-widest text-zinc-500">Choose a tag</p>
            </div>
            <div className="py-1 max-h-56 overflow-y-auto">
              <button
                type="button"
                onClick={() => { onChange(null); setOpen(false); }}
                className={`flex items-center gap-2.5 w-full px-3 py-2 text-xs text-left transition-colors font-semibold
                  ${!value ? "text-rose-400 bg-rose-500/8" : "text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800/60"}`}
              >
                <X size={11} className={!value ? "text-rose-500" : "text-zinc-600"} />
                <span className="flex-1">No tag</span>
                {!value && <Check size={11} className="text-rose-500 shrink-0" />}
              </button>
              {flairs.length > 0 && <div className="mx-3 my-0.5 h-px bg-zinc-800" />}
              {flairs.length === 0
                ? <p className="px-3 py-3 text-[10px] text-zinc-600 text-center">No tags available yet</p>
                : flairs.map((flair) => {
                  const isActive = value === flair.$id;
                  const c = flair.color || "#71717a";
                  return (
                    <button
                      key={flair.$id}
                      type="button"
                      onClick={() => { onChange(flair.$id); setOpen(false); }}
                      className={`flex items-center gap-2.5 w-full px-3 py-2.5 text-xs text-left transition-colors font-semibold
                          ${isActive ? "bg-zinc-800/70" : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40"}`}
                      style={isActive ? { color: c } : {}}
                    >
                      <span className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-white/10" style={{ backgroundColor: c }} />
                      <span className="flex-1 truncate">{flair.name}</span>
                      {flair.description && (
                        <span className="text-[10px] text-zinc-600 truncate max-w-[80px]">{flair.description}</span>
                      )}
                      {isActive && <Check size={11} className="shrink-0 ml-1" style={{ color: c }} />}
                    </button>
                  );
                })
              }
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─── InlineCreateModal ──────────────────────────────────────── */
function InlineCreateModal({ open, onClose, currentUserId, flairs, onSuccess }) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selectedFlair, setFlair] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const titleRef = useRef(null);

  useEffect(() => {
    if (open) {
      setTitle(""); setContent(""); setFlair(null); setError("");
      setTimeout(() => titleRef.current?.focus(), 80);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const h = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [open, onClose]);

  const handleSubmit = async () => {
    if (!title.trim()) { setError("Title is required."); return; }
    setSaving(true); setError("");
    try {
      await createThread({
        title: title.trim(),
        content: content.trim() || null,
        flairId: selectedFlair || null,
        authorId: currentUserId,
      });
      onSuccess?.();
    } catch (e) {
      setError(e.message || "Failed to post. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="modal-bg"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[500] flex items-end sm:items-center justify-center p-0 sm:p-4"
          style={{ background: "rgba(0,0,0,0.75)", backdropFilter: "blur(6px)" }}
          onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
          <motion.div
            key="modal-panel"
            initial={{ opacity: 0, y: 40, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="w-full sm:max-w-xl bg-zinc-950 border border-zinc-800
                       sm:rounded-2xl rounded-t-2xl shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-900">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center">
                  <MessageSquare size={13} className="text-rose-500" />
                </div>
                <p className="text-sm font-extrabold text-zinc-100 uppercase tracking-wide">New Discussion</p>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-zinc-600 hover:text-zinc-300 hover:bg-zinc-800 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {/* Title */}
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 mb-1.5 block">
                  Title <span className="text-rose-500">*</span>
                </label>
                <input
                  ref={titleRef}
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) handleSubmit(); }}
                  maxLength={200}
                  placeholder="What's on your mind?"
                  className="w-full h-10 px-3.5 text-sm rounded-xl border border-zinc-800 bg-zinc-900/60
                             text-zinc-100 placeholder:text-zinc-600
                             focus:outline-none focus:border-rose-500/50 focus:bg-zinc-900 transition-all"
                />
                <div className="flex justify-end mt-1">
                  <span className={`text-[10px] font-mono ${title.length > 180 ? "text-amber-400" : "text-zinc-700"}`}>
                    {title.length}/200
                  </span>
                </div>
              </div>

              {/* Content */}
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 mb-1.5 block">
                  Content <span className="text-zinc-600">(optional)</span>
                </label>
                <textarea
                  value={content}
                  onChange={e => setContent(e.target.value)}
                  rows={5}
                  placeholder="Share more details, context, or just leave it as a question…"
                  className="w-full px-3.5 py-3 text-sm rounded-xl border border-zinc-800 bg-zinc-900/60
                             text-zinc-100 placeholder:text-zinc-600 resize-none
                             focus:outline-none focus:border-rose-500/50 focus:bg-zinc-900 transition-all"
                />
              </div>

              {/* Flair picker */}
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 mb-1.5 block">
                  Tag <span className="text-zinc-600">(optional)</span>
                </label>
                <FlairPicker flairs={flairs} value={selectedFlair} onChange={setFlair} />
                {selectedFlair && (() => {
                  const f = flairs.find(x => x.$id === selectedFlair);
                  return f?.description
                    ? <p className="mt-1.5 text-[11px] text-zinc-600 pl-0.5">{f.description}</p>
                    : null;
                })()}
              </div>

              {/* Error */}
              {error && (
                <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-4 border-t border-zinc-900 flex items-center justify-between gap-3">
              <p className="text-[10px] text-zinc-600 font-mono hidden sm:block">Be respectful · No spam</p>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  onClick={onClose}
                  className="h-9 px-4 text-xs font-bold text-zinc-400 border border-zinc-800 rounded-xl
                             hover:bg-zinc-800/60 hover:text-zinc-200 transition-colors uppercase tracking-wide"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={saving || !title.trim()}
                  className="h-9 px-5 text-xs font-extrabold uppercase tracking-widest
                             bg-rose-600 hover:bg-rose-500 text-white rounded-xl
                             border border-rose-500/30
                             shadow-[0_0_16px_rgba(225,29,72,0.25)]
                             disabled:opacity-40 disabled:cursor-not-allowed
                             transition-all active:scale-95 flex items-center gap-1.5"
                >
                  {saving
                    ? <><Loader2 size={12} className="animate-spin" /> Posting…</>
                    : "Post"
                  }
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

/* ─── ThreadRow ────────────────────────────────────────────────── */
function ThreadRow({
  thread,
  authorProfile,
  flair,
  currentUserId,
  isBookmarked,
  onBookmarkToggle,
  isAdmin = false,
  onDelete = null,
  onPinToggle = null
}) {
  const navigate = useNavigate();
  const avatarUrl = authorProfile?.avatar_url || null;
  const username = thread.authorUsername || authorProfile?.username || "unknown";
  const flairColor = flair?.color || "#71717a";
  const { showSuccess, showError } = useToast();

  const [showMenu, setShowMenu] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const buttonRef = useRef(null);

  const { score, upvoted, downvoted, handleVote } = useThreadVotes(
    thread.$id,
    currentUserId,
    thread.upvotes || 0,
    thread.authorId ?? null
  );

  const timeAgo = (dateStr) => {
    if (!dateStr) return "";
    const diff = Date.now() - new Date(dateStr).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1) return "now";
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h`;
    const d = Math.floor(h / 24);
    if (d < 7) return `${d}d`;
    return new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  };

  const goToThread = useCallback(() => navigate(`/forum/${thread.$id}`), [thread.$id, navigate]);

  const handleShare = useCallback((e) => {
    e.stopPropagation();
    const url = `${getSiteUrl()}/forum/${thread.$id}`;
    window.dispatchEvent(new CustomEvent("trigger-share-modal", {
      detail: { url, title: thread.title, type: "forum" }
    }));
  }, [thread.$id, thread.title]);

  const handleBookmark = useCallback((e) => {
    e.stopPropagation();
    onBookmarkToggle?.(thread);
  }, [thread, onBookmarkToggle]);

  const handleUpvote = useCallback((e) => {
    e.stopPropagation();
    if (!currentUserId) {
      window.dispatchEvent(new CustomEvent("trigger-auth-modal", { detail: { title: "Sign in to vote" } }));
      return;
    }
    handleVote("up");
  }, [currentUserId, handleVote]);

  const handleDownvote = useCallback((e) => {
    e.stopPropagation();
    if (!currentUserId) {
      window.dispatchEvent(new CustomEvent("trigger-auth-modal", { detail: { title: "Sign in to vote" } }));
      return;
    }
    handleVote("down");
  }, [currentUserId, handleVote]);

  const handleKebab = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!showMenu && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpward(spaceBelow < 180);
    }
    setShowMenu(!showMenu);
  }, [showMenu]);

  return (
    <div
      className={`
        relative group
        ${thread.isPinned ? "border-l-2 border-l-rose-500" : ""}
        sm:bg-zinc-950/60 sm:border sm:border-zinc-900 sm:rounded-2xl sm:px-5 sm:py-4
        sm:hover:border-zinc-800 sm:hover:bg-zinc-950/80
        px-3 py-3.5 border-b border-zinc-900/70
        hover:bg-zinc-900/20 active:bg-zinc-900/30 transition-colors
      `}
    >
      {/* ── Meta row: avatar + username + time ── */}
      <div className="flex items-center gap-2 mb-2">
        <button onClick={goToThread} className="flex items-center gap-2 flex-1 min-w-0 text-left cursor-pointer">
          <div className="w-7 h-7 rounded-full overflow-hidden bg-zinc-800 shrink-0 ring-1 ring-zinc-700/50">
            {avatarUrl
              ? <img src={avatarUrl} alt={username} className="w-full h-full object-cover" />
              : <div className="w-full h-full flex items-center justify-center text-[10px] font-bold text-zinc-400 uppercase">
                {username.charAt(0)}
              </div>
            }
          </div>
          <span className="text-[11px] font-semibold text-zinc-400 truncate">@{username}</span>
          <span className="text-zinc-700 text-[10px] shrink-0">·</span>
          <span className="text-[10px] text-zinc-600 shrink-0 font-mono">
            {timeAgo(thread.createdAt || thread.$createdAt)}
          </span>
        </button>

        {thread.isPinned && <Pin size={11} className="text-amber-500 shrink-0 rotate-45 fill-amber-500 animate-pulse" />}

        <div className="relative">
          <button
            ref={buttonRef}
            onClick={handleKebab}
            className="p-1 rounded-md text-zinc-700 hover:text-zinc-400 hover:bg-zinc-800/60
                       transition-colors shrink-0 sm:opacity-0 group-hover:opacity-100 cursor-pointer"
          >
            <MoreHorizontal size={14} />
          </button>

          {/* Options Dropdown Menu */}
          {showMenu && (
            <>
              {/* Backdrop interceptor overlay */}
              <div
                className="fixed inset-0 z-[150] cursor-default"
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShowMenu(false); }}
              />

              <div
                className={`absolute right-0 w-48 bg-zinc-950 border border-zinc-800 rounded-xl py-1.5 shadow-2xl z-[160] flex flex-col font-sans text-xs text-zinc-300
                  ${openUpward ? "bottom-full mb-1" : "top-full mt-1"}`}
                onClick={(e) => { e.stopPropagation(); }}
              >
                {/* Copy Link Option */}
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setShowMenu(false);
                    handleShare(e);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-zinc-900 hover:text-white flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Share2 size={12} className="text-zinc-500" />
                  Share Post
                </button>

                {/* Bookmark Toggle option */}
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setShowMenu(false);
                    handleBookmark(e);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-zinc-900 hover:text-white flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Bookmark size={12} className={isBookmarked ? "text-amber-500 fill-amber-500" : ""} />
                  {isBookmarked ? "Remove Bookmark" : "Save Discussion"}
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
                    className="w-full text-left px-3 py-2 hover:bg-zinc-900 hover:text-white flex items-center gap-2 transition-colors cursor-pointer font-semibold border-t border-zinc-900"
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
      </div>

      {/* ── Title — clicking navigates ── */}
      <button onClick={goToThread} className="block w-full text-left mb-2 cursor-pointer">
        <h3 className="text-[14px] sm:text-[15px] font-bold text-zinc-100 leading-snug pr-1 hover:text-rose-400 transition-colors uppercase">
          {thread.title}
        </h3>
      </button>

      {/* ── Snippet — clicking navigates ── */}
      {thread.content && (
        <button onClick={goToThread} className="block w-full text-left mb-2.5 cursor-pointer">
          <p className="text-[12px] text-zinc-500 font-light leading-relaxed line-clamp-2 italic">
            "{thread.content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}"
          </p>
        </button>
      )}

      {/* ── Flair + mod badge ── */}
      {(flair || thread.isMod) && (
        <div className="mb-2.5 flex items-center gap-1.5 flex-wrap">
          {flair && (
            <span
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider border"
              style={{ color: flairColor, borderColor: `${flairColor}30`, backgroundColor: `${flairColor}12` }}
            >
              <Tag size={10} style={{ color: flairColor }} />
              {flair.name}
            </span>
          )}
          {thread.isMod && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
              MOD POST
            </span>
          )}
        </div>
      )}

      {/* ── Action bar ── */}
      <div className="flex items-center gap-1 mt-1">
        {/* Vote cluster */}
        <div className="flex items-center rounded-full bg-zinc-900/60 border border-zinc-800/60 overflow-hidden shrink-0">
          <button
            onClick={handleUpvote}
            className={`flex items-center gap-1 px-2.5 py-1.5 transition-colors cursor-pointer
              ${upvoted
                ? "text-rose-500 bg-rose-500/10"
                : "text-zinc-400 hover:text-rose-400 hover:bg-rose-500/5"}`}
          >
            <ArrowUp size={11} className={upvoted ? "stroke-[3px]" : ""} />
            <span className="text-[11px] font-bold tabular-nums">{score}</span>
          </button>
          <div className="w-px h-4 bg-zinc-800" />
          <button
            onClick={handleDownvote}
            className={`px-2 py-1.5 transition-colors cursor-pointer
              ${downvoted
                ? "text-blue-500 bg-blue-500/10"
                : "text-zinc-600 hover:text-blue-400 hover:bg-blue-500/5"}`}
          >
            <ArrowDown size={11} className={downvoted ? "stroke-[3px]" : ""} />
          </button>
        </div>

        {/* Comments — navigate to thread */}
        <button
          onClick={goToThread}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-zinc-500
                     hover:text-zinc-200 hover:bg-zinc-800/60 transition-colors text-[11px] font-semibold cursor-pointer"
        >
          <MessageSquare size={11} />
          <span className="tabular-nums">{thread.repliesCount ?? thread.replyCount ?? 0}</span>
        </button>

        {/* Views — display only */}
        <div className="flex items-center gap-1.5 px-2 py-1.5 text-zinc-600 text-[11px] select-none">
          <Eye size={11} />
          <span className="tabular-nums">{thread.viewCount ?? 0}</span>
        </div>

        <div className="flex-1" />

        {/* Share */}
        <button
          onClick={handleShare}
          className="flex items-center gap-1 px-2 py-1.5 rounded-full text-zinc-600
                     hover:text-zinc-300 hover:bg-zinc-800/60 transition-colors text-[11px] cursor-pointer"
        >
          <Share2 size={11} />
          <span className="hidden sm:inline text-[10px] font-semibold uppercase tracking-wide ml-0.5">Share</span>
        </button>

        {/* Bookmark */}
        <button
          onClick={handleBookmark}
          className={`p-1.5 rounded-full transition-colors cursor-pointer
            ${isBookmarked
              ? "text-amber-400 hover:bg-amber-500/10"
              : "text-zinc-600 hover:text-zinc-300 hover:bg-zinc-800/60"
            }`}
        >
          <Bookmark size={12} className={isBookmarked ? "fill-amber-400" : ""} />
        </button>
      </div>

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
    </div>
  );
}

/* ─── Main Forum page ─────────────────────────────────────── */
export function Forum() {
  const { user, profile } = useAuthStore();
  const { showSuccess, showError } = useToast();
  const [createModalOpen, setCreateModalOpen] = useState(false);

  const isAdmin = user && (user.labels?.includes("admin") || ["admin", "super_admin", "moderator"].includes(profile?.role));

  const {
    threads, loading, loadingMore, hasMore, loadMore,
    flairId, setFlairId, search, setSearch, refetch,
  } = useThreads();

  const { flairs } = useFlairs();
  const flairsMap = useMemo(() => {
    const map = {};
    flairs.forEach(f => { map[f.$id] = f; });
    return map;
  }, [flairs]);

  const { isBookmarked, toggle: handleBookmarkToggle } = useBookmarks(user?.$id);

  const handleDeleteThread = async (threadId) => {
    try {
      const { deleteThread } = await import("@/services/forum/threadService");
      await deleteThread(threadId);
      showSuccess("Discussion deleted successfully.");
      refetch();
    } catch (err) {
      console.error(err);
      showError("Failed to delete discussion.");
    }
  };

  const handlePinToggle = async (threadId, isPinned) => {
    try {
      const { pinThread } = await import("@/services/forum/threadService");
      await pinThread(threadId, isPinned);
      showSuccess(isPinned ? "Discussion pinned to top." : "Discussion unpinned.");
      refetch();
    } catch (err) {
      console.error(err);
      showError("Failed to update discussion pin state.");
    }
  };

  /* Author profile lookup — cached per user-id to survive filter changes and revisits */
  const [profilesMap, setProfilesMap] = useState({});
  useEffect(() => {
    if (threads.length === 0) return;
    // Only fetch authorIds not yet in profilesMap AND not in queryCache
    const authorIds = Array.from(new Set(threads.map(t => t.authorId))).filter(id => {
      if (!id) return false;
      if (profilesMap[id]) return false;              // already in local state
      const cached = getCache(cacheKey("profile", "user", id));
      return cached === undefined;                    // not in global cache either
    });

    // Hydrate profilesMap from global cache for IDs we already have cached
    const cachedProfiles = {};
    Array.from(new Set(threads.map(t => t.authorId))).forEach(id => {
      if (!id || profilesMap[id]) return;
      const cached = getCache(cacheKey("profile", "user", id));
      if (cached !== undefined) cachedProfiles[id] = cached;
    });
    if (Object.keys(cachedProfiles).length > 0) {
      setProfilesMap(prev => ({ ...prev, ...cachedProfiles }));
    }

    if (authorIds.length === 0) return;

    const fetchProfiles = async () => {
      try {
        const chunk = (arr, size) =>
          Array.from({ length: Math.ceil(arr.length / size) }, (_, i) => arr.slice(i * size, i * size + size));
        const responses = await Promise.all(
          chunk(authorIds, 100).map(ids =>
            databases.listDocuments(DATABASE_ID, "users", [Query.equal("user_id", ids), Query.limit(100)])
          )
        );
        const newProfiles = {};
        responses.flatMap(r => r.documents).forEach(u => {
          newProfiles[u.user_id] = u;
          // Cache each profile for 10 minutes so revisits skip this query
          setCache(cacheKey("profile", "user", u.user_id), u, 10 * 60 * 1000);
        });
        setProfilesMap(prev => ({ ...prev, ...newProfiles }));
      } catch (e) {
        console.error("[Forum] Failed to fetch author profiles:", e);
      }
    };
    fetchProfiles();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threads.length, flairId, search]);

  /* Infinite scroll */
  const observerRef = useRef(null);
  useEffect(() => {
    if (!observerRef.current || !hasMore || loadingMore || loading) return;
    const observer = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) loadMore(); },
      { threshold: 0.1 }
    );
    observer.observe(observerRef.current);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, loading, loadMore]);

  /* Pinned first */
  const sortedThreads = useMemo(() => {
    const pinned = threads.filter(t => t.isPinned);
    const normal = threads.filter(t => !t.isPinned);
    return [...pinned, ...normal];
  }, [threads]);

  const triggerCreate = useCallback(() => {
    if (!user) {
      window.dispatchEvent(new CustomEvent("trigger-auth-modal", { detail: { title: "Sign in to use Forums" } }));
    } else {
      setCreateModalOpen(true);
    }
  }, [user]);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-body relative overflow-x-hidden pb-24">

      {/* Ambient glows — desktop only */}
      <div className="hidden sm:block absolute top-0 left-1/4 w-[500px] h-[500px] bg-rose-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="hidden sm:block absolute bottom-10 right-1/4 w-[400px] h-[400px] bg-amber-500/3 rounded-full blur-[100px] pointer-events-none" />

      <div className="max-w-3xl mx-auto relative z-10">

        {/* ── MOBILE HEADER ── */}
        <div className="sm:hidden sticky top-0 z-40 bg-zinc-950/95 backdrop-blur-md border-b border-zinc-900/80 px-3 py-3 flex items-center gap-2.5">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center shrink-0">
              <MessageSquare size={13} className="text-rose-500" />
            </div>
            <div className="min-w-0">
              <p className="text-[9px] font-mono uppercase tracking-widest text-zinc-600 leading-none mb-0.5">Community Space</p>
              <h1 className="text-[16px] font-black uppercase tracking-tight text-white leading-none">
                BKP <span className="text-rose-500">Forum</span>
              </h1>
            </div>
          </div>
          <div className="relative flex-1 max-w-[140px]">
            <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-600 pointer-events-none" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search…"
              className="w-full h-8 pl-7 pr-6 text-xs rounded-lg border border-zinc-800
                         bg-zinc-900/60 text-zinc-200 placeholder:text-zinc-600
                         focus:outline-none focus:border-rose-500/40 transition-all"
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500">
                <X size={11} />
              </button>
            )}
          </div>
        </div>

        {/* ── DESKTOP BANNER ── */}
        <div className="hidden sm:block px-6 lg:px-8 pt-6 mb-6">
          <div className="relative overflow-hidden rounded-3xl border border-zinc-900 bg-zinc-950/70 p-6 sm:p-8 shadow-2xl flex items-center justify-between gap-6">
            <div className="absolute inset-0 bg-gradient-radial from-rose-500/5 via-transparent to-transparent pointer-events-none" />
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="flex items-center justify-center w-8 h-8 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500">
                  <MessageSquare size={16} />
                </span>
                <span className="text-[10px] font-mono font-bold tracking-widest text-zinc-500 uppercase">Community Space</span>
              </div>
              <h1 className="font-black text-3xl sm:text-4xl tracking-tight text-white uppercase leading-none">
                BKP Fan <span className="text-rose-500">Forum</span>
              </h1>
              <p className="text-xs sm:text-sm font-light text-zinc-400 max-w-xl">
                Discuss updates, share fanart, lyrics annotations, and connect with Bantai Ki Public worldwide.
              </p>
            </div>
            <button
              onClick={triggerCreate}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500
                         border border-rose-500/30 text-white font-extrabold uppercase text-[11px]
                         tracking-widest transition-all hover:scale-[1.02] active:scale-[0.97]
                         shadow-[0_0_20px_rgba(225,29,72,0.2)] cursor-pointer shrink-0"
            >
              <Plus size={13} />
              <span>New Discussion</span>
            </button>
          </div>
        </div>

        {/* ── FILTER ROW ── */}
        <div className="flex items-center gap-3 px-3 sm:px-6 lg:px-8 py-2.5 sm:pb-4 sm:pt-0">
          <ForumFilterBar flairs={flairs} activeFlair={flairId} onFlairChange={setFlairId} />
          <div className="h-5 w-px bg-zinc-800 shrink-0" />
          <div className="relative flex-1 min-w-0 hidden sm:block">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-600 pointer-events-none" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search discussions..."
              className="w-full h-8 pl-8 pr-8 text-xs rounded-lg border border-zinc-800
                         bg-zinc-900/40 text-zinc-200 placeholder:text-zinc-600
                         hover:border-zinc-700 hover:bg-zinc-900/60
                         focus:outline-none focus:border-rose-500/40 focus:bg-zinc-900/70
                         transition-all duration-150 font-body"
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                <X size={12} />
              </button>
            )}
          </div>
        </div>

        {/* ── THREAD FEED ── */}
        <div className="sm:px-6 lg:px-8">
          {loading && threads.length === 0 ? (
            <div className="space-y-0 sm:space-y-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="px-3 py-4 sm:rounded-2xl border-b sm:border border-zinc-900 animate-pulse">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-7 h-7 rounded-full bg-zinc-800" />
                    <div className="h-2.5 w-24 rounded bg-zinc-800" />
                    <div className="h-2 w-12 rounded bg-zinc-800/60" />
                  </div>
                  <div className="h-4 w-3/4 rounded bg-zinc-800 mb-2" />
                  <div className="h-3 w-full rounded bg-zinc-800/50 mb-1" />
                  <div className="h-3 w-2/3 rounded bg-zinc-800/40" />
                </div>
              ))}
            </div>

          ) : sortedThreads.length === 0 ? (
            <div className="mx-3 sm:mx-0 rounded-3xl border border-dashed border-zinc-900 p-12 text-center space-y-3 bg-zinc-950/20 mt-2">
              <div className="flex justify-center text-zinc-700"><Sparkles size={28} /></div>
              <p className="text-sm font-light text-zinc-400">
                {search.trim() ? `No discussions found for "${search}"` : "Nothing here yet. Start the conversation!"}
              </p>
              <button
                onClick={triggerCreate}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-500 hover:text-rose-400 transition-colors uppercase tracking-wider font-mono cursor-pointer"
              >
                Create the first post 👋
              </button>
            </div>

          ) : (
            <>
              <div className="sm:space-y-3">
                {sortedThreads.map((thread) => (
                  <ThreadRow
                    key={thread.$id}
                    thread={thread}
                    authorProfile={profilesMap[thread.authorId]}
                    flair={flairsMap[thread.flairId]}
                    currentUserId={user?.$id}
                    isBookmarked={isBookmarked(thread.$id)}
                    onBookmarkToggle={handleBookmarkToggle}
                    isAdmin={isAdmin}
                    onDelete={handleDeleteThread}
                    onPinToggle={handlePinToggle}
                  />
                ))}
              </div>

              {hasMore && (
                <div ref={observerRef} className="py-6 flex justify-center text-rose-500">
                  <Loader2 size={20} className="animate-spin" />
                </div>
              )}

              {!hasMore && sortedThreads.length > 0 && (
                <div className="py-8 text-center text-[10px] font-mono text-zinc-700 uppercase tracking-widest">
                  You've reached the end
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* ── MOBILE FAB ── */}
      <motion.button
        onClick={triggerCreate}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 22, delay: 0.3 }}
        whileTap={{ scale: 0.92 }}
        className="sm:hidden fixed bottom-6 right-5 z-50 w-14 h-14 rounded-full
                   bg-rose-600 hover:bg-rose-500 border border-rose-500/40
                   flex items-center justify-center
                   shadow-[0_4px_24px_rgba(225,29,72,0.45)]
                   transition-colors cursor-pointer"
        aria-label="New discussion"
      >
        <Plus size={22} className="text-white" strokeWidth={2.5} />
      </motion.button>

      {/* ── CREATE MODAL ── */}
      <InlineCreateModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        currentUserId={user?.$id}
        flairs={flairs}
        onSuccess={() => { setCreateModalOpen(false); refetch(); }}
      />
    </div>
  );
}

export default Forum;