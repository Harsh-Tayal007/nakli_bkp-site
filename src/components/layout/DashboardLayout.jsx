import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { 
  ShieldAlert, LayoutDashboard, Database, 
  Users, Settings, Image as ImageIcon,
  Menu, X, Pin, PinOff, LogOut, Link2, CheckSquare
} from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { useSidebar } from "@/context/SidebarContext";
import { Button } from "@/components/ui/button";
import { useToast } from "@/context/ToastContext";

// Define the inner sidebar content so we can reuse it
function SidebarContent() {
  const { 
    isOpen, setIsOpen, isPinned, isMobile, 
    toggleSidebar, togglePin, handleSidebarLeave 
  } = useSidebar();
  
  const { user, profile, logout } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();
  const { showSuccess } = useToast();

  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin" || profile?.role === "moderator";
  const currentPath = location.pathname;
  
  // Decide which root path we are rendering navigation for
  const isViewingAdmin = currentPath.startsWith("/admin");

  const handleLogout = async () => {
    await logout();
    showSuccess("Logged out successfully");
    navigate("/login");
  };

  const adminLinks = [
    { name: "Admin Home", path: "/admin", icon: ShieldAlert },
    { name: "Proofs Archive", path: "/admin/proofs", icon: Database },
    { name: "Quizzes", path: "/admin/quizzes", icon: CheckSquare },
    { name: "Users", path: "/admin/users", icon: Users },
    { name: "Artist Hub", path: "/admin/artist", icon: ImageIcon },
    { name: "Links", path: "/admin/links", icon: Link2 },
    { name: "Home Builder", path: "/admin/builder", icon: Settings },
  ];

  const userLinks = [
    { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { name: "Settings", path: "/dashboard/settings", icon: Settings },
  ];

  const activeLinks = isViewingAdmin ? adminLinks : userLinks;

  return (
    <motion.aside
      initial={false}
      animate={{ 
        width: isOpen || isPinned ? 280 : isMobile ? 0 : 80,
        x: isMobile && !isOpen ? -280 : 0
      }}
      onMouseEnter={() => { if (!isMobile && !isPinned) setIsOpen(true); }}
      onMouseLeave={handleSidebarLeave}
      className="fixed inset-y-0 left-0 z-50 bg-card border-r border-border flex flex-col shadow-2xl md:shadow-none overflow-hidden whitespace-nowrap"
    >
      {/* Header */}
      <div className={`h-20 flex items-center border-b border-border shrink-0 ${isOpen || isPinned ? 'justify-between px-6' : 'justify-center px-0'}`}>
        <Link to="/" className={`flex items-center ${isOpen || isPinned ? 'gap-3' : 'gap-0'}`}>
          <div className="w-9 h-9 rounded-full overflow-hidden border border-border shrink-0">
            <img src="/logo.png" alt="Logo" className="w-full h-full object-cover" />
          </div>
          <motion.div 
            animate={{ 
              opacity: isOpen || isPinned ? 1 : 0,
              width: isOpen || isPinned ? "auto" : 0
            }} 
            className="flex flex-col overflow-hidden"
          >
            <span className="font-heading font-black text-xl tracking-tight leading-none">
              <span className="text-primary">H</span>ail<span className="text-primary">B</span>antai
            </span>
            {isViewingAdmin ? (
              <span className="text-[10px] font-bold text-red-500 uppercase tracking-widest mt-0.5">Super Admin</span>
            ) : (
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-0.5">User</span>
            )}
          </motion.div>
        </Link>
        
        {/* Desktop Pin Button */}
        {!isMobile && (isOpen || isPinned) && (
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
      <div className="flex-1 overflow-y-auto py-6 px-4 space-y-1 scrollbar-hide">
        {activeLinks.map(link => {
          const active = currentPath === link.path;
          return (
            <Link
              key={link.name}
              to={link.path}
              onClick={() => isMobile && toggleSidebar()}
              className={`flex items-center gap-4 px-3 py-3 rounded-xl transition-all group ${
                active 
                  ? "bg-primary text-primary-foreground font-semibold shadow-lg shadow-primary/20" 
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
              title={!isOpen && !isPinned ? link.name : undefined}
            >
              <link.icon className={`h-5 w-5 shrink-0 ${active ? "text-primary-foreground" : "text-muted-foreground group-hover:text-foreground"}`} />
              <motion.span animate={{ opacity: isOpen || isPinned ? 1 : 0 }} className="truncate">
                {link.name}
              </motion.span>
            </Link>
          );
        })}
      </div>

      {/* User Footer */}
      <div className="p-4 border-t border-border shrink-0">
        <div className={`flex items-center gap-3 p-2 rounded-xl transition-colors ${isOpen || isPinned ? "bg-muted/50 border border-border" : ""}`}>
          <div className="w-10 h-10 rounded-full overflow-hidden border border-border shrink-0">
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-primary/20 text-primary flex items-center justify-center font-bold">
                {user?.name?.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
        <motion.div 
          animate={{ 
            opacity: isOpen || isPinned ? 1 : 0, 
            width: isOpen || isPinned ? "auto" : 0 
          }} 
          className="flex-1 min-w-0 overflow-hidden"
        >
          <p className="font-bold text-sm truncate">{profile?.username || user?.name}</p>
          <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
        </motion.div>
        </div>

        <motion.div animate={{ opacity: isOpen || isPinned ? 1 : 0, height: isOpen || isPinned ? "auto" : 0 }} className="overflow-hidden mt-2">
          <Button variant="ghost" onClick={handleLogout} className="w-full justify-start text-red-500 hover:text-red-400 hover:bg-red-500/10">
            <LogOut className="mr-2 h-4 w-4" /> Sign Out
          </Button>
        </motion.div>
      </div>
    </motion.aside>
  );
}

export function DashboardLayout() {
  const { isMobile, isOpen, isPinned, toggleSidebar, handleEdgeHover } = useSidebar();

  return (
    <div className="min-h-screen bg-background text-foreground flex overflow-hidden">
      {/* Edge hover trigger for desktop */}
      {!isMobile && !isPinned && (
        <div 
          className="fixed inset-y-0 left-0 w-2 z-40 bg-transparent hover:bg-primary/5 transition-colors cursor-e-resize"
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

      <SidebarContent />

      {/* Main Content Area */}
      <motion.main 
        initial={false}
        animate={{ 
          marginLeft: isMobile ? 0 : (isPinned ? 280 : 80)
        }}
        className="flex-1 flex flex-col min-h-screen overflow-hidden"
      >
        {/* Mobile Header */}
        {isMobile && (
          <header className="h-16 border-b border-border bg-card/80 backdrop-blur-md flex items-center px-4 shrink-0 sticky top-0 z-30">
            <button onClick={toggleSidebar} className="p-2 -ml-2 text-foreground">
              <Menu className="h-6 w-6" />
            </button>
            <span className="font-heading font-black text-xl ml-2">Dashboard</span>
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
