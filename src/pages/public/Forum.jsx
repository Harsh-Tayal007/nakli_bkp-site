import React, { useState, useEffect, useMemo, useRef } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { useThreads } from "@/hooks/forum/useThreads";
import { useFlairs } from "@/hooks/forum/useFlairs";
import { useBookmarks } from "@/hooks/forum/useBookmarks";
import { ThreadCard, CreateThreadModal } from "@/components/forum";
import {
  Plus, Search, MessageSquare, Sparkles, Loader2,
  Tag, ChevronDown, X, Check, LayoutList
} from "lucide-react";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { AnimatePresence, motion } from "framer-motion";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";

/* ─────────────────────────────────────────────────────────────
   ForumFilterBar — inline, no extra file needed
   Replaces the old ForumTabs + big pill row
───────────────────────────────────────────────────────────── */
function ForumFilterBar({ flairs, activeFlair, onFlairChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  // Close on Escape
  useEffect(() => {
    const handler = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  const selected = flairs.find(f => f.$id === activeFlair) ?? null;
  const color = selected?.color || "#ef4444";

  return (
    <div className="flex items-center gap-2 select-none shrink-0">

      {/* "All" pill */}
      <button
        onClick={() => onFlairChange(null)}
        className={`
          flex items-center gap-1.5 h-8 px-3 rounded-lg border text-[10px] font-black
          uppercase tracking-wider transition-all duration-150 cursor-pointer shrink-0 active:scale-95
          ${!activeFlair
            ? "bg-rose-500 border-rose-500/80 text-white shadow-sm shadow-rose-500/25"
            : "border-zinc-800 bg-zinc-900/40 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700 hover:bg-zinc-800/60"
          }
        `}
      >
        <LayoutList size={10} />
        <span>All</span>
      </button>

      {/* Flair dropdown trigger */}
      <div ref={ref} className="relative">
        <button
          onClick={() => setOpen(v => !v)}
          className={`
            flex items-center gap-1.5 h-8 pl-2.5 pr-2 rounded-lg border text-[10px] font-black
            uppercase tracking-wider transition-all duration-150 cursor-pointer active:scale-95
            max-w-[160px] sm:max-w-[200px]
            ${selected
              ? "text-white"
              : "border-zinc-800 bg-zinc-900/40 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700 hover:bg-zinc-800/60"
            }
          `}
          style={selected ? {
            backgroundColor: `${color}15`,
            borderColor: `${color}40`,
            color: color,
          } : {}}
        >
          <Tag size={9} style={selected ? { color } : {}} className={!selected ? "text-zinc-500" : ""} />

          <span className="truncate leading-none">
            {selected ? `#\u00a0${selected.name}` : "Tags"}
          </span>

          {selected ? (
            /* Inline clear × */
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => { e.stopPropagation(); onFlairChange(null); setOpen(false); }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); onFlairChange(null); } }}
              className="ml-0.5 p-0.5 rounded hover:bg-black/20 transition-colors cursor-pointer"
              title="Clear filter"
            >
              <X size={9} />
            </span>
          ) : (
            <ChevronDown
              size={10}
              className={`ml-0.5 shrink-0 transition-transform duration-200 text-zinc-500
                          ${open ? "rotate-180" : ""}`}
            />
          )}
        </button>

        {/* Dropdown */}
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
              {/* Panel header */}
              <div className="px-3 pt-2.5 pb-1.5 border-b border-zinc-900">
                <p className="text-[9px] font-black uppercase tracking-widest text-zinc-600">
                  Filter by tag
                </p>
              </div>

              <div className="py-1 max-h-64 overflow-y-auto">
                {/* All discussions row */}
                <button
                  onClick={() => { onFlairChange(null); setOpen(false); }}
                  className={`flex items-center gap-2.5 w-full px-3 py-2 text-xs text-left
                              cursor-pointer transition-colors
                              ${!activeFlair
                      ? "text-rose-400 bg-rose-500/8 font-bold"
                      : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/50 font-semibold"
                    }`}
                >
                  <LayoutList size={12} className={!activeFlair ? "text-rose-500" : "text-zinc-600"} />
                  <span className="flex-1">All discussions</span>
                  {!activeFlair && <Check size={11} className="text-rose-500 shrink-0" />}
                </button>

                {flairs.length > 0 && <div className="mx-3 my-0.5 h-px bg-zinc-900" />}

                {flairs.length === 0 ? (
                  <p className="px-3 py-3 text-[10px] text-zinc-600 text-center">
                    No tags yet
                  </p>
                ) : (
                  flairs.map((flair) => {
                    const isActive = activeFlair === flair.$id;
                    const c = flair.color || "#71717a";
                    return (
                      <button
                        key={flair.$id}
                        onClick={() => { onFlairChange(flair.$id); setOpen(false); }}
                        className={`flex items-center gap-2.5 w-full px-3 py-2 text-xs text-left
                                    cursor-pointer transition-colors font-semibold
                                    ${isActive
                            ? "bg-zinc-900/60"
                            : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/40"
                          }`}
                        style={isActive ? { color: c } : {}}
                      >
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: c }} />
                        <span className="flex-1 truncate">{flair.name}</span>
                        {isActive && <Check size={11} className="shrink-0" style={{ color: c }} />}
                      </button>
                    );
                  })
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   Main Forum page
───────────────────────────────────────────────────────────── */
export function Forum() {
  const { user } = useAuthStore();
  const [createModalOpen, setCreateModalOpen] = useState(false);

  // 1. Thread listing
  const {
    threads, loading, loadingMore, hasMore, loadMore,
    flairId, setFlairId, search, setSearch, refetch
  } = useThreads();

  // 2. Flairs
  const { flairs } = useFlairs();
  const flairsMap = useMemo(() => {
    const map = {};
    flairs.forEach(f => { map[f.$id] = f; });
    return map;
  }, [flairs]);

  // 3. Bookmarks
  const { isBookmarked, toggle: handleBookmarkToggle } = useBookmarks(user?.$id);

  // 4. Batch author profile lookup
  const [profilesMap, setProfilesMap] = useState({});
  useEffect(() => {
    if (threads.length === 0) return;
    const authorIds = Array.from(new Set(threads.map(t => t.authorId))).filter(id => !profilesMap[id]);
    if (authorIds.length === 0) return;

    const fetchProfiles = async () => {
      try {
        const chunk = (arr, size) =>
          Array.from({ length: Math.ceil(arr.length / size) }, (_, i) => arr.slice(i * size, i * size + size));
        const profileResponses = await Promise.all(
          chunk(authorIds, 100).map(ids =>
            databases.listDocuments(DATABASE_ID, "users", [
              Query.equal("user_id", ids),
              Query.limit(100),
            ])
          )
        );
        const newProfiles = {};
        profileResponses.flatMap(r => r.documents).forEach(u => { newProfiles[u.user_id] = u; });
        setProfilesMap(prev => ({ ...prev, ...newProfiles }));
      } catch (e) {
        console.error("[Forum] Failed to fetch thread author profiles:", e);
      }
    };
    fetchProfiles();
  }, [threads]);

  // 5. Infinite scroll observer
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

  // 6. Pinned float
  const sortedThreads = useMemo(() => {
    const pinned = threads.filter(t => t.isPinned);
    const normal = threads.filter(t => !t.isPinned);
    return [...pinned, ...normal];
  }, [threads]);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-body relative overflow-hidden pb-16">
      {/* Background glows */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-rose-500/5 rounded-full blur-[120px] pointer-events-none select-none" />
      <div className="absolute bottom-10 right-1/4 w-[400px] h-[400px] bg-amber-500/3 rounded-full blur-[100px] pointer-events-none select-none" />

      {/* Main container */}
      <div className="max-w-5xl mx-auto px-0 sm:px-6 lg:px-8 pt-6 space-y-6 relative z-10">

        {/* ── Banner ── */}
        <div className="relative overflow-hidden rounded-3xl border border-zinc-900 bg-zinc-950/70 p-6 sm:p-8 shadow-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="absolute inset-0 bg-radial-gradient from-rose-500/5 via-transparent to-transparent pointer-events-none" />

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="flex items-center justify-center w-8 h-8 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500">
                <MessageSquare size={16} />
              </span>
              <span className="text-[10px] font-mono font-bold tracking-widest text-zinc-500 uppercase">
                Community Space
              </span>
            </div>

            <h1 className="font-heading font-black text-3xl sm:text-4xl tracking-tight text-white uppercase leading-none">
              BKP Fan <span className="text-rose-500">Forum</span>
            </h1>

            <p className="text-xs sm:text-sm font-light text-zinc-400 max-w-xl">
              Discuss updates, share fanart, lyrics annotations, and connect with Bantai Ki Public worldwide. Keep it respectful!
            </p>
          </div>

          <button
            onClick={() => {
              if (!user) {
                window.dispatchEvent(new CustomEvent("trigger-auth-modal", { detail: { title: "Sign in to use Forums" } }));
              } else {
                setCreateModalOpen(true);
              }
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500
                       border border-rose-500/30 text-white font-extrabold uppercase text-[11px]
                       tracking-widest transition-all hover:scale-[1.02] active:scale-[0.97]
                       shadow-[0_0_20px_rgba(225,29,72,0.2)] cursor-pointer shrink-0"
          >
            <Plus size={13} />
            <span>New Discussion</span>
          </button>
        </div>

        {/* ── Filter row: flair dropdown left, search right ── */}
        <div className="flex items-center gap-3">
          {/* Flair filter */}
          <ForumFilterBar
            flairs={flairs}
            activeFlair={flairId}
            onFlairChange={setFlairId}
          />

          {/* Divider */}
          <div className="h-5 w-px bg-zinc-800 shrink-0" />

          {/* Search — takes remaining space */}
          <div className="relative flex-1 min-w-0">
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
              <button
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer"
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>

        {/* ── Thread feed ── */}
        {loading && threads.length === 0 ? (
          <div className="space-y-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-28 w-full bg-zinc-950/60 border border-zinc-900 rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : sortedThreads.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-zinc-900 p-12 text-center space-y-3 bg-zinc-950/20">
            <div className="flex justify-center text-zinc-700">
              <Sparkles size={28} />
            </div>
            <p className="text-sm font-light text-zinc-400 font-body">
              {search.trim()
                ? `No matching discussions found for "${search}"`
                : "Nothing here yet. Start the conversation!"}
            </p>
            <button
              onClick={() => {
                if (!user) {
                  window.dispatchEvent(new CustomEvent("trigger-auth-modal", { detail: { title: "Sign in to use Forums" } }));
                } else {
                  setCreateModalOpen(true);
                }
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-500
                         hover:text-rose-400 transition-colors uppercase tracking-wider font-mono cursor-pointer"
            >
              Create the first post 👋
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {sortedThreads.map((thread) => (
              <ThreadCard
                key={thread.$id}
                thread={thread}
                authorProfile={profilesMap[thread.authorId]}
                flair={flairsMap[thread.flairId]}
                currentUserId={user?.$id}
                isBookmarked={isBookmarked(thread.$id)}
                onBookmarkToggle={handleBookmarkToggle}
              />
            ))}

            {hasMore && (
              <div ref={observerRef} className="py-6 flex justify-center text-rose-500">
                <Loader2 size={20} className="animate-spin" />
              </div>
            )}

            {!hasMore && sortedThreads.length > 0 && (
              <div className="py-8 text-center text-[10px] font-mono text-zinc-700 uppercase tracking-widest">
                You've reached the end of the feed
              </div>
            )}
          </div>
        )}
      </div>

      {createModalOpen && (
        <CreateThreadModal
          open={createModalOpen}
          onClose={() => setCreateModalOpen(false)}
          currentUserId={user?.$id}
          onSuccess={() => { setCreateModalOpen(false); refetch(); }}
        />
      )}
    </div>
  );
}

export default Forum;