import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { 
  ShieldAlert, LayoutDashboard, Database, 
  Users, Settings, Image as ImageIcon,
  Menu, X, Pin, PinOff, LogOut, Link2, CheckSquare, Trophy,
  Palette, MessageSquare, Award, ArrowLeft, Megaphone
} from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { useSidebar } from "@/context/SidebarContext";
import { Button } from "@/components/ui/button";
import { useToast } from "@/context/ToastContext";

function AdminSidebarContent() {
  const { 
    isOpen, setIsOpen, isPinned, isMobile, 
    toggleSidebar, togglePin, handleSidebarLeave 
  } = useSidebar();
  
  const { user, profile, logout } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();
  const { showSuccess } = useToast();

  const currentPath = location.pathname;
  const expanded = isOpen || isPinned;

  const handleLogout = async () => {
    await logout();
    showSuccess("Logged out successfully");
    navigate("/login");
  };

  const adminLinks = [
    { name: "Admin Home", path: "/admin", icon: ShieldAlert },
    { name: "Verified Milestones", path: "/admin/milestones", icon: Database },
    { name: "Quizzes", path: "/admin/quizzes", icon: CheckSquare },
    { name: "Users", path: "/admin/users", icon: Users },
    { name: "Artist Hub", path: "/admin/artist", icon: ImageIcon },
    { name: "Fan Artworks", path: "/admin/artworks", icon: Palette },
    { name: "Fan Wall", path: "/admin/wall", icon: MessageSquare },
    { name: "Leaderboard", path: "/admin/leaderboard", icon: Trophy },
    { name: "Concert Badges", path: "/admin/concerts", icon: Award },
    { name: "Update Logs", path: "/admin/updates", icon: Megaphone },
    { name: "Links", path: "/admin/links", icon: Link2 },
    { name: "Home Builder", path: "/admin/builder", icon: Settings },
  ];

  return (
    <motion.aside
      initial={false}
      animate={{
        width: expanded ? 272 : isMobile ? 0 : 68,
        x: isMobile && !isOpen ? -288 : 0
      }}
      transition={{ type: "spring", stiffness: 320, damping: 32 }}
      onMouseEnter={() => { if (!isMobile && !isPinned) setIsOpen(true); }}
      onMouseLeave={handleSidebarLeave}
      className="fixed inset-y-0 left-0 z-50 bg-card border-r border-border flex flex-col shadow-2xl md:shadow-none overflow-hidden whitespace-nowrap"
    >
      {/* Header */}
      <div className="h-[68px] flex items-center shrink-0 px-4 border-b border-border gap-3">
        <Link to="/" className="flex items-center gap-3 shrink-0" onClick={() => isMobile && toggleSidebar()}>
          <div className="w-8 h-8 rounded-full overflow-hidden border border-border shrink-0 bg-muted">
            <img src="/logo.png" alt="Logo" className="w-full h-full object-cover" />
          </div>
        </Link>
        <motion.div
          animate={{ opacity: expanded ? 1 : 0, width: expanded ? "auto" : 0 }}
          transition={{ duration: 0.15 }}
          className="flex flex-col overflow-hidden flex-1 min-w-0"
        >
          <span className="font-heading font-black text-base tracking-tight leading-none whitespace-nowrap">
            <span className="text-primary">H</span>ail<span className="text-primary">B</span>antai
          </span>
          <span className="text-[9px] font-bold text-red-500 uppercase tracking-[0.15em] mt-0.5 whitespace-nowrap">
            Admin Console
          </span>
        </motion.div>
        
        {/* Desktop Pin Button */}
        {!isMobile && expanded && (
          <button onClick={togglePin} className="text-muted-foreground hover:text-foreground">
            {isPinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
          </button>
        )}
        {/* Mobile Close */}
        {isMobile && (
          <button onClick={toggleSidebar} className="text-muted-foreground hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar py-4 px-2 space-y-0.5">
        {adminLinks.map(link => {
          const active = currentPath === link.path;
          return (
            <Link
              key={link.name}
              to={link.path}
              onClick={() => isMobile && toggleSidebar()}
              className={`flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-sm transition-all group ${
                active 
                  ? "bg-amber-500/10 text-amber-500 border border-amber-500/20 font-semibold shadow-sm" 
                  : "text-muted-foreground hover:bg-muted/80 hover:text-foreground"
              }`}
              title={!expanded ? link.name : undefined}
            >
              <link.icon className={`h-4 w-4 shrink-0 transition-colors ${active ? "text-amber-500" : "text-muted-foreground group-hover:text-foreground"}`} />
              <motion.span animate={{ opacity: expanded ? 1 : 0, width: expanded ? "auto" : 0 }} className="truncate">
                {link.name}
              </motion.span>
            </Link>
          );
        })}
      </div>

      {/* User Footer */}
      {user && (
        <div className="p-3 border-t border-border shrink-0">
          <div className={`flex items-center gap-3 px-2 py-2 rounded-xl transition-colors ${expanded ? "bg-muted/40" : ""}`}>
            <div className="w-8 h-8 rounded-full overflow-hidden border border-border shrink-0 bg-muted flex items-center justify-center text-xs font-bold text-primary">
              {profile?.avatar_url
                ? <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
                : user?.name?.charAt(0).toUpperCase()
              }
            </div>
            <motion.div
              animate={{ opacity: expanded ? 1 : 0, width: expanded ? "auto" : 0 }}
              transition={{ duration: 0.15 }}
              className="flex-1 min-w-0 overflow-hidden"
            >
              <p className="font-semibold text-xs truncate">{profile?.username || user?.name}</p>
              <p className="text-[10px] text-muted-foreground truncate">{user?.email}</p>
            </motion.div>
          </div>

          {/* Navigation Helpers */}
          <motion.div animate={{ opacity: expanded ? 1 : 0, height: expanded ? "auto" : 0 }} className="overflow-hidden mt-2 space-y-1">
            <Link
              to="/dashboard"
              className="flex items-center w-full px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted rounded-xl transition-all"
            >
              <ArrowLeft className="mr-2.5 h-4 w-4 shrink-0" />
              User Dashboard
            </Link>
            
            <Link
              to="/"
              className="flex items-center w-full px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted rounded-xl transition-all"
            >
              <ArrowLeft className="mr-2.5 h-4 w-4 shrink-0" />
              Back to Site
            </Link>

            <Button variant="ghost" onClick={handleLogout} className="w-full justify-start text-red-500 hover:text-red-400 hover:bg-red-500/10 h-9 px-3 rounded-xl">
              <LogOut className="mr-2.5 h-4 w-4 shrink-0" /> Sign Out
            </Button>
          </motion.div>
        </div>
      )}
    </motion.aside>
  );
}

export function AdminLayout() {
  const { isMobile, isOpen, isPinned, toggleSidebar, handleEdgeHover } = useSidebar();
  const sidebarWidth = isMobile ? 0 : (isPinned ? 272 : 68);

  return (
    <div className="min-h-screen bg-background text-foreground flex overflow-hidden">
      {/* Edge hover trigger for desktop */}
      {!isMobile && !isPinned && (
        <div 
          className="fixed inset-y-0 left-0 w-2.5 z-40 bg-transparent hover:bg-primary/5 transition-colors cursor-e-resize"
          onMouseEnter={handleEdgeHover}
        />
      )}

      {/* Mobile Backdrop */}
      <AnimatePresence>
        {isMobile && isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={toggleSidebar}
            className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm"
          />
        )}
      </AnimatePresence>

      <AdminSidebarContent />

      {/* Main Content Area */}
      <motion.main 
        initial={false}
        animate={{ 
          marginLeft: sidebarWidth
        }}
        transition={{ type: "spring", stiffness: 320, damping: 32 }}
        className="flex-1 flex flex-col min-h-screen overflow-hidden"
      >
        {/* Mobile Header */}
        {isMobile && (
          <header className="h-16 border-b border-border bg-card/80 backdrop-blur-md flex items-center px-4 shrink-0 sticky top-0 z-30">
            <button onClick={toggleSidebar} className="p-2 -ml-2 text-foreground">
              <Menu className="h-6 w-6" />
            </button>
            <span className="font-heading font-black text-xl ml-2">Admin Console</span>
          </header>
        )}

        {/* Page Content */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8 scrollbar-hide">
          <div className="max-w-6xl mx-auto">
            <Outlet />
          </div>
        </div>
      </motion.main>
    </div>
  );
}
