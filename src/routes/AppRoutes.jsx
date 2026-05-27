import { lazy, Suspense, useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, Link, Outlet } from "react-router-dom";
import { PageSpinner } from "@/components/ui/PageSpinner";
import { useAuthStore } from "@/store/useAuthStore";
import { Button } from "@/components/ui/button";
import { useStreak } from "@/hooks/useStreak";
import { 
  RefreshCw, Loader2, ShieldAlert, Flame, Trophy, Award, 
  History, PlayCircle, Sparkles, Calendar, MessageSquare, Image, Check, Bookmark
} from "lucide-react";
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
import { SidebarProvider } from "@/context/SidebarContext";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { AdminLayout } from "@/components/admin/AdminLayout";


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
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}


/* User Dashboard Home (Redesigned BKP Command Center) */
function UserDashboardHome() {
  const { user, profile } = useAuthStore();
  const isProfileSetup = profile && profile.username && profile.bio && profile.avatar_url;

  const [featuredQuiz, setFeaturedQuiz] = useState(null);
  const [hasCompletedFeatured, setHasCompletedFeatured] = useState(false);
  const [xpHistory, setXpHistory] = useState([]);
  const [loadingDash, setLoadingDash] = useState(true);

  const { bookmarks, loading: loadingBookmarks, toggle: handleBookmarkToggle } = useBookmarks(user?.$id);

  const fetchFeaturedAndHistory = async (showLoading = false) => {
    if (!user) return;
    if (showLoading) setLoadingDash(true);
    try {
      // 1. Fetch quizzes and daily questions to check for active featured event
      const quizzesRes = await databases.listDocuments(DATABASE_ID, QUIZ_COLL, [
        Query.equal("is_active", true)
      ]);
      
      let activeFeatured = quizzesRes.documents.find(q => !q.archived_at && q.is_featured && isQuizActive(q));
      
      if (!activeFeatured) {
        try {
          const dailyQsRes = await databases.listDocuments(DATABASE_ID, DAILY_Q_COLL, [
            Query.equal("is_active", true)
          ]);
          activeFeatured = dailyQsRes.documents.find(dq => !dq.archived_at && dq.is_featured && isQuizActive(dq));
        } catch (dqErr) {
          console.error("Dashboard daily questions load error:", dqErr);
        }
      }
      
      setFeaturedQuiz(activeFeatured || null);
      
      if (activeFeatured) {
        const resultCheck = await databases.listDocuments(DATABASE_ID, RESULTS_COLL, [
          Query.equal("user_id", user.$id),
          Query.equal("quiz_id", activeFeatured.$id)
        ]);
        setHasCompletedFeatured(resultCheck.documents.length > 0);
      } else {
        setHasCompletedFeatured(false);
      }
      
      // 2. Fetch XP History (last 8 events)
      const historyRes = await databases.listDocuments(DATABASE_ID, "xp_history", [
        Query.equal("user_id", user.$id),
        Query.orderDesc("timestamp"),
        Query.limit(8)
      ]);
      setXpHistory(historyRes.documents);
    } catch (err) {
      console.error("Dashboard overview load error:", err);
    } finally {
      if (showLoading) setLoadingDash(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    fetchFeaturedAndHistory(true);

    const channels = [
      `databases.${DATABASE_ID}.collections.${QUIZ_COLL}.documents`,
      `databases.${DATABASE_ID}.collections.${DAILY_Q_COLL}.documents`,
      `databases.${DATABASE_ID}.collections.${RESULTS_COLL}.documents`,
      `databases.${DATABASE_ID}.collections.xp_history.documents`
    ];

    const unsubscribe = client.subscribe(channels, (response) => {
      fetchFeaturedAndHistory(false);
    });

    return () => {
      unsubscribe();
    };
  }, [user]);

  // Next level milestones
  const userXP = profile?.xp || 0;
  const currentRank = getRank(userXP);
  const RANKS = [
    { label: "Nakli", minXp: 0 },
    { label: "BKP Member", minXp: 100 },
    { label: "Macha", minXp: 500 },
    { label: "Bantai", minXp: 2000 },
    { label: "Legend", minXp: 5000 },
  ];
  let nextRank = null;
  for (const r of RANKS) {
    if (r.minXp > userXP) {
      nextRank = r;
      break;
    }
  }
  
  const currentProgress = nextRank 
    ? Math.min(100, Math.round(((userXP - currentRank.minXp) / (nextRank.minXp - currentRank.minXp)) * 100))
    : 100;

  const xpRemaining = nextRank ? nextRank.minXp - userXP : 0;

  return (
    <div className="space-y-6 max-w-4xl">
      {/* ── Welcome Banner ── */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#18181b] via-[#121214] to-[#0c0c0e] border border-white/5 p-6 md:p-8 rounded-3xl space-y-4 shadow-xl">
        <div className="absolute inset-0 bg-radial-gradient from-primary/10 via-transparent to-transparent pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary animate-pulse" />
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#E8B84B]">verified organic profile</span>
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-heading font-black tracking-tight text-white leading-tight">
              Welcome back, <span className="text-[#E8B84B]">{profile?.username || user?.name || "BKP Member"}</span>!
            </h1>
            <p className="text-muted-foreground text-sm max-w-md leading-relaxed">
              This is your private street network headquarters. Complete daily featured quizzes and build your score credentials.
            </p>
          </div>

          {/* Level progress bar badge */}
          <div className="bg-white/[0.02] border border-white/5 p-5 rounded-2xl md:w-80 space-y-3">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-white/50 uppercase tracking-wider text-[10px]">Rank Progress</span>
              <span className="font-mono font-medium text-white/80">{userXP.toLocaleString()} / {nextRank ? nextRank.minXp.toLocaleString() : "MAX"} XP</span>
            </div>
            <div className="h-2 bg-white/5 rounded-full overflow-hidden">
              <div className="h-full bg-[#E8B84B] rounded-full transition-all duration-500 ease-out" style={{ width: `${currentProgress}%` }} />
            </div>
            <div className="flex justify-between items-center text-[10px] font-mono text-muted-foreground">
              <span className="text-[#E8B84B] font-bold">{currentRank.label}</span>
              {nextRank ? <span>{xpRemaining.toLocaleString()} XP until {nextRank.label}</span> : <span>Max level reached</span>}
            </div>
          </div>
        </div>
      </div>

      {/* ── Column Grid Stats Overview ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Streak card */}
        <div className="flex items-center gap-4 p-4 sm:p-5 bg-[#141416] border border-white/5 rounded-2xl shadow-sm transition-all duration-200 hover:border-white/10">
          <div className="w-12 h-12 rounded-xl bg-orange-500/10 text-orange-500 flex items-center justify-center flex-shrink-0">
            <Flame className="h-6 w-6 animate-pulse" />
          </div>
          <div>
            <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground block">Active streak</span>
            <span className="font-heading text-lg font-black text-white">
              {profile?.streak_days ? `${profile.streak_days} Day Streak` : "0 Days Active"}
            </span>
          </div>
        </div>

        {/* Badge rank card */}
        <div className="flex items-center gap-4 p-4 sm:p-5 bg-[#141416] border border-white/5 rounded-2xl shadow-sm transition-all duration-200 hover:border-white/10">
          <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
            <Award className="h-6 w-6" />
          </div>
          <div>
            <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground block">Visual Rank</span>
            <span className="font-heading text-lg font-black text-white" style={{ color: currentRank.label === "Legend" ? "#ef4444" : currentRank.label === "Bantai" ? "#f59e0b" : "#fff" }}>
              {currentRank.label}
            </span>
          </div>
        </div>

        {/* Points Total card */}
        <div className="flex items-center gap-4 p-4 sm:p-5 bg-[#141416] border border-white/5 rounded-2xl shadow-sm transition-all duration-200 hover:border-white/10">
          <div className="w-12 h-12 rounded-xl bg-[#E8B84B]/10 text-[#E8B84B] flex items-center justify-center flex-shrink-0">
            <Trophy className="h-6 w-6" />
          </div>
          <div>
            <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground block">Street Points</span>
            <span className="font-heading text-lg font-black text-[#E8B84B]">
              {userXP.toLocaleString()} XP
            </span>
          </div>
        </div>
      </div>

      {/* ── FEATURED EVENT NOTIFICATION CALLOUT ── */}
      {loadingDash ? (
        <div className="p-8 text-center bg-[#141416] border border-white/5 rounded-2xl flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-[#E8B84B]" /></div>
      ) : featuredQuiz ? (
        <div className="relative overflow-hidden bg-gradient-to-r from-yellow-500/5 to-transparent border border-[#E8B84B]/20 p-6 rounded-2xl flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          <div className="space-y-2 flex-1">
            <div className="flex items-center gap-2">
              <span className="bg-[#E8B84B] text-black text-[9px] font-bold px-2 py-0.5 rounded font-mono uppercase">daily featured event</span>
              <span className="text-xs text-white/50 font-mono">{getHumanScheduleDescription(featuredQuiz)}</span>
            </div>
            <h3 className="text-lg font-black font-heading text-white">{featuredQuiz.title || featuredQuiz.question_text}</h3>
            <p className="text-muted-foreground text-xs">{featuredQuiz.description || "Answer this standalone daily question now to score premium credentials!"}</p>
          </div>

          <div className="flex-shrink-0 w-full md:w-auto flex items-center">
            {hasCompletedFeatured ? (
              <span className="w-full md:w-auto justify-center inline-flex items-center gap-1 text-[#10B981] bg-[#10B981]/10 text-xs font-semibold px-4 py-2 rounded-xl border border-[#10B981]/20">
                <Check className="h-4 w-4" /> Completed & Claimed
              </span>
            ) : (
              <Button asChild className="w-full md:w-auto justify-center bg-[#E8B84B] hover:bg-[#dca93a] text-black font-semibold rounded-xl text-xs py-5 px-6 shadow-lg shadow-yellow-500/10">
                <Link to="/quiz" className="flex items-center gap-1.5 justify-center">
                  <PlayCircle className="h-4 w-4" /> Start Daily Event
                </Link>
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="p-5 bg-white/[0.01] border border-white/5 rounded-2xl text-center text-xs text-muted-foreground">
          📡 Street network active. No featured event right now. Take other trivia quizzes below!
        </div>
      )}

      {/* ── Columns section ── */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
        {/* COLUMN 1: Hub shortcuts (2/5 size) */}
        <div className="md:col-span-2 space-y-4">
          <h3 className="font-heading font-black text-sm uppercase tracking-wider text-white/60">Community Hubs</h3>
          
          <div className="flex flex-col gap-3">
            {/* Play Quiz */}
            <div className="p-3.5 sm:p-4 bg-[#141416] border border-white/5 rounded-2xl flex items-center justify-between hover:border-white/10 transition-all duration-200">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center"><Trophy className="h-5 w-5" /></div>
                <div>
                  <h4 className="font-semibold text-xs text-white">BKP Quiz Hub</h4>
                  <p className="text-[10px] text-muted-foreground">Verify street credentials</p>
                </div>
              </div>
              <Button asChild size="sm" variant="outline" className="h-8 rounded-lg text-[10px] border-white/10 hover:bg-white/5">
                <Link to="/quiz">Enter</Link>
              </Button>
            </div>

            {/* Chatroom */}
            <div className="p-3.5 sm:p-4 bg-[#141416] border border-white/5 rounded-2xl flex items-center justify-between hover:border-white/10 transition-all duration-200">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center"><MessageSquare className="h-5 w-5" /></div>
                <div>
                  <h4 className="font-semibold text-xs text-white">Organic Chat</h4>
                  <p className="text-[10px] text-muted-foreground">Hang out with organic fans</p>
                </div>
              </div>
              <Button asChild size="sm" variant="outline" className="h-8 rounded-lg text-[10px] border-white/10 hover:bg-white/5">
                <Link to="/chat">Join Chat</Link>
              </Button>
            </div>

            {/* Profile Status */}
            <div className="p-3.5 sm:p-4 bg-[#141416] border border-white/5 rounded-2xl space-y-3">
              <div>
                <h4 className="font-semibold text-xs text-white">Card Setup Status</h4>
                {isProfileSetup ? (
                  <p className="text-[10px] text-[#10B981] font-medium mt-1">✨ Credentials completely active and public!</p>
                ) : (
                  <p className="text-[10px] text-[#E8B84B] font-medium mt-1">⚠️ Profile details incomplete. Socials needed.</p>
                )}
              </div>
              <div className="flex gap-2">
                <Button asChild size="sm" variant="outline" className="h-8 rounded-lg text-[10px] flex-1 border-white/10 hover:bg-white/5">
                  <Link to="/dashboard/settings">Settings</Link>
                </Button>
                {profile?.username && (
                  <Button asChild size="sm" variant="outline" className="h-8 rounded-lg text-[10px] flex-1 border-white/10 hover:bg-white/5">
                    <a href={`/profile/${profile.username}`} target="_blank" rel="noopener noreferrer">View Public</a>
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* COLUMN 2: Chronological XP History Ledger (3/5 size) */}
        <div className="md:col-span-3 space-y-6">
          <div className="space-y-4">
            <h3 className="font-heading font-black text-sm uppercase tracking-wider text-white/60 flex items-center gap-2">
              <History className="h-4 w-4 text-primary" /> XP History Ledger
            </h3>

            <div className="bg-[#141416] border border-white/5 rounded-2xl overflow-hidden shadow-sm">
              {loadingDash ? (
                <div className="p-8 text-center"><Loader2 className="h-5 w-5 animate-spin mx-auto text-primary" /></div>
              ) : xpHistory.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-foreground leading-relaxed">
                  🗂️ No history logged in the new transaction ledger yet.<br />
                  Earn XP by completing quizzes or logging in streak days!
                </div>
              ) : (
                <div className="divide-y divide-white/5">
                  {xpHistory.map((item) => {
                    const date = new Date(item.timestamp).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit"
                    });
                    return (
                      <div key={item.$id} className="p-4 flex items-center justify-between gap-4 transition-all duration-150 hover:bg-white/[0.01]">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0 text-white/60">
                            {item.reason.toLowerCase().includes("quiz") ? <Trophy className="h-4 w-4" /> : <Calendar className="h-4 w-4" />}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-white truncate">{item.reason}</p>
                            <span className="text-[10px] text-muted-foreground font-mono">{date}</span>
                          </div>
                        </div>
                        
                        <span className="text-xs font-bold font-mono text-[#E8B84B] bg-[#E8B84B]/5 border border-[#E8B84B]/10 px-2 py-0.5 rounded-lg flex-shrink-0">
                          +{item.amount} XP
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Saved Bookmarks */}
          <div className="space-y-4">
            <h3 className="font-heading font-black text-sm uppercase tracking-wider text-white/60 flex items-center gap-2">
              <Bookmark className="h-4 w-4 text-[#E8B84B]" /> Bookmarked Discussions
            </h3>

            <div className="bg-[#141416] border border-white/5 rounded-2xl overflow-hidden shadow-sm">
              {loadingBookmarks ? (
                <div className="p-8 text-center"><Loader2 className="h-5 w-5 animate-spin mx-auto text-primary" /></div>
              ) : bookmarks.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-foreground leading-relaxed">
                  🔖 No bookmarked discussions yet.<br />
                  Save interesting topics from the forum to read them later!
                </div>
              ) : (
                <div className="divide-y divide-white/5">
                  {bookmarks.map((thread) => (
                    <Link 
                      key={thread.$id} 
                      to={`/forum/${thread.$id}`}
                      className="p-4 flex items-center justify-between gap-4 transition-all duration-150 hover:bg-white/[0.01]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0 text-white/60">
                          <MessageSquare className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-semibold text-white hover:text-[#E8B84B] transition-colors truncate block">
                            {thread.title}
                          </span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            {thread.repliesCount ?? 0} replies · {thread.viewCount ?? 0} views
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleBookmarkToggle(thread);
                        }}
                        className="p-1.5 rounded-lg border border-transparent hover:border-white/10 hover:bg-white/[0.02] text-amber-500 hover:text-amber-400 transition-colors cursor-pointer"
                        title="Unsave Bookmark"
                      >
                        <Bookmark className="h-3.5 w-3.5 fill-current" />
                      </button>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* Guard to ensure only admins can access /admin routes */
function AdminRoute({ children }) {
  const { profile, isLoading } = useAuthStore();
  if (isLoading) return <PageSpinner />;
  
  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin" || profile?.role === "moderator";
  if (!isAdmin) return <Navigate to="/dashboard" replace />;
  
  return children;
}

export function AppRoutes() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageSpinner />}>
        <StreakTracker />
         <Routes>
          {/* Public Pages Layout (No Sidebar, Top Navbar) */}
          <Route element={<GlobalLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
          </Route>

          {/* Site Layout (Collapsible Sidebar, Top Header with avatar & page title) */}
          <Route element={<SidebarProvider><DashboardLayout /></SidebarProvider>}>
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

            {/* Restricted pages requiring authentication inside the Sidebar Layout */}
            <Route element={<ProtectedRoute><Outlet /></ProtectedRoute>}>
              <Route path="/dashboard" element={<UserDashboardHome />} />
              <Route path="/dashboard/settings" element={<ProfileSettings />} />
              <Route path="/chat" element={<Chatroom />} />
              <Route path="/quiz" element={<Quiz />} />
              <Route path="/forum" element={<Forum />} />
              <Route path="/forum/:threadId" element={<ThreadDetail />} />
            </Route>
          </Route>

            {/* Admin Dashboard Layout (Dedicated Admin Sidebar, No Global Navbar) */}
            <Route path="/admin" element={<AdminRoute><SidebarProvider><AdminLayout /></SidebarProvider></AdminRoute>}>
              <Route index element={<AdminDashboardHome />} />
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
