import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { useRepliesContext } from "./RepliesProvider";
import CreateReplyBox from "./CreateReplyBox";
import BannedBanner from "./BannedBanner";
import Reply from "./Reply";
import { Search, Flame, TrendingUp, Clock, Zap, ChevronDown, X, ArrowLeft } from "lucide-react";

const AV = 28;
const AV_H = AV / 2;
const GAP = 8;
const GUTTER = AV + GAP;

const sortReplies = (ids, byId, sortBy) => {
  return [...ids].sort((a, b) => {
    const ra = byId[a];
    const rb = byId[b];

    if (ra?.isPinned && !rb?.isPinned) return -1;
    if (!ra?.isPinned && rb?.isPinned) return 1;
    if (ra?.deleted && !rb?.deleted) return 1;
    if (!ra?.deleted && rb?.deleted) return -1;

    const timeA = new Date(ra?.$createdAt ?? 0);
    const timeB = new Date(rb?.$createdAt ?? 0);

    switch (sortBy) {
      case "best": {
        const scoreA = (ra?.upvotes ?? 0) - (ra?.downvotes ?? 0);
        const scoreB = (rb?.upvotes ?? 0) - (rb?.downvotes ?? 0);
        return scoreB !== scoreA ? scoreB - scoreA : timeB - timeA;
      }
      case "top": {
        const scoreA = (ra?.upvotes ?? 0) - (ra?.downvotes ?? 0);
        const scoreB = (rb?.upvotes ?? 0) - (rb?.downvotes ?? 0);
        return scoreB - scoreA;
      }
      case "new":
        return timeB - timeA;
      case "controversial": {
        const upA = ra?.upvotes ?? 0, downA = ra?.downvotes ?? 0;
        const upB = rb?.upvotes ?? 0, downB = rb?.downvotes ?? 0;
        const totalA = upA + downA, totalB = upB + downB;
        const ratioA = totalA === 0 ? 0 : Math.min(upA, downA) / totalA;
        const ratioB = totalB === 0 ? 0 : Math.min(upB, downB) / totalB;
        return (ratioB * totalB) - (ratioA * totalA);
      }
      default:
        return timeB - timeA;
    }
  });
};

const SORT_OPTIONS = [
  { key: "best", label: "Best", icon: Flame },
  { key: "top", label: "Top", icon: TrendingUp },
  { key: "new", label: "New", icon: Clock },
  { key: "controversial", label: "Controversial", icon: Zap },
];

// ─── Skeleton ────────────────────────────────────────────────────────────────

function ReplySkeletonItem({ depth = 0, hasChild = false }) {
  const indent = depth * (AV + 8);
  return (
    <div className="flex flex-col animate-pulse" style={{ paddingLeft: indent }}>
      <div className="flex gap-2">
        <div className="shrink-0 rounded-full bg-zinc-900 border border-zinc-800" style={{ width: AV, height: AV }} />
        <div className="flex-1 min-w-0 pb-2 space-y-2 pt-0.5">
          <div className="flex items-center gap-2">
            <div className="h-3 w-20 rounded bg-zinc-800" />
            <div className="h-3 w-10 rounded bg-zinc-800/60" />
            <div className="h-3 w-8  rounded bg-zinc-800/40" />
          </div>
          <div className="space-y-1.5">
            <div className="h-3 rounded bg-zinc-800 w-full" />
            <div className="h-3 rounded bg-zinc-800 w-4/5" />
          </div>
          <div className="flex items-center gap-2 -ml-1 mt-1">
            <div className="h-6 w-6 rounded-lg bg-zinc-800/50" />
            <div className="h-3 w-4  rounded    bg-zinc-800/40" />
            <div className="h-6 w-6 rounded-lg bg-zinc-800/50" />
            <div className="h-5 w-10 rounded-lg bg-zinc-800/40 ml-1" />
          </div>
        </div>
      </div>
      {hasChild && (
        <div className="flex">
          <div className="relative shrink-0 self-stretch" style={{ width: AV + 8 }}>
            <div className="absolute bg-zinc-800/40 rounded-full" style={{ width: 2, left: AV / 2 - 1, top: 0, bottom: 0 }} />
            <div className="absolute bg-zinc-800/40 rounded-full" style={{ height: 2, left: AV / 2 - 1, top: AV / 2 - 1, width: (AV + 8) - (AV / 2 - 1) }} />
          </div>
          <div className="flex-1 min-w-0">
            <ReplySkeletonItem depth={0} hasChild={false} />
          </div>
        </div>
      )}
    </div>
  );
}

export function RepliesSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-5 w-24 rounded bg-zinc-800 animate-pulse" />
      <div className="h-11 w-full rounded-xl border border-zinc-900 bg-zinc-900/20 animate-pulse" />
      <div className="flex items-center gap-2 h-9">
        <div className="h-9 w-32 rounded-full border border-zinc-900 bg-zinc-900/30 animate-pulse" />
        <div className="h-9 w-9  rounded-full border border-zinc-900 bg-zinc-900/30 animate-pulse" />
      </div>
      <ReplySkeletonItem hasChild={true} />
      <ReplySkeletonItem hasChild={false} />
      <ReplySkeletonItem hasChild={false} />
    </div>
  );
}

// ─── Main component ──────────────────────────────────────────────────────────

export function RepliesSection({ threadAuthor, focusReplyId = null, currentUser = null }) {
  const { replies, isLoading } = useRepliesContext();
  const navigate = useNavigate();
  const { threadId } = useParams();
  const { hash } = useLocation();

  const [sortBy, setSortBy] = useState("best");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchActive, setSearchActive] = useState(false);
  const [search, setSearch] = useState("");

  const dropdownRef = useRef(null);
  const searchRef = useRef(null);
  // Focus mode: when a focusReplyId is set (e.g. from "Continue this thread"),
  // switch to the subtree view that shows that reply + its children with no depth limit.
  // In full-discussion mode, children beyond maxDepth are hidden and can't be navigated to.
  const isFocusMode = !!focusReplyId;
  const currentSort = SORT_OPTIONS.find(o => o.key === sortBy);

  const hashReplyId = hash.startsWith("#reply-") ? hash.replace("#reply-", "") : null;
  const targetScrollId = focusReplyId || hashReplyId;

  // Close dropdown on outside click
  useEffect(() => {
    if (!dropdownOpen) return;
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target))
        setDropdownOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [dropdownOpen]);

  // Auto-focus search input
  useEffect(() => {
    if (searchActive) setTimeout(() => searchRef.current?.focus(), 60);
  }, [searchActive]);

  // Scroll to focused comment — re-run whenever targetScrollId changes (handles
  // hash navigation from push notifications and same-page navigation via "Continue this thread")
  useEffect(() => {
    if (!targetScrollId || isLoading) return;
    let attempts = 0;
    const interval = setInterval(() => {
      const el = document.getElementById(`reply-${targetScrollId}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        clearInterval(interval);
      }
      attempts++;
      if (attempts >= 10) clearInterval(interval); // stop after 2 seconds
    }, 200);

    return () => clearInterval(interval);
  }, [targetScrollId, isLoading]);

  const handleCancelSearch = () => { setSearch(""); setSearchActive(false); };

  const rootReplies = useMemo(() => {
    const raw = replies?.children?.[null] ?? [];
    const sorted = sortReplies(raw, replies.byId, sortBy);
    if (!search.trim()) return sorted;
    const q = search.trim().toLowerCase();
    return sorted.filter(id => {
      const r = replies.byId[id];
      return r?.content?.toLowerCase().includes(q)
        || r?.authorName?.toLowerCase().includes(q);
    });
  }, [replies, sortBy, search]);

  const totalCount = Object.keys(replies?.byId ?? {}).length;
  const focusChildren = focusReplyId ? replies.children?.[focusReplyId] ?? [] : [];

  if (isLoading) return <RepliesSkeleton />;

  /* ─── FULL DISCUSSION VIEW ─── */
  if (!isFocusMode) {
    return (
      <div className="space-y-5 pt-3">
        <h2
          id="replies-section"
          className="font-heading font-extrabold text-base uppercase tracking-widest text-zinc-400"
        >
          {totalCount} {totalCount === 1 ? "Reply" : "Replies"}
        </h2>

        {currentUser?.activeBan
          ? <BannedBanner ban={currentUser.activeBan} />
          : <CreateReplyBox threadAuthor={threadAuthor} />
        }

        {/* ── Unified controls bar — same layout on mobile & desktop ── */}
        <div className="flex items-center gap-2 h-9 select-none">

          {/* Sort dropdown — shrinks + fades away as search expands */}
          <div
            ref={dropdownRef}
            className="relative shrink-0 transition-all duration-300 ease-in-out"
            style={{
              opacity: searchActive ? 0 : 1,
              maxWidth: searchActive ? 0 : 220,
              pointerEvents: searchActive ? "none" : "auto",
            }}
          >
            <button
              onClick={() => setDropdownOpen(v => !v)}
              className="flex items-center gap-1.5 px-3.5 h-9 rounded-full border border-zinc-800
                         bg-zinc-900/40 text-[11px] font-bold text-zinc-300
                         hover:text-white hover:bg-zinc-800/80 hover:border-zinc-700
                         transition-all duration-150 cursor-pointer whitespace-nowrap"
            >
              <currentSort.icon size={12} className="text-rose-500" />
              <span>Sort: {currentSort.label}</span>
              <ChevronDown
                size={12}
                className={`transition-transform duration-200 ${dropdownOpen ? "rotate-180" : ""}`}
              />
            </button>

            {dropdownOpen && (
              <div
                className="absolute top-full left-0 mt-1.5 w-48 z-[200] rounded-2xl border border-zinc-800
                           bg-zinc-950 shadow-2xl overflow-hidden origin-top-left py-1"
                style={{ animation: "sortDrop 130ms cubic-bezier(0.16,1,0.3,1) forwards" }}
              >
                <style>{`
                  @keyframes sortDrop {
                    from { opacity:0; transform:scale(.94) translateY(-8px) }
                    to   { opacity:1; transform:scale(1)   translateY(0)    }
                  }
                `}</style>
                {SORT_OPTIONS.map(({ key, label, icon: Icon }) => (
                  <button
                    key={key}
                    onClick={() => { setSortBy(key); setDropdownOpen(false); }}
                    className={`flex items-center gap-3 w-full px-4 py-2.5 text-xs text-left
                                cursor-pointer transition-colors hover:bg-zinc-900/70
                                ${sortBy === key ? "text-rose-400 font-bold" : "text-zinc-400"}`}
                  >
                    <Icon size={13} className={sortBy === key ? "text-rose-500" : "text-zinc-500"} />
                    <span>{label}</span>
                    {sortBy === key && (
                      <span className="ml-auto w-1.5 h-1.5 rounded-full bg-rose-500" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Search — expands to fill available space, identical on mobile + desktop */}
          <div
            className="relative flex items-center transition-all duration-300 ease-in-out"
            style={{ flex: searchActive ? 1 : "0 0 36px" }}
          >
            {/* Collapsed: plain icon button */}
            {!searchActive ? (
              <button
                onClick={() => { setDropdownOpen(false); setSearchActive(true); }}
                className="w-9 h-9 flex items-center justify-center rounded-full border border-zinc-800
                           bg-zinc-900/40 text-zinc-400 hover:text-white hover:border-zinc-700
                           hover:bg-zinc-800/70 transition-all duration-150 cursor-pointer active:scale-95"
                title="Search comments"
              >
                <Search size={14} />
              </button>
            ) : (
              /* Expanded: full search input + Cancel */
              <div
                className="flex items-center gap-2 w-full"
                style={{ animation: "searchIn 220ms cubic-bezier(0.16,1,0.3,1) forwards" }}
              >
                <style>{`
                  @keyframes searchIn {
                    from { opacity:0; transform:translateX(8px) }
                    to   { opacity:1; transform:translateX(0)   }
                  }
                `}</style>
                <div className="relative flex-1">
                  <Search
                    size={13}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none"
                  />
                  <input
                    ref={searchRef}
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search comments..."
                    className="w-full h-9 pl-9 pr-8 text-xs rounded-full
                               border border-zinc-800 bg-zinc-900/50 text-zinc-200
                               placeholder:text-zinc-600
                               hover:border-zinc-700 hover:bg-zinc-900/70
                               focus:outline-none focus:border-rose-500/50 focus:bg-zinc-900/80
                               transition-all duration-200 font-body"
                  />
                  {search && (
                    <button
                      onClick={() => setSearch("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2
                                 text-zinc-500 hover:text-zinc-300 cursor-pointer transition-colors"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
                <button
                  onClick={handleCancelSearch}
                  className="text-xs font-bold text-zinc-400 hover:text-rose-400
                             uppercase tracking-wider transition-colors duration-150
                             shrink-0 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

        </div>
        {/* ── End controls bar ── */}

        {rootReplies.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 p-8 text-center text-xs text-zinc-500 font-body">
            {search.trim()
              ? `No comments match "${search}"`
              : "No replies yet. Be the first to help 👋"}
          </div>
        ) : (
          <div className="space-y-4">
            {rootReplies.map(id => (
              <Reply key={id} replyId={id} depth={0} threadAuthor={threadAuthor} />
            ))}
          </div>
        )}
      </div>
    );
  }

  /* ─── FOCUSED SUBTREE VIEW ─── */
  const allItems = [
    { id: focusReplyId, type: "focus" },
    ...focusChildren.map(id => ({ id, type: "child" })),
  ];

  return (
    <div className="space-y-5 pt-3">
      <div className="flex items-center justify-between border-b border-zinc-900 pb-2.5 flex-wrap gap-2 text-xs font-mono">
        <button
          className="flex items-center gap-1 text-zinc-500 hover:text-rose-400 active:scale-95 transition-all cursor-pointer"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft size={12} />
          Go Back
        </button>
        <button
          className="text-rose-500/80 hover:text-rose-400 font-bold uppercase tracking-wider active:scale-95 transition-all cursor-pointer"
          onClick={() => navigate(`/forum/${threadId}`)}
        >
          View Full Discussion
        </button>
      </div>

      {!replies.byId[focusReplyId] ? (
        <div className="rounded-2xl border border-rose-500/10 bg-rose-500/5 p-6 text-center text-xs text-rose-400/80 font-body">
          ⚠️ This comment no longer exists or was removed.
        </div>
      ) : (
        <div className="flex flex-col">
          {allItems.map(({ id, type }, i) => {
            const isLast = i === allItems.length - 1;
            const isFocused = type === "focus";
            return (
              <div key={id} className="flex">
                {i > 0 && (
                  <div className="relative shrink-0 self-stretch" style={{ width: GUTTER }}>
                    <div
                      className="absolute bg-zinc-800 rounded-full"
                      style={{ width: 2, left: AV_H - 1, top: 0, ...(isLast ? { height: AV_H } : { bottom: 0 }) }}
                    />
                    <div
                      className="absolute bg-zinc-800 rounded-full"
                      style={{ height: 2, left: AV_H - 1, top: AV_H - 1, width: GUTTER - (AV_H - 1) }}
                    />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className={isFocused ? "bg-rose-500/4 border-r border-rose-500/10 rounded-r-2xl" : ""}>
                    <Reply
                      replyId={id}
                      depth={i}
                      threadAuthor={threadAuthor}
                      disableChildren={type !== "child"}
                      disableDepthLimit
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default RepliesSection;