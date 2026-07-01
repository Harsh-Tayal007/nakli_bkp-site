// src/pages/public/Home.jsx
import { useState, useEffect, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey } from "@/lib/queryCache";
import { useAuthStore } from "@/store/useAuthStore";
import { motion, AnimatePresence } from "framer-motion";
import { Download, Database, X, Loader2 } from "lucide-react";
import { databases } from "@/lib/appwrite";
import { apkService } from "@/services/updates/apkService";
import { mockupService } from "@/services/updates/mockupService";
import { SmartphoneMockup } from "@/components/landing/SmartphoneMockup";
import { analytics } from "@/lib/appEvents";
import { Capacitor } from "@capacitor/core";
import { LandingSections, AndroidAppAlert, PageBackground } from "../../components/landing/LandingSections";
import { HeroSection } from "../../components/landing/HeroSection";

const DATABASE_ID = "nakli_bkp_db";

const DEFAULT_CONFIG = {
  hero: {
    badge: "THE BIGGEST INDIAN HIPHOP FAN COMMUNITY",
    heading: "HAIL BANTAI",
    subheading: "Showcasing milestones, achievements, charity work, and verified facts. Built by the fans, for the culture.",
    ctaPrimary: { text: "Explore Archive", href: "/archive" },
    ctaSecondary: { text: "Take the Quiz", href: "/quiz" },
  },
  sections: { hero: true }
};

/* ─── Step Card ─── */
function StepCard({ number, title, children, isExpanded, onToggle }) {
  return (
    <div className="flex gap-4">
      <div className="flex flex-col items-center">
        <div
          className="w-8 h-8 rounded-full text-white font-extrabold flex items-center justify-center text-xs shrink-0 animate-pulse"
          style={{ background: "linear-gradient(135deg,#e11d48 0%,#f97316 100%)", boxShadow: "0 0 16px rgba(225,29,72,0.35)" }}
        >{number}</div>
        <div className="w-0.5 flex-1 bg-gradient-to-b from-[#e11d48]/45 to-transparent my-1 min-h-[30px]" />
      </div>
      <div
        onClick={onToggle}
        className="flex-1 p-4 rounded-xl cursor-pointer mb-4 text-left transition-all duration-300"
        style={{
          background: "rgba(255,255,255,0.025)",
          backdropFilter: "blur(12px)",
          border: isExpanded ? "1px solid rgba(225,29,72,0.2)" : "1px solid rgba(255,255,255,0.06)",
          boxShadow: isExpanded
            ? "0 8px 32px -8px rgba(225,29,72,0.12), inset 0 1px 1px rgba(255,255,255,0.04)"
            : "0 4px 16px -4px rgba(0,0,0,0.4), inset 0 1px 1px rgba(255,255,255,0.02)"
        }}
      >
        <div className="flex items-center justify-between">
          <h4 className="text-xs sm:text-sm font-bold text-white">{title}</h4>
          <span className="text-[9px] text-[#E11D48] font-mono uppercase tracking-wider hidden sm:block">
            {isExpanded ? "Collapse" : "Details"}
          </span>
        </div>
        <AnimatePresence initial={false}>
          {isExpanded && (
            <motion.div
              key="body"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="overflow-hidden"
            >
              <p className="text-xs text-zinc-400 mt-2 leading-relaxed">{children}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

const DETAILED_CHANGELOGS = {
  "1.8.0": [
    "Merchandise Carousel visibility toggle in Artist Hub Editor",
    "Chatroom status check fix — chatroom gating now loads correctly",
    "Merch carousel show/hide persisted to Appwrite artist profile"
  ],
  "1.7.0": [
    "In-App APK Installer",
    "Real-Time Download Progress Indicator",
    "Automatic Update Recovery System",
    "Smart Link Embedding in Chatrooms",
    "Spotify Track Previews",
    "YouTube Video Previews",
    "Forum Thread Preview Cards",
    "Fan Gallery Artwork Preview Cards",
    "Gesture-Safe Embedded Cards",
    "Unified Share Modal Across the Platform",
    "Shared Artwork Auto-Focus & Lightbox Opening",
    "Footer Navigation Redirect to About Page"
  ],
  "1.6.0": [
    "Save images from live chat, user profiles, and art gallery to device gallery",
    "Notification suppression fixed — no alerts when you're actively in chat",
    "Artist Hub redesigned with full-bleed banner, stats strip, and share button",
    "ArtistHub editor: upload/edit hero banner and stats strip",
    "Notification bell now shows max 5 previews",
    "Updates page UI overhauled with spacious timeline layout",
    "Message overlap issue fixed in chatroom",
    "Draft message improvements",
    "Push Service Worker chatroom gate improved"
  ],
  "1.5.0": [
    "Critical GPU rendering optimizations for fluid scroll animations",
    "Update stability enhancements for background download resume",
    "Notification system logic integration"
  ]
};

function renderChangelog(rel) {
  const versionKey = rel.version?.replace(/^v/i, "").trim();
  const customList = DETAILED_CHANGELOGS[versionKey];

  if (customList) {
    return (
      <ul className="list-disc pl-4 space-y-1 text-xs text-zinc-400 mb-3 font-medium">
        {customList.map((item, idx) => (
          <li key={idx} className="leading-relaxed">{item}</li>
        ))}
      </ul>
    );
  }

  const rawNotes = (rel.releaseNotes || "").replace(/^\[MANDATORY\]\s*/i, "").trim();
  if (!rawNotes) return null;

  const lines = rawNotes.split("\n").map(l => l.trim()).filter(Boolean);
  const isBulleted = lines.some(l => l.startsWith("•") || l.startsWith("-") || l.startsWith("*"));

  if (isBulleted) {
    return (
      <ul className="list-disc pl-4 space-y-1 text-xs text-zinc-400 mb-3 font-medium">
        {lines.map((line, idx) => {
          const cleanLine = line.replace(/^[•\-*]\s*/, "");
          return <li key={idx} className="leading-relaxed">{cleanLine}</li>;
        })}
      </ul>
    );
  }

  return (
    <p className="text-xs text-zinc-400 leading-relaxed mb-3 font-medium">
      {rawNotes}
    </p>
  );
}

/* ─── Past Releases Drawer ─── */
function PastReleasesDrawer({ open, onClose, releases, onDownload, downloadingFileId, onDownloadApk }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  if (!mounted) return null;

  return createPortal(
    <>
      <AnimatePresence>
        {open && (
          <motion.div key="bd" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onClose} className="fixed inset-0 z-[99999] bg-black/70 backdrop-blur-sm" />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {open && (
          <motion.div key="pn" initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 350, damping: 35 }}
            className="fixed inset-y-0 right-0 z-[99999] w-full sm:w-[380px] bg-[#0e0e10] border-l border-white/5 shadow-2xl flex flex-col"
            style={{ paddingTop: "calc(1rem + env(safe-area-inset-top,0px))", paddingBottom: "calc(1rem + env(safe-area-inset-bottom,0px))" }}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
              <div>
                <h3 className="font-black text-lg text-white">Changelog & History</h3>
                <p className="text-[9px] font-mono uppercase tracking-wider text-[#E11D48] mt-0.5">Past APK Releases</p>
              </div>
              <button onClick={onClose} className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors"><X className="h-5 w-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 pb-20 space-y-4">
              {releases.map((rel) => (
                <div key={rel.$id} className="p-4 rounded-xl bg-white/[0.02] border border-white/5 hover:border-primary/10 transition-all">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-bold text-white">Version v{rel.version}</span>
                    <span className="text-[9px] text-zinc-500 font-mono">
                      {rel.uploadedAt ? new Date(rel.uploadedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "Beta"}
                    </span>
                  </div>
                  {renderChangelog(rel)}
                  <div className="flex items-center justify-between border-t border-white/5 pt-3">
                    <span className="text-[9px] text-zinc-500 font-mono">Size: {rel.fileSize || "14MB"}</span>
                    <button
                      onClick={() => { onDownload(rel.version); onDownloadApk(rel.fileId, `${rel.name || "HailBantai"}-v${rel.version}.apk`); }}
                      disabled={downloadingFileId === rel.fileId}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E11D48]/10 hover:bg-[#E11D48] hover:text-white font-semibold text-[10px] text-[#E11D48] transition-all disabled:opacity-60"
                    >
                      {downloadingFileId === rel.fileId ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />}
                      {downloadingFileId === rel.fileId ? "Downloading..." : "Download APK"}
                    </button>
                  </div>
                </div>
              ))}
              {releases.length === 0 && (
                <div className="flex flex-col items-center justify-center py-16 text-zinc-500">
                  <Database className="h-8 w-8 opacity-20 mb-2" /><p className="text-xs">No older releases found.</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>,
    document.body
  );
}

/* ─── Main ─── */
export function Home() {
  const [cfg, setCfg] = useState(DEFAULT_CONFIG);
  const { user } = useAuthStore();

  const [expandedStep, setExpandedStep] = useState(1);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [downloadingFileId, setDlId] = useState(null);

  const downloadRef = useRef(null);
  const previewMode = window.location.search.includes("preview=1");
  const isNative = Capacitor.isNativePlatform();

  const downloadApkFile = async (fileId, fileName) => {
    if (downloadingFileId) return;
    setDlId(fileId);
    try {
      const res = await fetch(apkService.getDownloadUrl(fileId));
      if (!res.ok) throw new Error("fetch failed");
      const blob = new Blob([await res.blob()], { type: "application/vnd.android.package-archive" });
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement("a"), { href: url, download: fileName.endsWith(".apk") ? fileName : fileName + ".apk" });
      document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
    } catch {
      const a = Object.assign(document.createElement("a"), { href: apkService.getDownloadUrl(fileId), target: "_blank" });
      a.click();
    } finally { setDlId(null); }
  };

  useEffect(() => {
    const h = () => downloadRef.current?.scrollIntoView({ behavior: "smooth" });
    window.addEventListener("scroll-to-download", h);
    return () => window.removeEventListener("scroll-to-download", h);
  }, []);

  useEffect(() => {
    if (window.location.hash === "#download" || window.location.search.includes("scroll=download")) {
      setTimeout(() => {
        downloadRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 500);
    }
  }, []);

  useEffect(() => {
    if (!previewMode) return;
    const b = (e) => { if (e.target.closest("a")?.href) e.preventDefault(); };
    document.addEventListener("click", b, true);
    return () => document.removeEventListener("click", b, true);
  }, [previewMode]);

  const { data: dbCfg, loading: configLoading } = useQuery(
    cacheKey("home", "config"),
    async () => {
      try {
        const doc = await databases.getDocument(DATABASE_ID, "homepage_config", "settings");
        if (doc?.config) {
          const p = JSON.parse(doc.config);
          return {
            animations: p.animations !== false,
            hero: { ...DEFAULT_CONFIG.hero, ...p.hero, ctaPrimary: { ...DEFAULT_CONFIG.hero.ctaPrimary, ...p.hero?.ctaPrimary }, ctaSecondary: { ...DEFAULT_CONFIG.hero.ctaSecondary, ...p.hero?.ctaSecondary } },
            sections: { ...DEFAULT_CONFIG.sections, ...p.sections },
            milestones: p.milestones || {},
            forum: p.forum || {},
            quiz: p.quiz || {},
            leaderboard: p.leaderboard || {},
            gallery: p.gallery || {},
            fanwall: p.fanwall || {},
            closingCta: p.closingCta || {},
            activeReleaseId: p.activeReleaseId ?? null,
          };
        }
      } catch (e) { console.warn("Config fetch failed", e); }
      return null;
    },
    { ttl: 2 * 60 * 60 * 1000 }
  );

  useEffect(() => { if (dbCfg) setCfg(dbCfg); }, [dbCfg]);

  // ── APK releases list — cached for 15 min, re-runs when config resolves ──
  const { data: pastReleasesData } = useQuery(
    cacheKey("apk", "list"),
    () => apkService.list(15, 0),
    { ttl: 2 * 60 * 60 * 1000 }
  );
  const pastReleases = pastReleasesData?.documents ?? [];

  // ── Derive latestApk from the list — eliminates a separate getLatest() call ──
  const latestApk = useMemo(() => {
    if (!pastReleases.length) return null;
    const activeId = dbCfg?.activeReleaseId;
    if (activeId) return pastReleases.find(r => r.$id === activeId) ?? pastReleases[0] ?? null;
    return pastReleases[0] ?? null;
  }, [pastReleases, dbCfg]);

  // ── Mockup config — cached for 15 min ──
  const { data: mockupConfig } = useQuery(
    cacheKey("mockup", "config"),
    () => mockupService.getConfig(),
    { ttl: 2 * 60 * 60 * 1000 }
  );

  useEffect(() => {
    const prev = document.title;
    document.title = "Download HailBantai App - Official BKP Street Network Android APK";
    return () => { document.title = prev; };
  }, []);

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
              <span className="animate-ping absolute inset-0 rounded-full bg-[#E11D48] opacity-75" />
              <span className="relative rounded-full h-1.5 w-1.5 bg-[#E11D48]" />
            </span>
            Admin Preview — Interacting with this mobile frame will mirror live custom settings.
          </div>
        )}

        {/* ══ 1. DYNAMIC HERO CONTENT ══ */}
        {cfg.sections?.hero !== false && (
          <HeroSection hero={cfg.hero} user={user} animations={cfg.animations} />
        )}

        {/* ══ 2. LANDING SECTIONS ══ */}
        <LandingSections config={cfg} />

        {/* ══ 3. APK DOWNLOAD — mockup sticky beside the steps ══ */}
        {!isNative && (
          <motion.section
            ref={downloadRef}
            initial={{ opacity: 0, y: 80 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{
              duration: 0.7,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="py-20 px-6 relative"
            style={{
              borderTop: "1px solid transparent",
              background: "linear-gradient(#09090b,#09090b) padding-box, linear-gradient(to right,transparent,rgba(225,29,72,0.12),transparent) border-box"
            }}
          >
            <div aria-hidden="true" className="absolute inset-0 pointer-events-none"
              style={{ background: "radial-gradient(ellipse 60% 40% at 50% 0%,rgba(225,29,72,0.05) 0%,transparent 70%)" }} />

            {/*
              Two-column layout:
              LEFT  — text + steps + download button
              RIGHT — SmartphoneMockup, sticky so it stays centred while user reads steps

              On mobile the mockup is hidden (phones don't need to see a phone mockup)
            */}
            <div className="max-w-5xl mx-auto flex flex-col lg:flex-row gap-16 items-start relative z-10">

              {/* ── LEFT: steps & download ── */}
              <div className="flex-1 flex flex-col">
                <div className="space-y-3 mb-8">
                  <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-primary font-bold">Android Application</span>
                  <h2 className="text-3xl font-black tracking-tight text-white leading-tight">Download Secure APK Packages</h2>
                  <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                    Experience the premium, fluid interface directly on your mobile device. Sync verification proof logs, streaks, and chat with fellow members without browser limitations.
                  </p>
                </div>

                <div className="flex flex-col mb-8">
                  <StepCard number="1" title="Save APK Package File" isExpanded={expandedStep === 1} onToggle={() => setExpandedStep(expandedStep === 1 ? null : 1)}>
                    Click the primary <strong>Download Latest APK</strong> button. Your browser will download the secure binary. File size is typically ~14 MB.
                  </StepCard>
                  <StepCard number="2" title="Allow Install Unknown Apps" isExpanded={expandedStep === 2} onToggle={() => setExpandedStep(expandedStep === 2 ? null : 2)}>
                    Go to <strong>Settings → Security → Install Unknown Apps</strong> and enable permission for your browser or file manager.
                  </StepCard>
                  <StepCard number="3" title="Launch Application Setup" isExpanded={expandedStep === 3} onToggle={() => setExpandedStep(expandedStep === 3 ? null : 3)}>
                    Tap the downloaded file, hit <strong>Install</strong>, confirm permissions, and open HailBantai!
                  </StepCard>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  {latestApk ? (
                    <button
                      onClick={() => { analytics.track("APK download initiated", { version: latestApk.version }); downloadApkFile(latestApk.fileId, `${latestApk.name || "HailBantai"}-v${latestApk.version}.apk`); }}
                      disabled={downloadingFileId === latestApk.fileId}
                      className="inline-flex items-center justify-center gap-2 px-8 h-12 rounded-xl font-bold text-sm w-full sm:w-auto text-white transition-all duration-300 hover:scale-[1.03] active:scale-[0.97] hover:shadow-[0_0_32px_rgba(225,29,72,0.55)] cursor-pointer disabled:opacity-60 disabled:pointer-events-none"
                      style={{
                        background: "linear-gradient(135deg,#e11d48 0%,#c0153b 100%)",
                        boxShadow: "0 0 0 1px rgba(225,29,72,0.3), 0 8px 24px -4px rgba(225,29,72,0.35), inset 0 1px 1px rgba(255,255,255,0.15)",
                      }}
                    >
                      {downloadingFileId === latestApk.fileId ? <Loader2 className="h-4 w-4 animate-spin shrink-0" /> : <Download className="h-4 w-4 shrink-0" />}
                      {downloadingFileId === latestApk.fileId ? "Downloading APK..." : `Download Latest APK (v${latestApk.version})`}
                    </button>
                  ) : (
                    <button disabled className="inline-flex items-center justify-center gap-2 px-8 h-12 rounded-xl bg-zinc-800 text-zinc-500 font-bold text-sm cursor-not-allowed w-full sm:w-auto">
                      No active release available yet
                    </button>
                  )}
                  {pastReleases?.length > 0 && (
                    <button
                      onClick={() => { setDrawerOpen(true); analytics.track("Past releases opened", { count: pastReleases.length }); }}
                      className="inline-flex items-center justify-center gap-2 px-6 h-12 rounded-xl border border-white/10 bg-white/[0.02] text-white font-semibold text-sm hover:bg-white/[0.06] hover:border-white/20 hover:scale-[1.03] active:scale-[0.97] transition-all duration-300 w-full sm:w-auto cursor-pointer"
                    >
                      Past Releases & Notes
                    </button>
                  )}
                </div>
              </div>

              {/* ── RIGHT: SmartphoneMockup — sticky, hidden in preview mode & on mobile ── */}
              {!previewMode && (
                <div className="hidden lg:flex flex-col items-center sticky top-24 shrink-0">
                  <SmartphoneMockup
                    slides={mockupConfig?.slides || []}
                    activeSlideIndex={0}
                    overlayEnabled
                    mode="live"
                  />
                </div>
              )}

            </div>
          </motion.section>
        )}

        <PastReleasesDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          releases={pastReleases}
          onDownload={(v) => analytics.track("APK version clicked", { version: v })}
          downloadingFileId={downloadingFileId}
          onDownloadApk={downloadApkFile}
        />
      </div>
    </PageBackground>
  );
}