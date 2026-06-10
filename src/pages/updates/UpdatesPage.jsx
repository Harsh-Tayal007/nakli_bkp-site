/**
 * UpdatesPage — Redesigned (Cardless Timeline & Stabilized)
 * Fonts: Barlow Condensed (headings) + DM Sans (body)
 * Theme: Dark streetwear / community platform
 */

import { useState, useEffect } from "react";
import { Megaphone, Pin, Loader2, Calendar, ChevronDown, Zap } from "lucide-react";
import { sortUpdateLogs, updateLogsService } from "@/services/updates/updateLogsService";
import { motion, AnimatePresence } from "framer-motion";
import { Capacitor } from "@capacitor/core";
import DOMPurify from "dompurify";

/* Google Fonts injection */
const FONTS = `@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;600;700;800;900&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,300&display=swap');`;

const TAG_CLR = {
  feature: { pill: "bg-sky-500/12 text-sky-400 border-sky-500/35", dot: "#38bdf8" },
  fix: { pill: "bg-emerald-500/12 text-emerald-400 border-emerald-500/35", dot: "#34d399" },
  improvement: { pill: "bg-violet-500/12 text-violet-400 border-violet-500/35", dot: "#a78bfa" },
  breaking: { pill: "bg-rose-500/12 text-rose-400 border-rose-500/35", dot: "#fb7185" },
};

const TAG_LABELS = {
  feature: "Feature",
  fix: "Fix",
  improvement: "Improvement",
  breaking: "Breaking",
};

const DOT_COLORS = {
  feature: "#38bdf8",
  fix: "#34d399",
  improvement: "#a78bfa",
  breaking: "#fb7185",
};

function fmtDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function UpdatesPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeFilter, setActiveFilter] = useState("all");
  const [expandedLogId, setExpandedLogId] = useState(null);

  useEffect(() => {
    async function fetchLogs() {
      try {
        setLoading(true);
        const logType = Capacitor.isNativePlatform() ? "app" : "site";
        const data = await updateLogsService.list(true, logType);
        setLogs(sortUpdateLogs(data));
        setError(null);
      } catch (err) {
        setError("Unable to load latest updates. Please try again later.");
      } finally {
        setLoading(false);
      }
    }
    fetchLogs();
  }, []);

  const toggleExpand = (id) =>
    setExpandedLogId(prev => prev === id ? null : id);

  const filteredLogs = logs.filter(log =>
    activeFilter === "all" ? true : log.tags?.includes(activeFilter)
  );

  const getCount = (f) =>
    f === "all" ? logs.length : logs.filter(l => l.tags?.includes(f)).length;

  const filterTabs = [
    { id: "all", label: "All" },
    { id: "feature", label: "Features" },
    { id: "fix", label: "Fixes" },
    { id: "improvement", label: "Improvements" },
    { id: "breaking", label: "Breaking" },
  ];

  return (
    <div className="min-h-screen" style={{ background: '#0d0d10' }}>
      <style>{FONTS}{`
        .font-display { font-family: 'Barlow Condensed', sans-serif; }
        .font-body    { font-family: 'DM Sans', sans-serif; }
        * { font-family: 'DM Sans', sans-serif; }

        .update-body { font-family: 'DM Sans', sans-serif; }
        .update-body h1 { font-family: 'Barlow Condensed', sans-serif; font-size: 1.35rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.02em; margin: 0.85rem 0 0.4rem; color: #fff; }
        .update-body h2 { font-family: 'Barlow Condensed', sans-serif; font-size: 1.15rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.02em; margin: 0.75rem 0 0.4rem; color: #fff; }
        .update-body h3 { font-family: 'Barlow Condensed', sans-serif; font-size: 1rem; font-weight: 700; margin: 0.65rem 0 0.3rem; color: #fff; }
        .update-body p  { margin-bottom: 0.875rem; line-height: 1.75; font-size: 0.875rem; font-weight: 300; color: #e4e4e7; }
        .update-body ul { list-style-type: disc; margin-left: 1.25rem; margin-bottom: 0.875rem; font-size: 0.875rem; line-height: 1.75; color: #e4e4e7; }
        .update-body ol { list-style-type: decimal; margin-left: 1.25rem; margin-bottom: 0.875rem; font-size: 0.875rem; line-height: 1.75; color: #e4e4e7; }
        .update-body li { margin-bottom: 0.25rem; }
        .update-body blockquote { border-left: 2px solid #E11D48; padding-left: 0.875rem; color: #a1a1aa; font-style: italic; margin: 1rem 0; }
        .update-body a { color: #E11D48; text-decoration: underline; }
        .update-body strong { font-weight: 600; color: #fff; }

        .filter-pill-btn { transition: all 0.18s ease; }
        .filter-pill-btn.active { background: #E11D48; border-color: #E11D48; color: #fff; }
        .filter-pill-btn:not(.active):hover { border-color: rgba(225,29,72,0.4); color: #e4e4e7; }

        .version-badge { font-family: 'Barlow Condensed', sans-serif; font-weight: 700; letter-spacing: 0.06em; font-size: 0.7rem; }
        .tag-pill { font-family: 'Barlow Condensed', sans-serif; font-weight: 700; letter-spacing: 0.08em; font-size: 0.65rem; }
      `}</style>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-10 relative">
        {/* Background radial glow */}
        <div className="pointer-events-none select-none absolute top-0 right-0 w-[360px] h-[360px] rounded-full bg-rose-500/5 blur-[90px]" />

        {/* ── Header ── */}
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 text-[11px] font-display font-bold tracking-[0.18em] uppercase text-rose-500 border border-rose-500/20 bg-rose-500/5 px-3 py-1.5 rounded-full">
            <Zap className="h-3 w-3 fill-rose-500" />
            Changelog
          </div>
          <div>
            <h1 className="font-display font-black text-4xl sm:text-5xl uppercase tracking-tight leading-none text-white">
              System
              <span className="text-rose-500"> Updates</span>
            </h1>
            <p className="mt-3 font-body text-sm text-zinc-400 font-light max-w-md leading-relaxed">
              New features, improvements, and fixes shipped to the HailBantai fan platform, tracked in real time.
            </p>
          </div>
        </div>

        {/* ── Filters ── */}
        {!loading && !error && logs.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {filterTabs.map(tab => {
              const count = getCount(tab.id);
              const isActive = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveFilter(tab.id)}
                  className={`filter-pill-btn font-display font-bold text-[11px] uppercase tracking-[0.1em] px-3.5 py-1.5 rounded-full border flex items-center gap-2 ${isActive
                      ? "active"
                      : "border-zinc-800 text-zinc-400 bg-zinc-900/40"
                    }`}
                >
                  {tab.label}
                  <span className={`text-[10px] font-body font-semibold px-1.5 py-0.5 rounded-full ${isActive ? "bg-white/20" : "bg-zinc-800/80 text-zinc-500"
                    }`}>{count}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* ── Content ── */}
        {loading ? (
          <div className="py-20 flex flex-col items-center gap-4 text-zinc-500">
            <Loader2 className="h-7 w-7 text-rose-500 animate-spin" />
            <span className="font-display font-bold text-sm uppercase tracking-widest">Loading changelogs...</span>
          </div>
        ) : error ? (
          <div className="p-6 bg-rose-500/8 border border-rose-500/15 rounded-xl text-rose-400 text-sm font-body font-light text-center">
            {error}
          </div>
        ) : logs.length === 0 ? (
          <div className="py-16 text-center border border-dashed border-zinc-800/60 rounded-2xl space-y-3">
            <Megaphone className="h-10 w-10 mx-auto text-rose-500/30" />
            <p className="font-display font-bold uppercase tracking-widest text-xs text-zinc-650">Nothing shipped yet</p>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-zinc-800/60 rounded-2xl space-y-2">
            <p className="font-body text-xs text-zinc-500">Nothing under this filter.</p>
            <button onClick={() => setActiveFilter("all")} className="text-xs text-rose-500 underline underline-offset-2 font-semibold">
              View all updates
            </button>
          </div>
        ) : (
          <div className="relative pl-5 border-l border-zinc-800/50 ml-1.5">
            <div className="space-y-4">
              <AnimatePresence mode="popLayout">
                {filteredLogs.map((log, index) => {
                  const isExpanded = expandedLogId === log.$id;
                  const tag = log.tags?.[0];
                  const dotColor = DOT_COLORS[tag] || "#52525b";

                  return (
                    <motion.article
                      key={log.$id}
                      layout
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.22, delay: Math.min(index * 0.04, 0.3) }}
                      className="relative py-6 border-b border-zinc-900/50 last:border-b-0 first:pt-0"
                    >
                      {/* Timeline dot centered on 1px border. left: -26px centers a 10px dot (5px radius + 20px padding + 1px border) */}
                      <div
                        className="absolute w-2.5 h-2.5 rounded-full border border-zinc-950 bg-zinc-950"
                        style={{
                          left: "-26px",
                          top: log.pinned ? "42px" : "20px", // adjust vertical center based on presence of pinned row
                          boxShadow: `0 0 0 2px ${dotColor}`,
                          transition: "top 0.22s ease",
                        }}
                      />

                      {/* Pinned entry: inline row above header content */}
                      {log.pinned && (
                        <div className="flex items-center gap-1.5 mb-2 text-[9px] font-display font-bold tracking-[0.14em] uppercase text-amber-500">
                          <Pin className="h-2.5 w-2.5 rotate-45 fill-current" />
                          Pinned
                        </div>
                      )}

                      {/* Header — clickable to expand */}
                      <div
                        onClick={() => toggleExpand(log.$id)}
                        className="flex items-start justify-between gap-3 cursor-pointer select-none"
                      >
                        <div className="flex-1 min-w-0 space-y-1.5">
                          {/* Meta row */}
                          <div className="flex flex-wrap items-center gap-2">
                            {log.version && (
                              <span className="version-badge bg-zinc-800/80 border border-zinc-700 text-zinc-200 px-2 py-0.5 rounded">
                                v{log.version}
                              </span>
                            )}
                            <span className="font-body text-[11px] text-zinc-400 flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {fmtDate(log.publishedAt || log.created_at || log.$createdAt)}
                            </span>
                          </div>

                          {/* Title */}
                          <h2 className="font-display font-black text-xl sm:text-2xl uppercase tracking-tight text-zinc-100 leading-snug hover:text-rose-500 transition-colors">
                            {log.title}
                          </h2>

                          {/* Tags */}
                          {log.tags?.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {log.tags.map(tag => (
                                <span key={tag} className={`tag-pill px-2 py-0.5 rounded border uppercase ${TAG_CLR[tag]?.pill || "bg-zinc-900 border-zinc-850 text-zinc-400"}`}>
                                  {TAG_LABELS[tag] || tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Chevron */}
                        <motion.div
                          animate={{ rotate: isExpanded ? 180 : 0 }}
                          transition={{ duration: 0.2 }}
                          className="text-zinc-650 mt-1 shrink-0 p-1 hover:text-rose-500 transition-colors"
                        >
                          <ChevronDown className="h-4 w-4" />
                        </motion.div>
                      </div>

                      {/* Expandable body - wrapper controls height & opacity */}
                      <motion.div
                        initial={false}
                        animate={{ height: isExpanded ? "auto" : 0, opacity: isExpanded ? 1 : 0 }}
                        transition={{ duration: 0.28, ease: "easeInOut" }}
                        className="overflow-hidden"
                      >
                        {/* Paddings are on the container, which is zeroed out on top when collapsed */}
                        <div className="px-0 sm:px-1 pb-2 border-t border-zinc-900/50 mt-4" style={{ paddingTop: isExpanded ? "1rem" : 0 }}>
                          <div
                            className="update-body text-zinc-350"
                            dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(log.body) }}
                          />
                        </div>
                      </motion.div>
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default UpdatesPage;