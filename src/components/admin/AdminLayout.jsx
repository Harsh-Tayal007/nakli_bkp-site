import { useState, useEffect } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useAuthStore } from "@/store/useAuthStore";
import { Button } from "@/components/ui/button";
import { 
  LayoutDashboard, 
  LogOut, 
  FileText, 
  Users, 
  Link as LinkIcon, 
  Settings, 
  UserCircle, 
  HelpCircle, 
  User, 
  Menu, 
  X, 
  Lock 
} from "lucide-react";
import { PageSpinner } from "@/components/ui/PageSpinner";

export function AdminLayout() {
  const { user, profile, isLoading, logout } = useAuthStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const isAdmin = profile?.role === "super_admin" || profile?.role === "admin" || profile?.role === "moderator";

  const navItems = [
    { name: "Dashboard", path: "/admin", icon: LayoutDashboard },
    ...(isAdmin ? [
      { name: "Proofs Archive", path: "/admin/proofs", icon: FileText },
      { name: "Quiz Manager", path: "/admin/quizzes", icon: HelpCircle },
      { name: "User Roles", path: "/admin/users", icon: Users },
      { name: "Artist Hub", path: "/admin/artist", icon: UserCircle },
      { name: "Community Links", path: "/admin/links", icon: LinkIcon },
      { name: "Home Builder", path: "/admin/builder", icon: Settings },
    ] : []),
    { name: "Profile Settings", path: "/admin/settings", icon: User },
  ];

  // Restrict Admin paths from non-admin users
  const adminOnlyPaths = [
    "/admin/proofs",
    "/admin/quizzes",
    "/admin/users",
    "/admin/artist",
    "/admin/links",
    "/admin/builder"
  ];
  const isTryingToAccessAdminRoute = adminOnlyPaths.some(path => location.pathname.startsWith(path));

  // Close mobile sidebar on route change
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMobileMenuOpen(false);
  }, [location.pathname]);

  if (isLoading) {
    return <PageSpinner />;
  }

  // Render Sidebar Content (shared between mobile drawer and desktop side panel)
  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-card text-card-foreground">
      {/* Header Logo */}
      <div className="h-16 flex items-center justify-between px-6 border-b border-border">
        <Link to="/" className="text-xl font-heading font-bold text-primary flex items-center gap-3">
          <div className="w-8 h-8 rounded-full overflow-hidden border border-border">
            <img src="/logo.png" alt="HailBantai Logo" className="w-full h-full object-cover" />
          </div>
          <span className="text-lg font-heading font-black text-foreground">
            <span className="text-primary font-black">H</span>ail<span className="text-primary font-black">B</span>antai
          </span>
          {profile?.role && (
            <span className="text-[9px] bg-primary/10 text-primary border border-primary/20 px-1 py-0.5 rounded font-bold uppercase">
              {profile.role.replace("_", " ")}
            </span>
          )}
        </Link>
        <button 
          className="md:hidden p-1 rounded-md hover:bg-muted text-muted-foreground"
          onClick={() => setMobileMenuOpen(false)}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Nav Menu */}
      <div className="flex-1 overflow-y-auto py-6 px-4 space-y-1">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.name}
              to={item.path}
              className={`flex items-center px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                isActive
                  ? "bg-primary text-primary-foreground font-semibold shadow-lg shadow-primary/10"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <item.icon className="mr-3 h-5 w-5 shrink-0" />
              {item.name}
            </Link>
          );
        })}
      </div>

      {/* Sidebar Footer with user info & logout */}
      <div className="p-4 border-t border-border bg-muted/20">
        <div className="flex items-center gap-3 mb-4 px-2">
          <div className="w-10 h-10 rounded-xl overflow-hidden border border-border bg-muted shrink-0 flex items-center justify-center">
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt="Profile Avatar" className="w-full h-full object-cover" />
            ) : (
              <span className="font-heading font-bold text-sm text-muted-foreground">
                {user?.name?.[0]?.toUpperCase() || "U"}
              </span>
            )}
          </div>
          <div className="text-sm truncate min-w-0 flex-1">
            <p className="font-bold text-foreground truncate">{user?.name}</p>
            <p className="text-[11px] text-muted-foreground/60 truncate tracking-wide select-all">{user?.email}</p>
          </div>
        </div>
        
        <Button 
          variant="outline" 
          className="w-full justify-start text-red-500 hover:text-red-600 hover:bg-red-500/10 border-red-500/20" 
          onClick={handleLogout}
        >
          <LogOut className="mr-2 h-4 w-4 shrink-0" />
          Sign Out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background flex">
      {/* ─── DESKTOP PERSISTENT SIDEBAR ─── */}
      <aside className="w-64 border-r border-border hidden md:block shrink-0 h-screen sticky top-0">
        {renderSidebarContent()}
      </aside>

      {/* ─── MOBILE DRAWER (ANIMATED) ─── */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden">
            {/* Backdrop Overlay */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />
            {/* Slide-out Sidebar Drawer */}
            <motion.aside 
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="relative w-72 max-w-[80vw] h-full shadow-2xl z-50 shrink-0"
            >
              {renderSidebarContent()}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* ─── MAIN PANEL ─── */}
      <main className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Mobile Header Bar */}
        <header className="h-16 border-b border-border flex items-center justify-between px-6 md:hidden shrink-0 bg-card">
          <button 
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 -ml-2 rounded-md hover:bg-muted text-foreground"
          >
            <Menu className="h-6 w-6" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full overflow-hidden border border-border">
              <img src="/logo.png" alt="HailBantai Logo" className="w-full h-full object-cover" />
            </div>
            <span className="font-heading font-black text-foreground text-sm">
              <span className="text-primary font-black">H</span>ail<span className="text-primary font-black">B</span>antai
            </span>
          </div>
          <div className="w-6" /> {/* spacer */}
        </header>

        {/* Content Body Container */}
        <div className="flex-1 overflow-y-auto p-6 md:p-10">
          <AnimatePresence mode="wait">
            {isTryingToAccessAdminRoute && !isAdmin ? (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="max-w-md mx-auto my-12 text-center bg-card border border-border p-8 rounded-3xl space-y-6 shadow-xl"
              >
                <div className="w-16 h-16 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-center justify-center mx-auto text-red-500">
                  <Lock className="h-8 w-8" />
                </div>
                <div className="space-y-2">
                  <h2 className="text-2xl font-black font-heading">Access Denied</h2>
                  <p className="text-muted-foreground text-sm">
                    This section requires Admin or Moderator privileges. Your current role is <span className="text-primary font-bold">{profile?.role || "user"}</span>.
                  </p>
                </div>
                <Button onClick={() => navigate("/admin/settings")} className="w-full">
                  Go to Profile Settings
                </Button>
              </motion.div>
            ) : (
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="h-full"
              >
                <Outlet />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
