import { lazy, Suspense, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, Link, Outlet } from "react-router-dom";
import { PageSpinner } from "@/components/ui/PageSpinner";
import { useAuthStore } from "@/store/useAuthStore";
import { Button } from "@/components/ui/button";
import { useStreak } from "@/hooks/useStreak";
import { RefreshCw, Loader2, ShieldAlert } from "lucide-react";
import { useToast } from "@/context/ToastContext";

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

/* Auth Lazy Routes */
const Login = lazy(() => import("@/pages/auth/Login").then(m => ({ default: m.Login })));
const Register = lazy(() => import("@/pages/auth/Register").then(m => ({ default: m.Register })));
const VerifyEmail = lazy(() => import("@/pages/auth/VerifyEmail").then(m => ({ default: m.VerifyEmail })));
const ForgotPassword = lazy(() => import("@/pages/auth/ForgotPassword").then(m => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => import("@/pages/auth/ResetPassword").then(m => ({ default: m.ResetPassword })));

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

/* Admin Dashboard Home (Only for Admins) */
function AdminDashboardHome() {
  const { showSuccess, showError } = useToast();
  const [isRunning, setIsRunning] = useState(false);
  const [isBtnHovered, setIsBtnHovered] = useState(false);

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
            color: "#fff"
          }}>
            0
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


/* User Dashboard Home (For Everyone) */
function UserDashboardHome() {
  const { user, profile } = useAuthStore();
  const isProfileSetup = profile && profile.username && profile.bio && profile.avatar_url;

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="bg-card border border-border p-8 rounded-3xl space-y-4 shadow-sm relative overflow-hidden">
        {/* Decorative radial gradient */}
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-transparent pointer-events-none" />
        
        <h1 className="text-3xl md:text-4xl font-heading font-black tracking-tight">
          Welcome back, <span className="text-primary">{profile?.username || user?.name || "BKP Member"}</span>!
        </h1>
        <p className="text-muted-foreground text-sm max-w-xl">
          This is your private BKP membership dashboard. Manage your credentials, view your badges, and prove your knowledge.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Profile Status card */}
        <div className="p-6 bg-card border border-border rounded-2xl shadow-sm space-y-4">
          <h3 className="text-lg font-bold font-heading">Profile Card Status</h3>
          {isProfileSetup ? (
            <p className="text-sm text-emerald-400 font-medium">✨ Your public profile card is active and verified!</p>
          ) : (
            <p className="text-sm text-amber-400 font-medium">⚠️ Your profile is incomplete. Please setup your bio, avatar, and social links.</p>
          )}
          
          <div className="flex gap-3 pt-2">
            <Button asChild variant="default" size="sm">
              <Link to="/dashboard/settings">Edit Settings</Link>
            </Button>
            {profile?.username && (
              <Button asChild variant="outline" size="sm">
                <a href={`/profile/${profile.username}`} target="_blank" rel="noopener noreferrer">
                  View Public Card
                </a>
              </Button>
            )}
          </div>
        </div>

        {/* Quizzes quick links */}
        <div className="p-6 bg-card border border-border rounded-2xl shadow-sm space-y-4">
          <h3 className="text-lg font-bold font-heading">BKP Quiz</h3>
          <p className="text-sm text-muted-foreground">
            Think you have what it takes? Take the certified BKP quotient quiz to earn badges on your profile card.
          </p>
          <div className="pt-2">
            <Button asChild variant="outline" size="sm" className="border-primary/20 text-primary hover:bg-primary/10">
              <Link to="/quiz">Play BKP Quiz</Link>
            </Button>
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
          </Route>


          {/* ─── Auth routes (no sidebar) ─── */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          {/* Catch All */}
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
