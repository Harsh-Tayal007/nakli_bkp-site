import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate, Link, Outlet } from "react-router-dom";
import { PageSpinner } from "@/components/ui/PageSpinner";
import { useAuthStore } from "@/store/useAuthStore";
import { Button } from "@/components/ui/button";

/* ─── Layouts & Guards (always loaded immediately) ─── */
import { PublicLayout } from "@/components/layout/PublicLayout";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { SidebarProvider } from "@/context/SidebarContext";

/* ─── Critical public pages (loaded immediately for LCP) ─── */
import { Home } from "@/pages/public/Home";

/* ══════════════════════════════════════════════
   LAZY IMPORTS
   Loaded dynamically when the user navigates.
   ══════════════════════════════════════════════ */

/* Public Lazy Routes */
const Archive = lazy(() => import("@/pages/public/Archive").then(m => ({ default: m.Archive })));
const ArtistHub = lazy(() => import("@/pages/public/ArtistHub").then(m => ({ default: m.ArtistHub })));
const ProofDetail = lazy(() => import("@/pages/public/ProofDetail").then(m => ({ default: m.ProofDetail })));
const UserProfile = lazy(() => import("@/pages/public/UserProfile").then(m => ({ default: m.UserProfile })));
const Quiz = lazy(() => import("@/pages/public/Quiz").then(m => ({ default: m.Quiz })));

/* Auth Lazy Routes */
const Login = lazy(() => import("@/pages/auth/Login").then(m => ({ default: m.Login })));
const Register = lazy(() => import("@/pages/auth/Register").then(m => ({ default: m.Register })));
const VerifyEmail = lazy(() => import("@/pages/auth/VerifyEmail").then(m => ({ default: m.VerifyEmail })));

/* Admin/Dashboard Lazy Routes */
const Proofs = lazy(() => import("@/pages/admin/Proofs").then(m => ({ default: m.Proofs })));
const ArtistHubEditor = lazy(() => import("@/pages/admin/ArtistHubEditor").then(m => ({ default: m.ArtistHubEditor })));
const CommunityLinks = lazy(() => import("@/pages/admin/CommunityLinks").then(m => ({ default: m.CommunityLinks })));
const Users = lazy(() => import("@/pages/admin/Users").then(m => ({ default: m.Users })));
const HomepageBuilder = lazy(() => import("@/pages/admin/HomepageBuilder").then(m => ({ default: m.HomepageBuilder })));
const ProfileSettings = lazy(() => import("@/pages/admin/ProfileSettings").then(m => ({ default: m.ProfileSettings })));
const Quizzes = lazy(() => import("@/pages/admin/Quizzes").then(m => ({ default: m.Quizzes })));

/* Admin Dashboard Home (Only for Admins) */
function AdminDashboardHome() {
  return (
    <div>
      <h1 className="text-3xl font-heading font-black mb-6">Admin Overview</h1>
      <div className="grid gap-6 md:grid-cols-3">
        <div className="p-6 bg-card border border-border rounded-xl shadow-sm">
          <h3 className="text-lg font-medium text-muted-foreground mb-2">Total Proofs</h3>
          <p className="text-3xl font-bold">0</p>
        </div>
        <div className="p-6 bg-card border border-border rounded-xl shadow-sm">
          <h3 className="text-lg font-medium text-muted-foreground mb-2">Active Users</h3>
          <p className="text-3xl font-bold">0</p>
        </div>
        <div className="p-6 bg-card border border-border rounded-xl shadow-sm">
          <h3 className="text-lg font-medium text-muted-foreground mb-2">Pending Reviews</h3>
          <p className="text-3xl font-bold">0</p>
        </div>
      </div>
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
        <Routes>
          {/* ─── 🌍 Public routes ─── */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/archive" element={<Archive />} />
            <Route path="/archive/:id" element={<ProofDetail />} />
            <Route path="/hub" element={<ArtistHub />} />
            <Route path="/profile/:username" element={<UserProfile />} />
            <Route path="/quiz" element={<Quiz />} />
          </Route>

          {/* ─── Auth routes ─── */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          
          {/* ─── 🛡️ Dashboard routes (Both Admin & User) ─── */}
          <Route element={
            <ProtectedRoute>
              <SidebarProvider>
                <DashboardLayout />
              </SidebarProvider>
            </ProtectedRoute>
          }>
            
            {/* User Dashboard */}
            <Route path="/dashboard">
              <Route index element={<UserDashboardHome />} />
              <Route path="settings" element={<ProfileSettings />} />
            </Route>

            {/* Admin Exclusive Dashboard */}
            <Route path="/admin" element={<AdminRoute><Outlet /></AdminRoute>}>
              <Route index element={<AdminDashboardHome />} />
              <Route path="proofs" element={<Proofs />} />
              <Route path="artist" element={<ArtistHubEditor />} />
              <Route path="links" element={<CommunityLinks />} />
              <Route path="users" element={<Users />} />
              <Route path="builder" element={<HomepageBuilder />} />
              <Route path="quizzes" element={<Quizzes />} />
            </Route>

          </Route>

          {/* Catch All */}
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
