import React, { lazy, Suspense, useState, useEffect, useCallback, useRef } from "react";
import { BrowserRouter, Routes, Route, Navigate, Link, Outlet, useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { PageSpinner } from "@/components/ui/PageSpinner";
import { lockScroll, unlockScroll } from "@/utils/scrollLock";
import { markAsRead } from "@/services/notification/notificationService";
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { setChatroomActive } from "@/utils/chatroomPresence";
import { PushNotifications } from "@capacitor/push-notifications";
import { Browser } from "@capacitor/browser";
import { useAuthStore } from "@/store/useAuthStore";
import { Button } from "@/components/ui/button";
import { useStreak } from "@/hooks/useStreak";
import {
  RefreshCw, Loader2, ShieldAlert, Flame, Trophy, Award,
  History, PlayCircle, Sparkles, Calendar, MessageSquare, Image, Check, Bookmark, ChevronRight, ArrowLeft, X, ExternalLink
} from "lucide-react";
import { m, AnimatePresence } from "framer-motion";
import { useToast } from "@/context/ToastContext";
import { client, databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { isQuizActive, getHumanScheduleDescription } from "@/lib/scheduleUtils";
import { getRank } from "@/lib/xp";
import { useBookmarks } from "@/hooks/forum/useBookmarks";
import { fetchPendingReports } from "@/services/forum/reportService";

const DATABASE_ID = "nakli_bkp_db";
const QUIZ_COLL = "quizzes";
const RESULTS_COLL = "quiz_results";
const DAILY_Q_COLL = "daily_questions";

function StreakTracker() {
  useStreak();
  return null;
}

/* ─── Layouts & Guards (always loaded immediately) ─── */
import { GlobalLayout } from "@/components/layout/GlobalLayout";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { N8nWorkflowBlock } from "@/components/admin/N8nWorkflowBlock";
import { StreakCountdownWidget } from "@/components/dashboard/StreakCountdownWidget";


/* ─── Critical public pages (loaded immediately for LCP) ─── */
import { Home } from "@/pages/public/Home";

/* ══════════════════════════════════════════════
   LAZY IMPORTS
   Loaded dynamically when the user navigates.
   ══════════════════════════════════════════════ */

/* Public Lazy Routes */
const Archive = lazy(() => import("@/pages/public/Archive").then(m => ({ default: m.Archive })));
const ArtistHub = lazy(() => import("@/pages/public/ArtistHub").then(m => ({ default: m.ArtistHub })));
const ArtworkGallery = lazy(() => import("@/pages/public/ArtworkGallery").then(m => ({ default: m.ArtworkGallery })));
const FanWall = lazy(() => import("@/pages/public/FanWall").then(m => ({ default: m.FanWall })));
const ProofDetail = lazy(() => import("@/pages/public/ProofDetail").then(m => ({ default: m.ProofDetail })));
const UserProfile = lazy(() => import("@/pages/public/UserProfile").then(m => ({ default: m.UserProfile })));
const Quiz = lazy(() => import("@/pages/public/Quiz").then(m => ({ default: m.Quiz })));
const Leaderboard = lazy(() => import("@/pages/public/Leaderboard").then(m => ({ default: m.Leaderboard })));
const Chatroom = lazy(() => import("@/pages/public/Chatroom").then(m => ({ default: m.Chatroom })));
const LyricsAnnotations = lazy(() => import("@/pages/public/LyricsAnnotations").then(m => ({ default: m.LyricsAnnotations })));
const UpdatesPage = lazy(() => import("@/pages/updates/UpdatesPage").then(m => ({ default: m.UpdatesPage })));
const About = lazy(() => import("@/pages/public/About").then(m => ({ default: m.About })));
const Forum = lazy(() => import("@/pages/public/Forum").then(m => ({ default: m.Forum })));
const ThreadDetail = lazy(() => import("@/pages/public/ThreadDetail").then(m => ({ default: m.ThreadDetail })));
const ShareModal = lazy(() => import("@/components/common/ShareModal").then(m => ({ default: m.ShareModal })));

/* Auth Lazy Routes */
const Login = lazy(() => import("@/pages/auth/Login").then(m => ({ default: m.Login })));
const Register = lazy(() => import("@/pages/auth/Register").then(m => ({ default: m.Register })));
const VerifyEmail = lazy(() => import("@/pages/auth/VerifyEmail").then(m => ({ default: m.VerifyEmail })));
const ForgotPassword = lazy(() => import("@/pages/auth/ForgotPassword").then(m => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => import("@/pages/auth/ResetPassword").then(m => ({ default: m.ResetPassword })));
const OAuthCallback = lazy(() => import("@/pages/auth/OAuthCallback").then(m => ({ default: m.OAuthCallback })));

/* Admin/Dashboard Lazy Routes */
const Proofs = lazy(() => import("@/pages/admin/Proofs").then(m => ({ default: m.Proofs })));
const ArtistHubEditor = lazy(() => import("@/pages/admin/ArtistHubEditor").then(m => ({ default: m.ArtistHubEditor })));
const AdminArtworks = lazy(() => import("@/pages/admin/Artworks").then(m => ({ default: m.AdminArtworks })));
const AdminFanWall = lazy(() => import("@/pages/admin/AdminFanWall").then(m => ({ default: m.AdminFanWall })));
const CommunityLinks = lazy(() => import("@/pages/admin/CommunityLinks").then(m => ({ default: m.CommunityLinks })));
const Users = lazy(() => import("@/pages/admin/Users").then(m => ({ default: m.Users })));
const HomepageBuilder = lazy(() => import("@/pages/admin/HomepageBuilder").then(m => ({ default: m.HomepageBuilder })));
const ProfileSettings = lazy(() => import("@/pages/admin/ProfileSettings").then(m => ({ default: m.ProfileSettings })));
const Quizzes = lazy(() => import("@/pages/admin/Quizzes").then(m => ({ default: m.Quizzes })));
const AdminLeaderboard = lazy(() => import("@/pages/admin/Leaderboard").then(m => ({ default: m.AdminLeaderboard })));
const ConcertProofs = lazy(() => import("@/pages/admin/ConcertProofs").then(m => ({ default: m.ConcertProofs })));
const AdminUpdates = lazy(() => import("@/pages/admin/AdminUpdates").then(m => ({ default: m.AdminUpdates })));
const FooterEditor = lazy(() => import("@/pages/admin/FooterEditor").then(m => ({ default: m.FooterEditor })));
const AboutEditor = lazy(() => import("@/pages/admin/AboutEditor").then(m => ({ default: m.AboutEditor })));
const AdminForum = lazy(() => import("@/pages/admin/AdminForum").then(m => ({ default: m.AdminForum })));
const NotificationsPage = lazy(() => import("@/pages/admin/NotificationsPage").then(m => ({ default: m.NotificationsPage })));
const NotificationDetail = lazy(() => import("@/pages/public/NotificationDetail").then(m => ({ default: m.NotificationDetail })));
const AdminStats = lazy(() => import("@/pages/admin/AdminStats").then(m => ({ default: m.AdminStats })));

/* Admin Dashboard Home (Only for Admins) */
function AdminDashboardHome() {
  const { showSuccess, showError } = useToast();
  const [isRunning, setIsRunning] = useState(false);
  const [isBtnHovered, setIsBtnHovered] = useState(false);
  const [pendingCount, setPendingCount] = useState(null);

  useEffect(() => {
    fetchPendingReports()
      .then(docs => setPendingCount(docs.length))
      .catch(err => {
        console.error("Failed to load reports count:", err);
        setPendingCount(0);
      });
  }, []);

  const handleManualCleanup = async () => {
    setIsRunning(true);
    try {
      const endpoint = import.meta.env.VITE_WORKER_CHAT_CLEANUP_URL || "https://bantai-chat-cleanup.srking-9211.workers.dev";
      const res = await fetch(endpoint, { method: "POST" });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const message = await res.text();
      showSuccess(message || "Chatroom and typing database successfully cleaned!");
    } catch (err) {
      console.error(err);
      showError(`Cleanup failed: ${err.message}. Make sure your worker is deployed and online.`);
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px", paddingBottom: "40px" }}>
      {/* Header */}
      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <ShieldAlert style={{ height: "16px", width: "16px", color: "#E8B84B" }} />
          <span style={{
            fontFamily: "'DM Mono', monospace",
            fontSize: "11px",
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: "#E8B84B",
            fontWeight: 500
          }}>
            Admin Console
          </span>
        </div>
        <h1 style={{
          fontFamily: "'Instrument Serif', serif",
          fontStyle: "italic",
          fontSize: "36px",
          fontWeight: 400,
          color: "#fff",
          margin: 0,
          lineHeight: 1.1
        }}>
          Admin Overview
        </h1>
        <p style={{ margin: 0, fontSize: "14px", color: "rgba(255,255,255,0.45)", maxWidth: "560px", lineHeight: "1.5" }}>
          Manage global metrics, cleanup chatroom history, prune inactive users, and monitor backend database operations.
        </p>
      </div>

      {/* Grid Stats */}
      <div style={{
        display: "grid",
        gap: "20px",
        gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))"
      }}>
        <div style={{
          display: "flex",
          flexDirection: "column",
          gap: "8px",
          padding: "20px",
          borderRadius: "10px",
          border: "1px solid rgba(255,255,255,0.07)",
          borderLeft: "3px solid #E8B84B",
          background: "rgba(255,255,255,0.025)"
        }}>
          <span style={{
            fontFamily: "'DM Mono', monospace",
            fontSize: "11px",
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: "rgba(255,255,255,0.4)"
          }}>
            Total Milestones
          </span>
          <span style={{
            fontFamily: "'Inter', sans-serif",
            fontWeight: 600,
            fontSize: "32px",
            color: "#fff"
          }}>
            0
          </span>
        </div>

        <div style={{
          display: "flex",
          flexDirection: "column",
          gap: "8px",
          padding: "20px",
          borderRadius: "10px",
          border: "1px solid rgba(255,255,255,0.07)",
          borderLeft: "3px solid #E8B84B",
          background: "rgba(255,255,255,0.025)"
        }}>
          <span style={{
            fontFamily: "'DM Mono', monospace",
            fontSize: "11px",
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: "rgba(255,255,255,0.4)"
          }}>
            Active Users
          </span>
          <span style={{
            fontFamily: "'Inter', sans-serif",
            fontWeight: 600,
            fontSize: "32px",
            color: "#fff"
          }}>
            0
          </span>
        </div>

        <div style={{
          display: "flex",
          flexDirection: "column",
          gap: "8px",
          padding: "20px",
          borderRadius: "10px",
          border: "1px solid rgba(255,255,255,0.07)",
          borderLeft: "3px solid #E8B84B",
          background: "rgba(255,255,255,0.025)"
        }}>
          <span style={{
            fontFamily: "'DM Mono', monospace",
            fontSize: "11px",
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: "rgba(255,255,255,0.4)"
          }}>
            Pending Reviews
          </span>
          <span style={{
            fontFamily: "'Inter', sans-serif",
            fontWeight: 600,
            fontSize: "32px",
            color: pendingCount > 0 ? "#ef4444" : "#fff"
          }}>
            {pendingCount === null ? "..." : pendingCount}
          </span>
        </div>
      </div>

      {/* Manual Database Maintenance Panel */}
      <div style={{
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        padding: "24px",
        borderRadius: "10px",
        border: "1px solid rgba(255,255,255,0.07)",
        borderLeft: "3px solid #E8B84B",
        background: "rgba(255,255,255,0.025)",
        maxWidth: "560px",
        boxSizing: "border-box"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div style={{
            width: "40px",
            height: "40px",
            borderRadius: "8px",
            background: "rgba(232, 184, 75, 0.08)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#E8B84B",
            flexShrink: 0
          }}>
            <RefreshCw
              style={{
                height: "20px",
                width: "20px",
                animation: isRunning ? "spin 1.5s linear infinite" : "none"
              }}
            />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            <h3 style={{
              margin: 0,
              fontFamily: "'Inter', sans-serif",
              fontWeight: 600,
              fontSize: "16px",
              color: "#fff"
            }}>
              Database Maintenance
            </h3>
            <span style={{
              fontFamily: "'DM Mono', monospace",
              fontSize: "10px",
              letterSpacing: "0.05em",
              textTransform: "uppercase",
              color: "rgba(255,255,255,0.45)"
            }}>
              Chatroom messages & typing indicators
            </span>
          </div>
        </div>

        <p style={{
          margin: 0,
          fontFamily: "'Inter', sans-serif",
          fontSize: "13px",
          color: "rgba(255,255,255,0.45)",
          lineHeight: "1.6"
        }}>
          Manually trigger the Cloudflare Worker garbage collection to prune typing indicators older than 30 seconds and delete chat history older than 7 days (or excess past 150 messages).
        </p>

        <div style={{ paddingTop: "4px" }}>
          <button
            onClick={handleManualCleanup}
            disabled={isRunning}
            onMouseEnter={() => setIsBtnHovered(true)}
            onMouseLeave={() => setIsBtnHovered(false)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              background: isRunning ? "rgba(255,255,255,0.05)" : isBtnHovered ? "#dca93a" : "#E8B84B",
              border: isRunning ? "1px solid rgba(255,255,255,0.08)" : "none",
              color: isRunning ? "rgba(255,255,255,0.3)" : "#111113",
              fontFamily: "'Inter', sans-serif",
              fontSize: "13px",
              fontWeight: 600,
              padding: "10px 20px",
              borderRadius: "8px",
              cursor: isRunning ? "not-allowed" : "pointer",
              transition: "all 0.15s ease",
            }}
          >
            {isRunning ? (
              <>
                <Loader2 style={{ height: "16px", width: "16px", animation: "spin 1s linear infinite" }} />
                Executing Cleanup...
              </>
            ) : (
              <>
                <RefreshCw style={{ height: "14px", width: "14px" }} />
                Run Chatroom Cleanup
              </>
            )}
          </button>
        </div>
      </div>

      <div style={{ maxWidth: "800px", width: "100%" }}>
        <N8nWorkflowBlock />
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}


/* User Dashboard Home (Redesigned BKP Command Center) */

const RANKS = [
  { label: "Nakli", minXp: 0 },
  { label: "BKP Member", minXp: 100 },
  { label: "Macha", minXp: 500 },
  { label: "Bantai", minXp: 2000 },
  { label: "Legend", minXp: 5000 },
];

const RANK_COLOR = { Legend: "#ef4444", Bantai: "#f59e0b" };

/* ── tiny helpers ───────────────────────────────────────────── */
function fmtDate(ts) {
  return new Date(ts).toLocaleDateString(undefined, {
    month: "short", day: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

/* ══════════════════════════════════════════════════════════════
   XP DRAWER  (desktop: slide-over from right | mobile: full screen)
═══════════════════════════════════════════════════════════════ */
function XpDrawer({ open, onClose, userId }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const PER_PAGE = 20;
  const pageRef = useRef(0);

  const load = useCallback(async (reset = false) => {
    if (!userId) return;
    setLoading(true);
    try {
      if (reset) pageRef.current = 0;
      const offset = pageRef.current * PER_PAGE;
      const res = await databases.listDocuments(DATABASE_ID, "xp_history", [
        Query.equal("user_id", userId),
        Query.orderDesc("timestamp"),
        Query.limit(PER_PAGE),
        Query.offset(offset),
      ]);
      const docs = res.documents;
      setItems(prev => reset ? docs : [...prev, ...docs]);
      setHasMore(docs.length === PER_PAGE);
      if (!reset) pageRef.current += 1;
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (open) { load(true); }
  }, [open, userId]);

  /* lock body scroll while open */
  useEffect(() => {
    if (open) lockScroll();
    else unlockScroll();
    return () => unlockScroll();
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <m.div
          key="xp-drawer-container"
          className="fixed inset-0 z-[70] pointer-events-none"
        >
          <m.div
            key="xp-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm pointer-events-auto"
          />

          <m.div
            key="xp-panel"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 260, damping: 28 }}
            className="
              fixed inset-y-0 right-0 z-[80]
              w-full sm:w-[420px]
              flex flex-col
              bg-[#111113] border-l border-white/8
              shadow-2xl pointer-events-auto
            "
          >
            {/* Header */}
            <div
              className="flex items-center gap-3 px-5 py-4 border-b border-white/8 shrink-0"
              style={{
                paddingTop: "calc(1rem + env(safe-area-inset-top, 0px))"
              }}
            >
              {/* Mobile: back arrow; Desktop: X */}
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/8 transition-colors sm:hidden"
                aria-label="Go back"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/8 transition-colors hidden sm:flex"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>

              <div className="flex-1">
                <h2 className="font-heading font-black text-base text-white leading-none">XP History</h2>
                <p className="text-[10px] text-white/35 font-mono mt-0.5 uppercase tracking-wider">Transaction Ledger</p>
              </div>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto overscroll-contain">
              {items.length === 0 && !loading ? (
                <div className="flex flex-col items-center justify-center h-full gap-3 p-8 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center">
                    <History className="h-5 w-5 text-white/25" />
                  </div>
                  <p className="text-xs text-white/35 leading-relaxed max-w-[220px]">
                    No XP history yet. Complete quizzes or log in daily to start earning.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-white/5">
                  {items.map((item, i) => (
                    <div
                      key={item.$id}
                      className="flex items-center gap-3.5 px-5 py-3.5 hover:bg-white/[0.02] transition-colors"
                    >
                      <div className="w-8 h-8 rounded-xl bg-white/5 flex items-center justify-center shrink-0 text-white/40">
                        {item.reason.toLowerCase().includes("quiz")
                          ? <Trophy className="h-3.5 w-3.5" />
                          : <Calendar className="h-3.5 w-3.5" />
                        }
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-white/85 truncate">{item.reason}</p>
                        <p className="text-[10px] text-white/30 font-mono">{fmtDate(item.timestamp)}</p>
                      </div>
                      <span className="text-xs font-black font-mono text-[#E8B84B] shrink-0">
                        +{item.amount}
                      </span>
                    </div>
                  ))}

                  {/* Load more */}
                  {hasMore && (
                    <div className="px-5 py-4">
                      <button
                        onClick={() => load(false)}
                        disabled={loading}
                        className="w-full py-2.5 text-xs font-semibold text-white/40 hover:text-white/70 hover:bg-white/5 rounded-xl border border-white/8 transition-colors disabled:opacity-40"
                      >
                        {loading ? <Loader2 className="h-4 w-4 animate-spin mx-auto" /> : "Load more"}
                      </button>
                    </div>
                  )}

                  {loading && items.length === 0 && (
                    <div className="py-12 flex justify-center">
                      <Loader2 className="h-5 w-5 animate-spin text-[#E8B84B]" />
                    </div>
                  )}
                </div>
              )}
            </div>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );
}

/* ══════════════════════════════════════════════════════════════
   STAT PILL
   Mobile  : full-width horizontal row (icon | label + value)
   Desktop : compact card (icon on left, text stacked)
═══════════════════════════════════════════════════════════════ */
function StatPill({ icon: Icon, iconBg, iconColor, label, value, valueColor, valueStyle }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3.5 bg-white/[0.025] border border-white/8 rounded-2xl hover:border-white/12 transition-colors">
      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
        <Icon style={{ width: 16, height: 16 }} className={iconColor} />
      </div>
      <div className="flex-1 min-w-0 flex items-center justify-between gap-2 sm:block">
        <p className="text-[9px] font-mono uppercase tracking-widest text-white/35 whitespace-nowrap">{label}</p>
        <p
          className={`text-sm font-black font-heading leading-tight sm:mt-0 ${valueColor ?? "text-white"}`}
          style={valueStyle}
        >
          {value}
        </p>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   MAIN COMPONENT
═══════════════════════════════════════════════════════════════ */
export const UserDashboardHome = React.memo(function UserDashboardHome() {
  const { user, profile } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();

  /* XP drawer state driven by hash */
  const drawerOpen = location.hash === "#xp-history";
  const setDrawerOpen = useCallback((open) => {
    if (open) {
      navigate("#xp-history");
    } else {
      if (location.hash === "#xp-history") {
        if (window.history.state && window.history.state.idx > 0) {
          navigate(-1);
        } else {
          navigate("/dashboard", { replace: true });
        }
      }
    }
  }, [location.hash, navigate]);

  /* Dashboard data */
  const [featuredQuiz, setFeaturedQuiz] = useState(null);
  const [hasCompletedFeatured, setHasCompletedFeatured] = useState(false);
  const [xpPreview, setXpPreview] = useState([]);   // last 3 only
  const [loadingDash, setLoadingDash] = useState(true);

  const { bookmarks, loading: loadingBookmarks, toggle: handleBookmarkToggle } = useBookmarks(user?.$id);

  /* ── data fetch ── */
  const fetchDash = useCallback(async (showLoading = false) => {
    if (!user) return;
    if (showLoading) setLoadingDash(true);
    try {
      // Fire quiz + xp_history in parallel immediately
      const [quizzesRes, histRes] = await Promise.all([
        databases.listDocuments(DATABASE_ID, QUIZ_COLL, [
          Query.equal("is_active", true),
        ]),
        databases.listDocuments(DATABASE_ID, "xp_history", [
          Query.equal("user_id", user.$id),
          Query.orderDesc("timestamp"),
          Query.limit(3),
        ]),
      ]);

      let active = quizzesRes.documents.find(q => !q.archived_at && q.is_featured && isQuizActive(q));

      // Only fetch daily questions if no active quiz found
      if (!active) {
        try {
          const dqRes = await databases.listDocuments(DATABASE_ID, DAILY_Q_COLL, [
            Query.equal("is_active", true),
          ]);
          active = dqRes.documents.find(d => !d.archived_at && d.is_featured && isQuizActive(d));
        } catch { }
      }

      setFeaturedQuiz(active || null);
      setXpPreview(histRes.documents);

      // Only fetch results if active quiz exists
      if (active) {
        const r = await databases.listDocuments(DATABASE_ID, RESULTS_COLL, [
          Query.equal("user_id", user.$id),
          Query.equal("quiz_id", active.$id),
        ]);
        setHasCompletedFeatured(r.documents.length > 0);
      } else {
        setHasCompletedFeatured(false);
      }
    } catch (e) {
      console.error("Dashboard load error:", e);
    } finally {
      if (showLoading) setLoadingDash(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    fetchDash(true);

    const channels = [
      `databases.${DATABASE_ID}.collections.${QUIZ_COLL}.documents`,
      `databases.${DATABASE_ID}.collections.${DAILY_Q_COLL}.documents`,
      `databases.${DATABASE_ID}.collections.${RESULTS_COLL}.documents`,
      `databases.${DATABASE_ID}.collections.xp_history.documents`,
    ];
    const unsub = client.subscribe(channels, (event) => {
      const isWrite = event.events?.some((e) =>
        e.includes(".create") || e.includes(".update") || e.includes(".delete")
      );
      if (isWrite) fetchDash(false);
    });
    return () => unsub();
  }, [user]);

  /* ── rank math ── */
  const userXP = profile?.xp || 0;
  const currentRank = getRank(userXP);
  let nextRank = null;
  for (const r of RANKS) { if (r.minXp > userXP) { nextRank = r; break; } }
  const progress = nextRank
    ? Math.min(100, Math.round(((userXP - currentRank.minXp) / (nextRank.minXp - currentRank.minXp)) * 100))
    : 100;
  const xpRemaining = nextRank ? nextRank.minXp - userXP : 0;

  /* ─────────────────────────────────────────────────────────── */
  return (
    <>
      <XpDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        userId={user?.$id}
      />

      <div className="space-y-5 max-w-3xl mx-auto pb-10">

        {/* ══ 1. HERO BANNER ══════════════════════════════════════ */}
        <div className="relative overflow-hidden rounded-2xl bg-[#111113] border border-white/8 p-6 md:p-7">
          {/* subtle radial glow */}
          <div
            aria-hidden
            className="pointer-events-none absolute -top-16 -right-16 w-72 h-72 rounded-full opacity-20"
            style={{ background: "radial-gradient(circle, #E8B84B 0%, transparent 70%)" }}
          />

          <div className="relative z-10 space-y-5">
            {/* Username + label row */}
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 mb-1.5">
                <Sparkles className="h-3 w-3 text-[#E8B84B]" />
                <span className="text-[9px] font-mono uppercase tracking-[0.18em] text-[#E8B84B]">
                  Verified Organic Profile
                </span>
              </div>
              <h1 className="font-heading font-black text-2xl sm:text-3xl text-white leading-tight">
                Welcome back,{" "}
                <span className="text-[#E8B84B]">
                  {profile?.username || user?.name || "BKP Member"}
                </span>
              </h1>
              <p className="text-sm text-white/40 leading-relaxed max-w-lg">
                Your private street network headquarters. Complete daily quizzes and build your score credentials.
              </p>
            </div>

            {/* Rank progress */}
            <div className="bg-white/[0.03] border border-white/8 rounded-xl p-4 space-y-2.5 max-w-sm">
              <div className="flex justify-between items-center">
                <span className="text-[9px] font-mono uppercase tracking-widest text-white/35">Rank Progress</span>
                <span className="text-[10px] font-mono text-white/55">
                  {userXP.toLocaleString()} / {nextRank ? nextRank.minXp.toLocaleString() : "MAX"} XP
                </span>
              </div>

              {/* Bar */}
              <div className="h-1.5 bg-white/8 rounded-full overflow-hidden">
                <m.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: progress / 100 }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                  style={{ transformOrigin: "left center" }}
                  className="h-full w-full bg-[#E8B84B] rounded-full"
                />
              </div>

              <div className="flex justify-between items-center text-[10px] font-mono">
                <span className="font-bold" style={{ color: RANK_COLOR[currentRank.label] ?? "#E8B84B" }}>
                  {currentRank.label}
                </span>
                {nextRank
                  ? <span className="text-white/35">{xpRemaining.toLocaleString()} XP to {nextRank.label}</span>
                  : <span className="text-[#E8B84B]">Max level reached</span>
                }
              </div>
            </div>
          </div>
        </div>

        {/* Streak Countdown Warning/Widget */}
        <StreakCountdownWidget />

        {/* ══ 2. DAILY FEATURED EVENT ═════════════════════════════ */}
        {loadingDash ? (
          <div className="rounded-2xl border border-white/8 bg-white/[0.015] p-8 flex justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-[#E8B84B]" />
          </div>
        ) : featuredQuiz ? (
          <div className="relative overflow-hidden rounded-2xl border border-[#E8B84B]/20 bg-gradient-to-r from-[#E8B84B]/6 to-transparent p-5 md:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="bg-[#E8B84B] text-black text-[9px] font-black px-2 py-0.5 rounded font-mono uppercase tracking-wider">
                    Daily Featured Event
                  </span>
                  <span className="text-[10px] text-white/35 font-mono">
                    {getHumanScheduleDescription(featuredQuiz)}
                  </span>
                </div>
                <h3 className="font-heading font-black text-lg text-white leading-snug">
                  {featuredQuiz.title || featuredQuiz.question_text}
                </h3>
                <p className="text-xs text-white/40 leading-relaxed">
                  {featuredQuiz.description || "Answer this featured question to score premium credentials."}
                </p>
              </div>

              <div className="shrink-0">
                {hasCompletedFeatured ? (
                  <div className="inline-flex items-center gap-1.5 text-[#10B981] bg-[#10B981]/10 text-xs font-semibold px-4 py-2.5 rounded-xl border border-[#10B981]/20">
                    <Check className="h-3.5 w-3.5" />
                    Completed
                  </div>
                ) : (
                  <Button
                    asChild
                    className="bg-[#E8B84B] hover:bg-[#dca93a] text-black font-bold rounded-xl text-xs px-5 py-2.5 h-auto shadow-lg shadow-yellow-500/10 w-full sm:w-auto"
                  >
                    <Link to="/quiz" className="flex items-center gap-1.5 justify-center">
                      <PlayCircle className="h-4 w-4" />
                      Start Event
                    </Link>
                  </Button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-white/8 bg-white/[0.015] px-5 py-4 text-center text-xs text-white/30">
            No featured event right now — take other trivia quizzes from the sidebar.
          </div>
        )}

        {/* ══ 3. STATS ROW ════════════════════════════════════════ */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <StatPill
            icon={Flame}
            iconBg="bg-orange-500/10"
            iconColor="text-orange-500"
            label="Streak"
            value={profile?.streak_days ? `${profile.streak_days}d` : "0d"}
          />
          <StatPill
            icon={Award}
            iconBg="bg-primary/10"
            iconColor="text-primary"
            label="Rank"
            value={currentRank.label}
            valueStyle={RANK_COLOR[currentRank.label] ? { color: RANK_COLOR[currentRank.label] } : undefined}
          />
          <StatPill
            icon={Trophy}
            iconBg="bg-[#E8B84B]/10"
            iconColor="text-[#E8B84B]"
            label="Points"
            value={`${userXP.toLocaleString()} XP`}
            valueColor="text-[#E8B84B]"
          />
        </div>

        {/* ══ 4. XP HISTORY (preview + open drawer) ═══════════════ */}
        <section>
          {/* Section header */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <History className="h-3.5 w-3.5 text-white/35" />
              <span className="text-[10px] font-mono uppercase tracking-widest text-white/35">XP History</span>
            </div>
            <button
              onClick={() => setDrawerOpen(true)}
              className="flex items-center gap-1 text-[10px] font-semibold text-[#E8B84B] hover:text-[#dca93a] transition-colors"
            >
              View all
              <ChevronRight className="h-3 w-3" />
            </button>
          </div>

          <div className="rounded-2xl border border-white/8 bg-white/[0.015] overflow-hidden">
            {loadingDash ? (
              <div className="py-8 flex justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-[#E8B84B]" />
              </div>
            ) : xpPreview.length === 0 ? (
              <div className="py-8 text-center text-xs text-white/30 leading-relaxed px-6">
                No history yet. Earn XP by completing quizzes or logging in daily.
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {xpPreview.map(item => (
                  <div key={item.$id} className="flex items-center gap-3.5 px-4 py-3.5 hover:bg-white/[0.02] transition-colors">
                    <div className="w-8 h-8 rounded-xl bg-white/5 flex items-center justify-center shrink-0 text-white/35">
                      {item.reason.toLowerCase().includes("quiz")
                        ? <Trophy className="h-3.5 w-3.5" />
                        : <Calendar className="h-3.5 w-3.5" />
                      }
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-white/80 truncate">{item.reason}</p>
                      <p className="text-[10px] text-white/30 font-mono">{fmtDate(item.timestamp)}</p>
                    </div>
                    <span className="text-xs font-black font-mono text-[#E8B84B] shrink-0">
                      +{item.amount}
                    </span>
                  </div>
                ))}

                {/* View all button row */}
                <button
                  onClick={() => setDrawerOpen(true)}
                  className="w-full flex items-center justify-center gap-1.5 py-3 text-[10px] font-semibold text-white/30 hover:text-[#E8B84B] hover:bg-white/[0.02] transition-colors"
                >
                  View full history
                  <ChevronRight className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>
        </section>

        {/* ══ 5. BOOKMARKED DISCUSSIONS ════════════════════════════ */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Bookmark className="h-3.5 w-3.5 text-white/35" />
              <span className="text-[10px] font-mono uppercase tracking-widest text-white/35">Bookmarks</span>
            </div>
            {bookmarks.length > 0 && (
              <Link
                to="/forum"
                className="flex items-center gap-1 text-[10px] font-semibold text-white/30 hover:text-white/60 transition-colors"
              >
                Forum
                <ExternalLink className="h-2.5 w-2.5" />
              </Link>
            )}
          </div>

          <div className="rounded-2xl border border-white/8 bg-white/[0.015] overflow-hidden">
            {loadingBookmarks ? (
              <div className="py-8 flex justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            ) : bookmarks.length === 0 ? (
              <div className="py-8 text-center space-y-2 px-6">
                <p className="text-xs text-white/30 leading-relaxed">
                  No bookmarks yet. Save discussions from the forum to find them here.
                </p>
                <Link
                  to="/forum"
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#E8B84B] hover:text-[#dca93a] transition-colors"
                >
                  Browse Forum
                  <ChevronRight className="h-3 w-3" />
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {bookmarks.map(thread => (
                  <div key={thread.$id} className="flex items-center gap-3.5 px-4 py-3.5 hover:bg-white/[0.02] transition-colors group">
                    <Link
                      to={`/forum/${thread.$id}`}
                      className="flex items-center gap-3.5 flex-1 min-w-0"
                    >
                      <div className="w-8 h-8 rounded-xl bg-white/5 flex items-center justify-center shrink-0 text-white/35">
                        <MessageSquare className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-white/80 group-hover:text-[#E8B84B] truncate transition-colors">
                          {thread.title}
                        </p>
                        <p className="text-[10px] text-white/30 font-mono">
                          {thread.repliesCount ?? 0} replies · {thread.viewCount ?? 0} views
                        </p>
                      </div>
                    </Link>

                    {/* Unsave */}
                    <button
                      onClick={e => { e.preventDefault(); handleBookmarkToggle(thread); }}
                      className="p-1.5 rounded-lg text-[#E8B84B]/60 hover:text-[#E8B84B] hover:bg-white/5 transition-colors shrink-0"
                      title="Remove bookmark"
                    >
                      <Bookmark className="h-3.5 w-3.5 fill-current" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

      </div>
    </>
  );
});

/* Guard to ensure only admins can access /admin routes */
function AdminRoute({ children }) {
  const { profile, isLoading, sessionChecked, checkSession } = useAuthStore();

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  if (!sessionChecked || isLoading) return <PageSpinner />;

  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin" || profile?.role === "moderator";
  if (!isAdmin) return <Navigate to="/dashboard" replace />;

  return children;
}

function CapacitorBackButtonHandler() {
  const navigate = useNavigate();
  const location = useLocation();

  /* Keep a ref pointing to the latest location so the Capacitor
     listener (registered once) can always read the current pathname/hash
     without going stale.                                                  */
  const locationRef = useRef(location);
  useEffect(() => { locationRef.current = location; }, [location]);

  const navigateRef = useRef(navigate);
  useEffect(() => { navigateRef.current = navigate; }, [navigate]);

  /* Double-tap exit state */
  const [showExitToast, setShowExitToast] = useState(false);
  const lastPressTimeRef = useRef(0);
  const exitToastTimerRef = useRef(null);

  /* Expose the exit toast setter so the Capacitor listener (a closure
     registered once on mount) can update React state.                     */
  const showExitToastRef = useRef(null);
  showExitToastRef.current = setShowExitToast;

  useEffect(() => {
    let activeListenerPromise = null;
    try {
      activeListenerPromise = App.addListener('backButton', () => {
        const loc = locationRef.current;
        const nav = navigateRef.current;

        const isRootRoute =
          (loc.pathname === "/" ||
           loc.pathname === "/dashboard" ||
           loc.pathname === "/login") &&
          !loc.hash;

        if (isRootRoute) {
          const now = Date.now();
          const DOUBLE_TAP_WINDOW = 2000;

          if (now - lastPressTimeRef.current < DOUBLE_TAP_WINDOW) {
            /* Second press within window — exit */
            clearTimeout(exitToastTimerRef.current);
            showExitToastRef.current(false);
            App.minimizeApp();
          } else {
            /* First press — show the toast */
            lastPressTimeRef.current = now;
            showExitToastRef.current(true);
            clearTimeout(exitToastTimerRef.current);
            exitToastTimerRef.current = setTimeout(() => {
              showExitToastRef.current(false);
              lastPressTimeRef.current = 0;
            }, DOUBLE_TAP_WINDOW);
          }
        } else {
          nav(-1);
        }
      });
    } catch (err) {
      console.warn("Capacitor App plugin not initialized (running on web platform):", err);
    }

    return () => {
      clearTimeout(exitToastTimerRef.current);
      if (activeListenerPromise) {
        activeListenerPromise.then((handle) => {
          if (handle && typeof handle.remove === 'function') {
            handle.remove();
          }
        }).catch((err) => {
          console.warn("Error removing backButton listener:", err);
        });
      }
    };
  /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, []); /* ← intentionally empty: listener registered once on mount */

  return (
    <div
      style={{
        position: "fixed",
        bottom: "calc(env(safe-area-inset-bottom, 0px) + 88px)",
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        zIndex: 99999,
        pointerEvents: "none",
        opacity: showExitToast ? 1 : 0,
        transform: showExitToast
          ? "translateY(0) scale(1)"
          : "translateY(20px) scale(0.95)",
        transition: "opacity 0.2s ease, transform 0.2s ease",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "10px",
          padding: "11px 22px",
          borderRadius: "999px",
          background: "rgba(14,14,16,0.93)",
          border: "1px solid rgba(255,255,255,0.12)",
          boxShadow: "0 8px 32px rgba(0,0,0,0.6), 0 0 0 1px rgba(232,184,75,0.08)",
          backdropFilter: "blur(16px)",
          WebkitBackdropFilter: "blur(16px)",
          fontSize: "13px",
          fontWeight: 600,
          color: "rgba(255,255,255,0.88)",
          fontFamily: "'Inter', sans-serif",
          letterSpacing: "0.01em",
          whiteSpace: "nowrap",
        }}
      >
        <span
          style={{
            display: "inline-block",
            width: 8,
            height: 8,
            borderRadius: "50%",
            background: "#E8B84B",
            flexShrink: 0,
            boxShadow: "0 0 6px #E8B84B88",
          }}
        />
        Tap again to exit
      </div>
    </div>
  );
}



/**
 * Handles navigation triggered by a tapped push notification.
 *
 * Lives inside <BrowserRouter> so it has access to useNavigate().
 * Works in two scenarios:
 *   1. App already running (foreground/background):
 *      The usePushNotifications listener fires a "capacitor-push-navigate"
 *      CustomEvent — we catch it here and call navigate().
 *   2. App started fresh from a killed state:
 *      pushNotificationActionPerformed fires before React mounts, so we
 *      store the path in window.__pendingPushPath and read it on mount.
 */
function PushNotificationNavigationHandler() {
  const navigate = useNavigate();

  useEffect(() => {
    // Case 2: app was killed and re-opened via notification tap
    if (window.__pendingPushPath) {
      const path = window.__pendingPushPath;
      window.__pendingPushPath = null;
      navigate(path, { replace: true });
    }

    // Case 1: app is already running
    const handler = (e) => {
      const path = e.detail?.path;
      if (path) {
        window.__pendingPushPath = null;
        navigate(path, { replace: true });
      }
    };
    window.addEventListener("capacitor-push-navigate", handler);
    return () => window.removeEventListener("capacitor-push-navigate", handler);
  }, [navigate]);

  return null;
}

function CapacitorDeepLinkHandler() {
  const navigate = useNavigate();

  useEffect(() => {
    let activeListenerPromise = null;
    try {
      activeListenerPromise = App.addListener('appUrlOpen', (data) => {
        console.log("App opened with URL:", data.url);
        if (data.url && data.url.startsWith("appwrite-callback-6a0d8efd00094beac929://")) {
          // Explicitly close the system browser custom tab if open
          Browser.close().catch(() => {});
          
          try {
            const parsedUrl = data.url.replace("appwrite-callback-6a0d8efd00094beac929://", "http://localhost/");
            const url = new URL(parsedUrl);
            const path = url.pathname; // "/oauth/callback" or "oauth/callback"
            const search = url.search; // "?userId=...&secret=..."
            
            // Clean path to start with /
            const cleanPath = path.startsWith("/") ? path : `/${path}`;
            if (cleanPath.includes("oauth/callback")) {
              navigate(`${cleanPath}${search}`, { replace: true });
            }
          } catch (e) {
            console.error("Error parsing deep link URL:", e);
          }
        }
      });
    } catch (err) {
      console.warn("Capacitor App plugin appUrlOpen not registered (web platform):", err);
    }

    return () => {
      if (activeListenerPromise) {
        activeListenerPromise.then((handle) => {
          if (handle && typeof handle.remove === 'function') {
            handle.remove();
          }
        }).catch((err) => {
          console.warn("Error removing appUrlOpen listener:", err);
        });
      }
    };
  }, [navigate]);

  return null;
}

function UrlNotificationMarkReadHandler() {
  const { user } = useAuthStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const readNotifId = searchParams.get("readNotif");

  useEffect(() => {
    if (readNotifId && user?.$id) {
      markAsRead(readNotifId, user.$id)
        .then(() => {
          const nextParams = new URLSearchParams(searchParams);
          nextParams.delete("readNotif");
          setSearchParams(nextParams, { replace: true });
        })
        .catch(err => console.warn("Failed to mark URL notification as read:", err.message));
    }
  }, [readNotifId, user?.$id, searchParams, setSearchParams]);

  return null;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function PageViewsTracker() {
  const { pathname } = useLocation();
  const { user } = useAuthStore();
  const WORKER = import.meta.env.VITE_WORKER_STATS_URL || "https://unizuya-stats.harshtayal710.workers.dev";

  useEffect(() => {
    const reportPage = async () => {
      // 1. Worker batch tracking
      try {
        const payload = [
          {
            type: "activity",
            count: 1,
            userId: user?.$id || null
          }
        ];
        await fetch(`${WORKER}/track/batch`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(payload)
        });
      } catch (err) {
        // Silent catch
      }

      // 2. Global path tracking in Appwrite configuration
      try {
        const doc = await databases.getDocument("nakli_bkp_db", "homepage_config", "settings");
        let config = {};
        if (doc?.config) {
          config = JSON.parse(doc.config);
        }
        if (!config.pageRequests) {
          config.pageRequests = {};
        }
        config.pageRequests[pathname] = (config.pageRequests[pathname] || 0) + 1;
        await databases.updateDocument("nakli_bkp_db", "homepage_config", "settings", {
          config: JSON.stringify(config)
        });
      } catch (err) {
        // Silent catch
      }
    };
    reportPage();
  }, [pathname, WORKER, user?.$id]);

  return null;
}

function ChatroomPresenceSync() {
  const { pathname } = useLocation();

  // Synchronous — runs before any child renders
  const isChat = pathname.replace(/\/$/, "") === "/chat";
  setChatroomActive(isChat);

  useEffect(() => {
    if (!isChat) return;

    // Clear any chatroom notifications already sitting in the Android tray
    // when the user navigates to /chat
    if (Capacitor.isNativePlatform()) {
      PushNotifications.getDeliveredNotifications()
        .then(({ notifications }) => {
          const chatNotifs = notifications.filter(n =>
            n.data?.url?.replace(/\/$/, "") === "/chat" ||
            n.data?.type === "reply" ||
            n.data?.type === "mention"
          );
          if (chatNotifs.length > 0) {
            // These notifications have integer IDs assigned by the OS
            // (not the FCM string IDs) — safe to pass to removeDeliveredNotifications
            PushNotifications.removeDeliveredNotifications({ notifications: chatNotifs })
              .catch(e => console.warn("[Push] Failed to clear tray:", e));
          }
        })
        .catch(() => {});
    }

    return () => {
      setChatroomActive(false);
    };
  }, [isChat]);

  return null;
}

function DeferredMountWrapper({ children }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    // Mount deferred children after first idle moment
    const id = window.requestIdleCallback
      ? window.requestIdleCallback(() => setMounted(true))
      : setTimeout(() => setMounted(true), 800);
    return () => {
      if (window.requestIdleCallback) window.cancelIdleCallback(id);
      else clearTimeout(id);
    };
  }, []);
  return mounted ? <>{children}</> : null;
}

function RoutePrefetcher() {
  useEffect(() => {
    const prefetch = () => {
      import("@/pages/public/Forum");
      import("@/pages/public/Quiz");
      import("@/pages/public/Leaderboard");
      import("@/pages/public/Chatroom");
    };
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(prefetch, { timeout: 2000 });
    } else {
      setTimeout(prefetch, 1500);
    }
  }, []);
  return null;
}

export function AppRoutes() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <PageViewsTracker />
      <ChatroomPresenceSync />
      {/* Critical on mount — needed for navigation */}
      <CapacitorDeepLinkHandler />
      <PushNotificationNavigationHandler />
      <Suspense fallback={<PageSpinner />}>
        <CapacitorBackButtonHandler />
        {/* Deferred — safe to load after first paint */}
        <DeferredMountWrapper>
          <UrlNotificationMarkReadHandler />
          <StreakTracker />
          <ShareModal />
        </DeferredMountWrapper>
        <RoutePrefetcher />
        <Routes>
          {/* Public Pages Layout (No Sidebar, Top Navbar) */}
          <Route element={<GlobalLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
          </Route>

          {/* Site Layout (Collapsible Sidebar, Top Header with avatar & page title) */}
          <Route element={<DashboardLayout />}>
            {/* Public Pages with Sidebar */}
            <Route path="/archive" element={<Archive />} />
            <Route path="/archive/:id" element={<ProofDetail />} />
            <Route path="/hub" element={<ArtistHub />} />
            <Route path="/hub/lyrics" element={<LyricsAnnotations />} />
            <Route path="/gallery" element={<ArtworkGallery />} />
            <Route path="/wall" element={<FanWall />} />
            <Route path="/profile/:username" element={<UserProfile />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/updates" element={<UpdatesPage />} />
            <Route path="/forum" element={<Forum />} />
            <Route path="/forum/:threadId" element={<ThreadDetail />} />
            <Route path="/chat" element={<Chatroom />} />
            <Route path="/quiz" element={<Quiz />} />
            <Route path="/notification/:id" element={<NotificationDetail />} />

            {/* Restricted pages requiring authentication inside the Sidebar Layout */}
            <Route element={<ProtectedRoute><Outlet /></ProtectedRoute>}>
              <Route path="/dashboard" element={<UserDashboardHome />} />
              <Route path="/dashboard/settings" element={<ProfileSettings />} />
              <Route path="/dashboard/notifications" element={<NotificationsPage />} />
            </Route>
          </Route>

          <Route path="/admin" element={<AdminRoute><AdminLayout /></AdminRoute>}>
            <Route index element={<AdminDashboardHome />} />
            <Route path="stats" element={<AdminStats />} />
            <Route path="milestones" element={<Proofs />} />
            <Route path="artist" element={<ArtistHubEditor />} />
            <Route path="artworks" element={<AdminArtworks />} />
            <Route path="wall" element={<AdminFanWall />} />
            <Route path="links" element={<CommunityLinks />} />
            <Route path="users" element={<Users />} />
            <Route path="builder" element={<HomepageBuilder />} />
            <Route path="quizzes" element={<Quizzes />} />
            <Route path="leaderboard" element={<AdminLeaderboard />} />
            <Route path="concerts" element={<ConcertProofs />} />
            <Route path="updates" element={<AdminUpdates />} />
            <Route path="footer" element={<FooterEditor />} />
            <Route path="about" element={<AboutEditor />} />
            <Route path="forum" element={<AdminForum />} />
          </Route>


          {/* ─── Auth routes (no sidebar) ─── */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/oauth/callback" element={<OAuthCallback />} />

          {/* Catch All */}
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
