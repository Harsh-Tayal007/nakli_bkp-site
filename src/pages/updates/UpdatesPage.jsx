import { useState, useEffect } from "react";
import { Megaphone, Pin, Loader2, Calendar, Award, ChevronDown } from "lucide-react";
import { sortUpdateLogs, updateLogsService } from "@/services/updates/updateLogsService";
import { motion, AnimatePresence } from "framer-motion";

const TAG_CLR = {
  feature:     "bg-blue-500/15 text-blue-400 border border-blue-500/30",
  fix:         "bg-green-500/15 text-green-400 border border-green-500/30",
  improvement: "bg-purple-500/15 text-purple-400 border border-purple-500/30",
  breaking:    "bg-red-500/15 text-red-400 border border-red-500/30",
};

const TAG_LABELS = {
  feature: "Feature",
  fix: "Fix",
  improvement: "Improvement",
  breaking: "Breaking Change"
};

function fmtDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  });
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
        const data = await updateLogsService.list(true); // onlyPublished = true
        const sorted = sortUpdateLogs(data);
        setLogs(sorted);
        setError(null);
      } catch (err) {
        console.error("Failed to load updates:", err);
        setError("Unable to load latest updates. Please try again later.");
      } finally {
        setLoading(false);
      }
    }
    fetchLogs();
  }, []);

  const toggleExpand = (id) => {
    setExpandedLogId(prevId => prevId === id ? null : id);
  };

  // Filter logs based on active tab
  const filteredLogs = logs.filter(log => {
    if (activeFilter === "all") return true;
    return log.tags && log.tags.includes(activeFilter);
  });

  // Calculate tag counts for filters
  const getFilterCount = (filter) => {
    if (filter === "all") return logs.length;
    return logs.filter(log => log.tags && log.tags.includes(filter)).length;
  };

  const filterTabs = [
    { id: "all", label: "All Updates" },
    { id: "feature", label: "Features" },
    { id: "fix", label: "Fixes" },
    { id: "improvement", label: "Improvements" },
    { id: "breaking", label: "Breaking" }
  ];

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl min-h-screen space-y-8">
      {/* CSS overrides for TipTap rich text inside updates */}
      <style>{`
        .update-body h1 { font-size: 1.35rem; font-weight: 800; margin-top: 1.25rem; margin-bottom: 0.5rem; color: #fff; }
        .update-body h2 { font-size: 1.15rem; font-weight: 700; margin-top: 1rem; margin-bottom: 0.5rem; color: #fff; }
        .update-body h3 { font-size: 1rem; font-weight: 600; margin-top: 0.75rem; margin-bottom: 0.5rem; color: #fff; }
        .update-body p { margin-bottom: 0.75rem; line-height: 1.6; font-size: 0.875rem; }
        .update-body ul { list-style-type: disc; margin-left: 1.25rem; margin-bottom: 0.75rem; font-size: 0.875rem; }
        .update-body ol { list-style-type: decimal; margin-left: 1.25rem; margin-bottom: 0.75rem; font-size: 0.875rem; }
        .update-body blockquote { border-left: 3px solid #E11D48; padding-left: 0.875rem; color: #a1a1aa; font-style: italic; margin: 1rem 0; font-size: 0.875rem; }
        .update-body a { color: #E11D48; text-decoration: underline; }
        .update-body strong { font-weight: 700; color: #fff; }
      `}</style>

      {/* Header */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 bg-primary/10 border border-primary/20 px-3 py-1.5 rounded-full text-xs font-black text-primary tracking-wider uppercase">
          <Megaphone className="h-3.5 w-3.5" /> Site Update Logs
        </div>
        <h1 className="text-4xl md:text-5xl font-black font-heading tracking-tight">
          System <span className="bg-gradient-to-r from-primary to-orange-500 bg-clip-text text-transparent">Changelogs</span>
        </h1>
        <p className="text-muted-foreground text-sm max-w-xl mx-auto">
          Stay up to date with new features, improvements, and fixes deployed on the HailBantai fan platform.
        </p>
      </div>

      {/* Filters */}
      {!loading && !error && logs.length > 0 && (
        <div className="flex flex-wrap justify-center gap-2 border-b border-border/40 pb-4">
          {filterTabs.map((tab) => {
            const count = getFilterCount(tab.id);
            return (
              <button
                key={tab.id}
                onClick={() => setActiveFilter(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border flex items-center gap-2 ${
                  activeFilter === tab.id
                    ? "bg-primary text-primary-foreground border-primary shadow-lg shadow-primary/20 scale-[1.02]"
                    : "bg-card/40 border-border text-muted-foreground hover:text-foreground hover:bg-muted/40"
                }`}
              >
                <span>{tab.label}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                  activeFilter === tab.id
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "bg-muted/80 text-muted-foreground"
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main List */}
      <div className="space-y-6">
        {loading ? (
          <div className="py-24 flex flex-col justify-center items-center gap-4 text-muted-foreground text-sm">
            <Loader2 className="h-8 w-8 text-primary animate-spin" />
            <span className="font-bold">Fetching latest changelogs...</span>
          </div>
        ) : error ? (
          <div className="p-8 text-center bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400 text-sm max-w-md mx-auto">
            {error}
          </div>
        ) : logs.length === 0 ? (
          <div className="py-20 text-center border border-dashed border-border rounded-2xl max-w-md mx-auto space-y-3">
            <Megaphone className="h-10 w-10 mx-auto text-muted-foreground/30" />
            <h3 className="font-bold text-sm">No updates published yet</h3>
            <p className="text-xs text-muted-foreground px-4">
              Check back soon! Deploys and release notes will be posted here by system administrators.
            </p>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="py-16 text-center border border-dashed border-border rounded-2xl max-w-md mx-auto space-y-2">
            <h3 className="font-bold text-xs text-muted-foreground">No logs found under this filter</h3>
            <button
              onClick={() => setActiveFilter("all")}
              className="text-xs text-primary underline underline-offset-2 font-semibold"
            >
              Show all updates
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <AnimatePresence mode="popLayout">
              {filteredLogs.map((log, index) => {
                const isExpanded = expandedLogId === log.$id;
                return (
                  <motion.article
                    key={log.$id}
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -15 }}
                    transition={{ duration: 0.25, delay: Math.min(index * 0.05, 0.4) }}
                    className={`group relative bg-card border rounded-2xl p-6 md:p-8 transition-all hover:border-primary/20 ${
                      log.pinned
                        ? "border-amber-500/30 shadow-[0_0_25px_rgba(245,158,11,0.06)] bg-gradient-to-br from-card via-card to-amber-500/[0.01]"
                        : "border-border shadow-sm"
                    }`}
                  >
                    {/* Pinned Glow Badge */}
                    {log.pinned && (
                      <div className="absolute top-0 right-8 -translate-y-1/2 bg-amber-500 text-black px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow-md shadow-amber-500/20">
                        <Pin className="h-3 w-3 fill-current rotate-45" />
                        <span>Pinned</span>
                      </div>
                    )}

                    {/* Header info */}
                    <div
                      onClick={() => toggleExpand(log.$id)}
                      className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/40 pb-4 cursor-pointer select-none"
                    >
                      <div className="space-y-1 flex-1 min-w-0">
                        <h2 className="text-xl font-heading font-black tracking-tight group-hover:text-primary transition-colors flex items-center gap-2">
                          {log.title}
                        </h2>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground font-semibold">
                          {log.version && (
                            <span className="bg-primary/10 border border-primary/20 text-primary px-2 py-0.5 rounded-lg text-[11px] font-black">
                              v{log.version}
                            </span>
                          )}
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-muted-foreground/60" />
                            {fmtDate(log.publishedAt || log.created_at || log.$createdAt)}
                          </span>
                        </div>
                      </div>

                      {/* Tag list and Expand Chevron */}
                      <div className="flex items-center gap-4 flex-shrink-0">
                        {log.tags && log.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 flex-shrink-0 md:justify-end">
                            {log.tags.map(tag => (
                              <span
                                key={tag}
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                  TAG_CLR[tag] || "bg-muted border border-border text-muted-foreground"
                                }`}
                              >
                                {TAG_LABELS[tag] || tag}
                              </span>
                            ))}
                          </div>
                        )}
                        
                        <motion.div
                          animate={{ rotate: isExpanded ? 180 : 0 }}
                          transition={{ duration: 0.2 }}
                          className="text-muted-foreground/60 group-hover:text-primary transition-colors"
                        >
                          <ChevronDown className="h-5 w-5" />
                        </motion.div>
                      </div>
                    </div>

                    {/* HTML Content Body with Smooth Expand Animation */}
                    <motion.div
                      initial={false}
                      animate={{
                        height: isExpanded ? "auto" : 0,
                        opacity: isExpanded ? 1 : 0
                      }}
                      transition={{ duration: 0.3, ease: "easeInOut" }}
                      className="overflow-hidden"
                    >
                      <div
                        className="update-body text-muted-foreground prose prose-sm max-w-none break-words leading-relaxed pt-5"
                        navy-theme="true"
                        dangerouslySetInnerHTML={{ __html: log.body }}
                      />
                    </motion.div>
                  </motion.article>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}

export default UpdatesPage;
