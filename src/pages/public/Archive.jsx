/**
 * Archive — Redesigned
 * Fonts: Barlow Condensed (headings/labels) + DM Sans (body)
 */

import { useState } from "react";
import { Link } from "react-router-dom";
import { databases } from "@/lib/appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey } from "@/lib/queryCache";
import { motion, AnimatePresence } from "framer-motion";
import { Search, LayoutGrid, List as ListIcon, Shield, ChevronRight, Loader2, ImageIcon, Filter, Archive as ArchiveIcon } from "lucide-react";

const FONTS = `@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;600;700;800;900&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,300&display=swap');`;

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLLECTION_ID = import.meta.env.VITE_APPWRITE_COLLECTION_PROOFS || "proofs";

const TAG_CLR = {
  achievement: "bg-amber-500/10 text-amber-400 border-amber-500/25",
  social_media: "bg-sky-500/10 text-sky-400 border-sky-500/25",
  charity: "bg-emerald-500/10 text-emerald-400 border-emerald-500/25",
  milestones: "bg-violet-500/10 text-violet-400 border-violet-500/25",
  controversy: "bg-rose-500/10 text-rose-400 border-rose-500/25",
  public_records: "bg-zinc-700/40 text-zinc-400 border-zinc-600/40",
  general: "bg-zinc-700/40 text-zinc-400 border-zinc-600/40",
};

const TAG_DOT = {
  achievement: "bg-amber-400",
  social_media: "bg-sky-400",
  charity: "bg-emerald-400",
  milestones: "bg-violet-400",
  controversy: "bg-rose-400",
  public_records: "bg-zinc-500",
  general: "bg-zinc-500",
};

function tagClr(tag) {
  const key = tag?.toLowerCase().replace(" ", "_");
  return TAG_CLR[key] || "bg-zinc-700/40 text-zinc-400 border-zinc-600/40";
}
function tagDot(tag) {
  const key = tag?.toLowerCase().replace(" ", "_");
  return TAG_DOT[key] || "bg-zinc-500";
}

export function Archive() {
  const [viewMode, setViewMode] = useState("list");
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");

  const { data: proofsRaw, loading } = useQuery(
    cacheKey("archive", "proofs"),
    async () => {
      const res = await databases.listDocuments(DATABASE_ID, COLLECTION_ID);
      return res.documents.filter(p => p.status === "published" || !p.status);
    },
    { ttl: 5 * 60 * 1000 }
  );

  const proofs = proofsRaw ?? [];

  const dbCategories = Array.from(
    new Set(proofs.flatMap(p => (Array.isArray(p.tags) ? p.tags : [])))
  );
  const categories = ["All", ...dbCategories.slice(0, 6)];

  const filtered = proofs.filter(proof => {
    const matchSearch =
      !search ||
      proof.title?.toLowerCase().includes(search.toLowerCase()) ||
      proof.description?.toLowerCase().includes(search.toLowerCase()) ||
      (Array.isArray(proof.tags) && proof.tags.some(t => t.toLowerCase().includes(search.toLowerCase())));
    const matchCat =
      activeCategory === "All" ||
      (Array.isArray(proof.tags) && proof.tags.some(t =>
        t.toLowerCase() === activeCategory.toLowerCase()
      ));
    return matchSearch && matchCat;
  });

  return (
    <div className="min-h-screen">
      <style>{FONTS}{`
        * { font-family: 'DM Sans', sans-serif; }
        .font-display { font-family: 'Barlow Condensed', sans-serif; }

        .arch-input {
          font-family: 'DM Sans', sans-serif;
          width: 100%;
          background: rgba(24,24,27,0.8);
          border: 1px solid rgba(63,63,70,0.7);
          border-radius: 10px;
          padding: 0 1rem 0 3rem;
          height: 46px;
          font-size: 0.875rem;
          color: #e4e4e7;
          font-weight: 300;
          outline: none;
          transition: border-color 0.18s ease;
        }
        .arch-input::placeholder { color: #52525b; font-weight: 300; }
        .arch-input:focus { border-color: rgba(225,29,72,0.4); }

        .cat-pill {
          font-family: 'Barlow Condensed', sans-serif;
          font-weight: 700;
          font-size: 0.68rem;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          white-space: nowrap;
          padding: 6px 14px;
          border-radius: 6px;
          border: 1px solid rgba(63,63,70,0.7);
          color: #71717a;
          background: rgba(24,24,27,0.6);
          transition: all 0.16s ease;
          cursor: pointer;
        }
        .cat-pill:hover { border-color: rgba(225,29,72,0.35); color: #e4e4e7; }
        .cat-pill.active { background: #E11D48; border-color: #E11D48; color: #fff; }

        .view-btn {
          width: 34px; height: 34px;
          border-radius: 7px;
          display: flex; align-items: center; justify-content: center;
          transition: all 0.15s ease;
          color: #52525b;
        }
        .view-btn.active { background: #E11D48; color: #fff; }
        .view-btn:not(.active):hover { background: rgba(63,63,70,0.6); color: #e4e4e7; }

        /* ── Grid card ── */
        .proof-card-grid {
          background: rgba(24,24,27,0.85);
          border: 1px solid rgba(63,63,70,0.65);
          border-radius: 12px;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          transition: border-color 0.2s ease, transform 0.2s ease;
          height: 100%;
        }
        .proof-card-grid:hover { border-color: rgba(225,29,72,0.25); transform: translateY(-2px); }
        .proof-card-grid:hover .card-title { color: #E11D48; }

        .proof-card-grid .thumb {
          height: 180px;
          overflow: hidden;
          position: relative;
          background: #18181b;
          flex-shrink: 0;
        }
        .proof-card-grid .thumb img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.5s ease; }
        .proof-card-grid:hover .thumb img { transform: scale(1.05); }
        .proof-card-grid .thumb-overlay {
          position: absolute; inset: 0;
          background: linear-gradient(to top, rgba(9,9,11,0.75) 0%, transparent 55%);
        }

        /* ── List card ── */
        .proof-card-list {
          background: rgba(24,24,27,0.85);
          border: 1px solid rgba(63,63,70,0.65);
          border-radius: 10px;
          overflow: hidden;
          display: flex;
          flex-direction: row;
          align-items: stretch;
          transition: border-color 0.18s ease;
        }
        .proof-card-list:hover { border-color: rgba(225,29,72,0.25); }
        .proof-card-list:hover .card-title { color: #E11D48; }

        .proof-card-list .list-thumb {
          width: 100px;
          flex-shrink: 0;
          overflow: hidden;
          position: relative;
          background: #18181b;
        }
        @media (min-width: 640px) { .proof-card-list .list-thumb { width: 130px; } }
        .proof-card-list .list-thumb img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.5s ease; }
        .proof-card-list:hover .list-thumb img { transform: scale(1.05); }

        .card-title {
          font-family: 'Barlow Condensed', sans-serif;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.03em;
          line-height: 1.15;
          color: #e4e4e7;
          transition: color 0.18s ease;
        }

        .tag-chip {
          font-family: 'Barlow Condensed', sans-serif;
          font-weight: 700;
          font-size: 0.62rem;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          padding: 2px 8px;
          border-radius: 4px;
          border-width: 1px;
          border-style: solid;
        }

        .scroll-hide { scrollbar-width: none; -ms-overflow-style: none; }
        .scroll-hide::-webkit-scrollbar { display: none; }

        .count-badge {
          font-family: 'Barlow Condensed', sans-serif;
          font-weight: 700;
          font-size: 0.65rem;
          letter-spacing: 0.1em;
          text-transform: uppercase;
        }
      `}</style>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">

        {/* ── Header ── */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 mb-10">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-[10px] font-display font-700 tracking-[0.2em] uppercase text-rose-500 border border-rose-500/20 bg-rose-500/5 px-3 py-1.5 rounded-full">
              <ArchiveIcon className="h-3 w-3" />
              Community Archive
            </div>
            <h1 className="font-display font-900 text-5xl sm:text-6xl uppercase tracking-tight leading-none text-white">
              The <span className="text-rose-500">Archive</span>
            </h1>
            <p className="font-body text-sm text-zinc-500 font-light max-w-lg leading-relaxed">
              Verified collection of community milestones, achievements, and documented facts.
            </p>
          </div>

          {/* View toggle + count */}
          <div className="flex items-center gap-3 shrink-0">
            {!loading && (
              <span className="count-badge text-zinc-600">
                {filtered.length} / {proofs.length} entries
              </span>
            )}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-zinc-900 border border-zinc-800/70">
              <button onClick={() => setViewMode("grid")} className={`view-btn ${viewMode === "grid" ? "active" : ""}`} title="Grid view">
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button onClick={() => setViewMode("list")} className={`view-btn ${viewMode === "list" ? "active" : ""}`} title="List view">
                <ListIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* ── Search + filters row ── */}
        <div className="space-y-3 mb-8">
          {/* Search */}
          <div className="relative max-w-xl">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-600 pointer-events-none" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="arch-input"
              placeholder="Search proofs, keywords, tags..."
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-zinc-400 text-lg leading-none"
              >
                ×
              </button>
            )}
          </div>

          {/* Category pills */}
          <div className="flex gap-2 overflow-x-auto scroll-hide pb-1">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`cat-pill ${activeCategory === cat ? "active" : ""}`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* ── Divider ── */}
        <div className="h-px mb-8" style={{ background: "linear-gradient(to right, rgba(225,29,72,0.3), rgba(63,63,70,0.4), transparent)" }} />

        {/* ── Content ── */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 gap-4 text-zinc-600">
            <Loader2 className="h-7 w-7 text-rose-500 animate-spin" />
            <span className="font-display font-700 text-xs uppercase tracking-[0.2em]">Loading archive...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center space-y-3 border border-dashed border-zinc-800 rounded-2xl">
            <Filter className="h-9 w-9 text-zinc-700 mx-auto" />
            <p className="font-display font-700 text-xs uppercase tracking-widest text-zinc-600">
              {proofs.length === 0 ? "No entries published yet" : "No results found"}
            </p>
            {search || activeCategory !== "All" ? (
              <button
                onClick={() => { setSearch(""); setActiveCategory("All"); }}
                className="text-xs text-rose-500 underline underline-offset-2 font-body"
              >
                Clear filters
              </button>
            ) : null}
          </div>
        ) : viewMode === "grid" ? (
          <GridView proofs={filtered} />
        ) : (
          <ListView proofs={filtered} />
        )}
      </div>
    </div>
  );
}

/* ─── Grid View ──────────────────────────────────────────────── */
function GridView({ proofs }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      <AnimatePresence mode="popLayout">
        {proofs.map((proof, i) => {
          const thumb = Array.isArray(proof.image_urls) && proof.image_urls[0];
          const primaryTag = Array.isArray(proof.tags) && proof.tags[0];
          const date = proof.created_at
            ? new Date(proof.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
            : null;

          return (
            <motion.div
              key={proof.$id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.2, delay: Math.min(i * 0.04, 0.35) }}
              className="h-full"
            >
              <Link to={`/archive/${proof.$id}`} className="proof-card-grid block h-full">
                {/* Thumbnail */}
                <div className="thumb">
                  {thumb ? (
                    <img src={thumb} alt={proof.title} />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <ImageIcon className="h-7 w-7 text-zinc-700" />
                    </div>
                  )}
                  <div className="thumb-overlay" />
                  {/* Tag badge over image */}
                  {primaryTag && (
                    <div className="absolute bottom-2.5 left-3 z-10">
                      <span className={`tag-chip ${tagClr(primaryTag)}`}>{primaryTag}</span>
                    </div>
                  )}
                </div>

                {/* Body */}
                <div className="p-4 flex flex-col gap-2 flex-1">
                  <h3 className="card-title text-base sm:text-lg line-clamp-2">{proof.title}</h3>
                  {date && (
                    <div className="flex items-center gap-1.5 mt-auto pt-1">
                      <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${tagDot(primaryTag)}`} />
                      <span className="font-body text-[11px] text-zinc-600 font-light">Verified {date}</span>
                    </div>
                  )}
                </div>
              </Link>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

/* ─── List View ──────────────────────────────────────────────── */
function ListView({ proofs }) {
  return (
    <div className="space-y-2.5">
      <AnimatePresence mode="popLayout">
        {proofs.map((proof, i) => {
          const thumb = Array.isArray(proof.image_urls) && proof.image_urls[0];
          const tags = Array.isArray(proof.tags) ? proof.tags : [];
          const primaryTag = tags[0];
          const date = proof.created_at
            ? new Date(proof.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
            : null;

          return (
            <motion.div
              key={proof.$id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.18, delay: Math.min(i * 0.03, 0.3) }}
            >
              <Link to={`/archive/${proof.$id}`} className="proof-card-list group block">
                {/* Thumbnail */}
                <div className="list-thumb">
                  {thumb ? (
                    <img src={thumb} alt={proof.title} />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-zinc-900">
                      <ImageIcon className="h-5 w-5 text-zinc-700" />
                    </div>
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0 p-3.5 sm:p-4 flex flex-col justify-center gap-1.5">
                  {/* Tags */}
                  {tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {tags.slice(0, 2).map(tag => (
                        <span key={tag} className={`tag-chip ${tagClr(tag)}`}>{tag}</span>
                      ))}
                    </div>
                  )}

                  <h3 className="card-title text-sm sm:text-base line-clamp-2">{proof.title}</h3>

                  {proof.description && (
                    <p className="font-body text-xs text-zinc-600 font-light line-clamp-1 hidden sm:block">{proof.description}</p>
                  )}

                  {date && (
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <Shield className="h-3 w-3 text-emerald-500 shrink-0" />
                      <span className="font-body text-[11px] text-zinc-600 font-light">Verified {date}</span>
                    </div>
                  )}
                </div>

                {/* Arrow */}
                <div className="px-3 sm:px-4 flex items-center shrink-0">
                  <ChevronRight className="h-4 w-4 text-zinc-700 group-hover:text-rose-500 transition-colors" />
                </div>
              </Link>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}