import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey } from "@/lib/queryCache";
import { useAuthStore } from "@/store/useAuthStore";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight, Download, LogIn, LayoutDashboard, Database, Flame, ChevronRight, X, Loader2
} from "lucide-react";
import { databases } from "@/lib/appwrite";
import { apkService } from "@/services/updates/apkService";
import { mockupService } from "@/services/updates/mockupService";
import { SmartphoneMockup } from "@/components/landing/SmartphoneMockup";
import { analytics } from "@/lib/analytics";
import { Capacitor } from "@capacitor/core";
import { LandingSections, AndroidAppAlert, PageBackground } from "../../components/landing/LandingSections";
import { useRef } from "react";
import { HeroSection } from "../../components/landing/HeroSection";

const DATABASE_ID = "nakli_bkp_db";

/* ─── Defaults ─────────────────────────────────────────────────── */
const DEFAULT_CONFIG = {
  hero: {
    badge: "Archiving Community Truth",
    heading: "WELCOME TO",
    subheading: "Showcasing milestones, achievements, charity work, and verified facts. Built by the fans, for the culture.",
    ctaPrimary: { text: "Explore Archive", href: "/archive" },
    ctaSecondary: { text: "Take the Quiz", href: "/quiz" },
  },
  sections: { hero: true }
};

/* ─── Sub-component: Step Cards in Golden Timeline ─── */
function StepCard({ number, title, children, isExpanded, onToggle }) {
  return (
    <div className="flex gap-4 group">
      {/* Circle Timeline Bullet */}
      <div className="flex flex-col items-center">
        <div className="w-8 h-8 rounded-full bg-primary text-white font-extrabold flex items-center justify-center text-xs shadow-md shadow-rose-500/10 border border-primary/20 shrink-0 select-none">
          {number}
        </div>
        <div className="w-0.5 flex-1 bg-gradient-to-b from-primary/30 to-transparent my-1 min-h-[30px]" />
      </div>
      {/* Content Container */}
      <div
        onClick={onToggle}
        className="flex-1 p-4 rounded-xl bg-[#111113] border border-white/5 hover:border-primary/20 hover:shadow-lg hover:shadow-primary/4 transition-all duration-300 cursor-pointer mb-4 text-left"
      >
        <div className="flex items-center justify-between">
          <h4 className="text-xs sm:text-sm font-bold text-white font-sans">{title}</h4>
          <span className="text-[9px] text-[#E11D48] font-mono uppercase tracking-wider hidden sm:inline-block">
            {isExpanded ? "Collapse info" : "Details"}
          </span>
        </div>
        <AnimatePresence initial={false}>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
              className="overflow-hidden"
            >
              <p className="text-xs text-zinc-400 mt-2 leading-relaxed font-sans">{children}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ─── Sub-component: Past Releases Sliding Drawer ─── */
function PastReleasesDrawer({ open, onClose, releases, onDownload, downloadingFileId, onDownloadApk }) {
  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Blur Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm"
          />
          {/* Slide Drawer Panel */}
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 350, damping: 35 }}
            className="fixed inset-y-0 right-0 z-[110] w-full sm:w-[380px] bg-[#0e0e10] border-l border-white/5 shadow-2xl flex flex-col justify-between"
            style={{
              paddingTop: "calc(1rem + env(safe-area-inset-top, 0px))",
              paddingBottom: "calc(1rem + env(safe-area-inset-bottom, 0px))"
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
              <div>
                <h3 className="font-heading font-black text-lg text-white">Changelog & History</h3>
                <p className="text-[9px] font-mono uppercase tracking-wider text-[#E11D48] mt-0.5">Past APK Releases</p>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Release Version List */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4 scrollbar-none">
              {releases.map((rel) => (
                <div
                  key={rel.$id}
                  className="p-4 rounded-xl bg-white/[0.02] border border-white/5 hover:border-primary/10 transition-all duration-300"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-bold text-white font-sans">Version v{rel.version}</span>
                    <span className="text-[9px] text-zinc-500 font-mono">
                      {rel.uploadedAt ? new Date(rel.uploadedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "Beta"}
                    </span>
                  </div>

                  {rel.releaseNotes && (() => {
                    const lines = rel.releaseNotes.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
                    if (lines.length <= 1) {
                      const cleanLine = rel.releaseNotes.replace(/^[\s-•*]+/, "").trim();
                      return <p className="text-xs text-zinc-400 leading-relaxed font-sans mb-3">{cleanLine}</p>;
                    }
                    return (
                      <ul className="space-y-1.5 mb-3 list-none">
                        {lines.map((line, idx) => {
                          const cleanLine = line.replace(/^[\s-•*]+/, "").trim();
                          if (!cleanLine) return null;
                          return (
                            <li key={idx} className="flex items-start gap-2 text-xs text-zinc-400 leading-relaxed font-sans">
                              <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#E11D48] mt-1.5 shrink-0 animate-pulse" />
                              <span>{cleanLine}</span>
                            </li>
                          );
                        })}
                      </ul>
                    );
                  })()}

                  <div className="flex items-center justify-between border-t border-white/5 pt-3">
                    <span className="text-[9px] text-zinc-500 font-mono">Size: {rel.fileSize || "14MB"}</span>
                    <button
                      onClick={() => {
                        onDownload(rel.version);
                        onDownloadApk(rel.fileId, `${rel.name || 'HailBantai'}-v${rel.version}.apk`);
                      }}
                      disabled={downloadingFileId === rel.fileId}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E11D48]/10 hover:bg-[#E11D48] hover:text-white font-semibold text-[10px] text-[#E11D48] transition-all duration-300 disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {downloadingFileId === rel.fileId ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Download className="h-3 w-3" />
                      )}
                      {downloadingFileId === rel.fileId ? "Downloading..." : "Download APK"}
                    </button>
                  </div>
                </div>
              ))}
              {releases.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full py-16 text-center text-zinc-500">
                  <Database className="h-8 w-8 opacity-20 mb-2" />
                  <p className="text-xs">No older releases found.</p>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

/* ─── Main Component ─── */
export function Home() {
  const [cfg, setCfg] = useState(DEFAULT_CONFIG);
  const { user, profile } = useAuthStore();

  const [latestApk, setLatestApk] = useState(null);
  const [pastReleases, setPastReleases] = useState([]);
  const [mockupConfig, setMockupConfig] = useState(null);

  const [expandedStep, setExpandedStep] = useState(1);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [downloadingFileId, setDownloadingFileId] = useState(null);

  const downloadApkFile = async (fileId, fileName) => {
    if (downloadingFileId) return;
    setDownloadingFileId(fileId);
    try {
      const url = apkService.getDownloadUrl(fileId);
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch APK");
      const fetchedBlob = await res.blob();
      
      // Explicitly specify the correct APK MIME type so mobile browsers do not rename to .zip
      const blob = new Blob([fetchedBlob], { type: "application/vnd.android.package-archive" });
      const blobUrl = window.URL.createObjectURL(blob);
      
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = fileName.endsWith(".apk") ? fileName : `${fileName}.apk`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error("Fetch download failed, falling back to direct download:", err);
      const fallbackUrl = apkService.getDownloadUrl(fileId);
      const a = document.createElement("a");
      a.href = fallbackUrl;
      a.target = "_blank";
      a.click();
    } finally {
      setDownloadingFileId(null);
    }
  };

  const previewMode = window.location.search.includes("preview=1");
  const isNative = Capacitor.isNativePlatform();

  const downloadRef = useRef(null);
  // Intercept and prevent navigations away inside the admin preview iframe
  useEffect(() => {
    if (previewMode) {
      const blockNav = (e) => {
        const a = e.target.closest("a");
        if (a && a.href) {
          e.preventDefault();
          console.log("[Admin Preview] Blocked navigation escape:", a.href);
        }
      };
      document.addEventListener("click", blockNav, true);
      return () => document.removeEventListener("click", blockNav, true);
    }
  }, [previewMode]);

  /* Load configuration overrides from database */
  const { data: dbCfg, loading: configLoading } = useQuery(
    cacheKey("home", "config"),
    async () => {
      try {
        const doc = await databases.getDocument(DATABASE_ID, "homepage_config", "settings");
        if (doc && doc.config) {
          const parsed = JSON.parse(doc.config);
          return {
              animations: parsed.animations !== false,
              hero: {
                ...DEFAULT_CONFIG.hero,
                ...parsed.hero,
                ctaPrimary: { ...DEFAULT_CONFIG.hero.ctaPrimary, ...parsed.hero?.ctaPrimary },
                ctaSecondary: { ...DEFAULT_CONFIG.hero.ctaSecondary, ...parsed.hero?.ctaSecondary },
                stats: parsed.hero?.stats || DEFAULT_CONFIG.hero.stats,
                showStats: parsed.hero?.showStats !== false
              },
              sections: { ...DEFAULT_CONFIG.sections, ...parsed.sections },
              milestones: parsed.milestones || {},
              forum: parsed.forum || {},
              quiz: parsed.quiz || {},
              leaderboard: parsed.leaderboard || {},
              gallery: parsed.gallery || {},
              fanwall: parsed.fanwall || {},
              closingCta: parsed.closingCta || {},
              activeReleaseId: parsed.activeReleaseId ?? null
            };
        }
      } catch (e) {
        console.warn("Failed to fetch custom homepage section configurations.", e);
      }
      return null;
    },
    { ttl: 5 * 60 * 1000 }
  );

  useEffect(() => {
    if (dbCfg) {
      setCfg(dbCfg);
    }
  }, [dbCfg]);

  /* Load APK Releases & Mockup Config */
  useEffect(() => {
    (async () => {
      // 1. Fetch latest active release
      try {
        const latest = await apkService.getLatest();
        setLatestApk(latest);
      } catch (e) {
        console.warn("Could not query active package binary.", e);
      }

      // 2. Fetch past releases
      try {
        const listRes = await apkService.list(15, 0);
        setPastReleases(listRes.documents);
      } catch (e) {
        console.warn("Could not query past releases.", e);
      }

      // 3. Fetch mockup customization configuration
      try {
        const mConfig = await mockupService.getConfig();
        setMockupConfig(mConfig);
      } catch (e) {
        console.warn("Could not load smartphone mockup configuration.", e);
      }
    })();
  }, []);

  /* Dynamic SEO and browser accent tints */
  useEffect(() => {
    const prevTitle = document.title;
    document.title = "Download HailBantai App - Official BKP Street Network Android APK";

    let descMeta = document.querySelector('meta[name="description"]');
    let prevDesc = descMeta ? descMeta.getAttribute("content") : "";
    if (descMeta) {
      descMeta.setAttribute("content", "Get the official secure HailBantai Android App directly. Sync verified proof archives, quizzes, live streaks, and climbing the street leaderboards.");
    }

    let themeMeta = document.querySelector('meta[name="theme-color"]');
    let prevTheme = themeMeta ? themeMeta.getAttribute("content") : "";
    if (!themeMeta) {
      themeMeta = document.createElement("meta");
      themeMeta.setAttribute("name", "theme-color");
      document.head.appendChild(themeMeta);
    }
    themeMeta.setAttribute("content", "#09090b");

    return () => {
      document.title = prevTitle;
      if (descMeta && prevDesc) descMeta.setAttribute("content", prevDesc);
      if (themeMeta) {
        if (prevTheme) themeMeta.setAttribute("content", prevTheme);
        else themeMeta.remove();
      }
    };
  }, []);

  /* Analytics click trackers */
  const trackDownload = () => {
    analytics.track("APK download initiated", {
      version: latestApk?.version || "Unknown",
      fileId: latestApk?.fileId || "Unknown"
    });
  };

  const trackPastReleasesOpen = () => {
    setDrawerOpen(true);
    analytics.track("Past releases opened", {
      availableCount: pastReleases.length
    });
  };

  const trackVersionClick = (ver) => {
    analytics.track("APK version clicked", {
      version: ver
    });
  };

  const { hero, sections } = cfg;

  if (configLoading && !dbCfg) {
    return (
      <PageBackground>
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#09090B]">
          <Loader2 className="h-8 w-8 text-[#E11D48] animate-spin mb-3" />
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-500">Loading Bantai Portal...</span>
        </div>
      </PageBackground>
    );
  }

  return (
    <PageBackground>
      <div className="flex flex-col gap-0">
        <AndroidAppAlert downloadRef={downloadRef} />
        {previewMode && (
          <div className="w-full bg-[#E11D48]/10 border-b border-[#E11D48]/20 py-2 px-4 text-center text-[10px] font-mono text-[#E11D48] flex items-center justify-center gap-2 select-none z-50">
            <span className="relative flex h-1.5 w-1.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E11D48] opacity-75" />
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#E11D48]" />
            </span>
            Admin Preview — Interacting with this mobile frame will mirror live custom settings.
          </div>
        )}

        {/* ══ HERO ══════════════════════════════════════════════════ */}
        <HeroSection hero={hero} user={user} animations={cfg?.animations} />

        <LandingSections config={cfg} />

        {/* ══ APP DOWNLOAD GUIDE SECTION ════════════════════════════ */}
        {!isNative && (
          <section ref={downloadRef} className="py-16 px-6 relative border-t border-white/5">
            <div className="max-w-5xl mx-auto flex flex-col lg:flex-row items-center gap-12 lg:gap-16">

              {/* Tablet Breakpoint Re-ordering (Smartphone leads on md) - Suppressed in Admin Preview */}
              {!previewMode && (
                <div className="w-full lg:w-1/2 flex flex-col items-center justify-center order-1 md:order-1 lg:order-2 md:w-[70%] lg:w-1/2">

                  {/* Customizable Mockup Display */}
                  {mockupConfig ? (
                    <SmartphoneMockup
                      slides={mockupConfig.slides}
                      autoplayInterval={mockupConfig.autoplayInterval}
                      activeSlideIndex={mockupConfig.activeSlideIndex}
                      overlayEnabled={mockupConfig.overlayEnabled}
                      mode="public"
                    />
                  ) : (
                    /* Temporary visual spinner fallback screen bezel */
                    <div className="w-[280px] h-[570px] rounded-[3rem] border-8 border-zinc-800 bg-[#0c0c0e] flex items-center justify-center">
                      <Loader2 className="h-6 w-6 text-primary animate-spin" />
                    </div>
                  )}

                </div>
              )}

              {/* Left Column: Download & Steps Guide (Timeline) */}
              <div className={`w-full flex flex-col text-left order-2 md:order-2 lg:order-1 ${previewMode ? "lg:w-full lg:max-w-2xl mx-auto" : "lg:w-1/2"}`}>

                <div className="space-y-3 mb-8">
                  <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-primary font-bold">Android Application</span>
                  <h2 className="text-3xl font-black font-heading tracking-tight text-white leading-tight">
                    Download Secure APK Packages
                  </h2>
                  <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed font-sans">
                    Experience the premium, fluid interface directly on your mobile device. Sync verification proof logs, climbing streaks, and chat with fellow members without browser limitations.
                  </p>
                </div>

                {/* Step Timeline */}
                <div className="flex flex-col mb-8">
                  <StepCard
                    number="1"
                    title="Save APK Package File"
                    isExpanded={expandedStep === 1}
                    onToggle={() => setExpandedStep(expandedStep === 1 ? null : 1)}
                  >
                    Click the primary <strong>Download Latest APK</strong> button. Your web browser will start downloading the official secure binary installation package. File size is typically around 14MB.
                  </StepCard>

                  <StepCard
                    number="2"
                    title="Allow Install Unknown Apps"
                    isExpanded={expandedStep === 2}
                    onToggle={() => setExpandedStep(expandedStep === 2 ? null : 2)}
                  >
                    Go to device <strong>Settings</strong> → <strong>Security</strong> or <strong>Special App Access</strong> → <strong>Install Unknown Apps</strong>. Enable permission for your browser (e.g. Chrome) or file manager to authorize setup.
                  </StepCard>

                  <StepCard
                    number="3"
                    title="Launch Application Setup"
                    isExpanded={expandedStep === 3}
                    onToggle={() => setExpandedStep(expandedStep === 3 ? null : 3)}
                  >
                    Tap the completed file notification in your tray or find it in your downloads folder. Click <strong>Install</strong>, confirm permissions, and open the official HailBantai mobile street app!
                  </StepCard>
                </div>

                {/* Action buttons */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full">
                  {latestApk ? (
                    <button
                      onClick={(e) => {
                        trackDownload();
                        downloadApkFile(latestApk.fileId, `${latestApk.name || 'HailBantai'}-v${latestApk.version}.apk`);
                      }}
                      disabled={downloadingFileId === latestApk.fileId}
                      className="inline-flex items-center justify-center gap-2 px-8 h-12 rounded-xl bg-primary text-white font-bold text-sm shadow-lg shadow-rose-500/10 hover:scale-[1.02] active:scale-[0.98] transition-transform w-full sm:w-auto disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {downloadingFileId === latestApk.fileId ? (
                        <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                      ) : (
                        <Download className="h-4 w-4 shrink-0" />
                      )}
                      {downloadingFileId === latestApk.fileId ? "Downloading APK..." : `Download Latest APK (v${latestApk.version})`}
                    </button>
                  ) : (
                    /* Disabled Graceful Degradation State */
                    <button
                      disabled
                      className="inline-flex items-center justify-center gap-2 px-8 h-12 rounded-xl bg-zinc-800 text-zinc-500 font-bold text-sm cursor-not-allowed w-full sm:w-auto"
                    >
                      No active release available yet
                    </button>
                  )}

                  {pastReleases && pastReleases.length > 0 && (
                    <button
                      onClick={trackPastReleasesOpen}
                      className="inline-flex items-center justify-center gap-2 px-6 h-12 rounded-xl border border-white/10 bg-white/[0.02] text-white font-semibold text-sm hover:bg-white/[0.05] transition-all w-full sm:w-auto"
                    >
                      Past Releases & Notes
                    </button>
                  )}
                </div>

              </div>

            </div>
          </section>
        )}

        {/* ─── Sliding Past Releases Drawer ─── */}
        <PastReleasesDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          releases={pastReleases}
          onDownload={trackVersionClick}
          downloadingFileId={downloadingFileId}
          onDownloadApk={downloadApkFile}
        />

      </div>
    </PageBackground>
  );
}