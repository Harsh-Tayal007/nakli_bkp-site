import { useState, useEffect } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldAlert, Database, Users, ImageIcon,
  Menu, X, Pin, PinOff, LogOut, Link2, CheckSquare, Trophy,
  Palette, MessageSquare, Award, ArrowLeft, Megaphone,
  Shield, Settings, Layers, MessagesSquare, Activity
} from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { useSidebar } from "@/context/SidebarContext";
import { useToast } from "@/context/ToastContext";
import { fetchPendingReports } from "@/services/forum/reportService";

function useFonts() {
  useEffect(() => {
    if (!document.getElementById("admin-global-fonts")) {
      const l = document.createElement("link");
      l.id = "admin-global-fonts";
      l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&display=swap";
      document.head.appendChild(l);
    }
  }, []);
}

function AdminSidebarLink({ link, active, expanded, onClick }) {
  const [hovered, setHovered] = useState(false);

  const style = {
    display: "flex",
    alignItems: "center",
    gap: "14px",
    padding: "10px 14px",
    borderRadius: "10px",
    fontSize: "13px",
    fontFamily: "'Inter', sans-serif",
    textDecoration: "none",
    transition: "all 0.15s ease",
    background: active
      ? "rgba(232, 184, 75, 0.08)"
      : hovered
        ? "rgba(255, 255, 255, 0.025)"
        : "transparent",
    color: active
      ? "#E8B84B"
      : hovered
        ? "#fff"
        : "rgba(255, 255, 255, 0.55)",
    borderLeft: active ? "3px solid #E8B84B" : "3px solid transparent",
    fontWeight: active ? 600 : 500,
    cursor: "pointer",
  };

  return (
    <Link
      to={link.path}
      onClick={onClick}
      style={style}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      title={!expanded ? link.name : undefined}
    >
      <link.icon
        style={{
          height: "16px",
          width: "16px",
          flexShrink: 0,
          color: active ? "#E8B84B" : hovered ? "#fff" : "rgba(255,255,255,0.45)",
          transition: "color 0.15s ease"
        }}
      />
      <motion.span
        animate={{ opacity: expanded ? 1 : 0, width: expanded ? "auto" : 0 }}
        style={{ overflow: "hidden", whiteSpace: "nowrap" }}
      >
        {link.name}
      </motion.span>
      {expanded && link.badge > 0 && (
        <span className="ml-auto px-1.5 py-0.5 text-[9px] font-mono font-extrabold rounded-full bg-rose-600 text-white leading-none">
          {link.badge > 99 ? "99+" : link.badge}
        </span>
      )}
    </Link>
  );
}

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

  const [badgeCount, setBadgeCount] = useState(0);

  useEffect(() => {
    fetchPendingReports()
      .then(docs => setBadgeCount(docs.length))
      .catch(() => {});
  }, []);

  const handleLogout = async () => {
    await logout();
    showSuccess("Logged out successfully");
    navigate("/login");
  };

  const adminLinks = [
    { name: "Admin Home", path: "/admin", icon: ShieldAlert },
    { name: "Stats & Analytics", path: "/admin/stats", icon: Activity },
    { name: "Verified Milestones", path: "/admin/milestones", icon: Database },
    { name: "Quizzes", path: "/admin/quizzes", icon: CheckSquare },
    { name: "Users", path: "/admin/users", icon: Users },
    { name: "Artist Hub", path: "/admin/artist", icon: ImageIcon },
    { name: "Fan Artworks", path: "/admin/artworks", icon: Palette },
    { name: "Fan Wall", path: "/admin/wall", icon: MessageSquare },
    { name: "Leaderboard", path: "/admin/leaderboard", icon: Trophy },
    { name: "Concert Badges", path: "/admin/concerts", icon: Award },
    { name: "Updates", path: "/admin/updates", icon: Megaphone },
    { name: "Links", path: "/admin/links", icon: Link2 },
    { name: "Home Builder", path: "/admin/builder", icon: Shield },
    { name: "Footer Config", path: "/admin/footer", icon: Settings },
    { name: "About Builder", path: "/admin/about", icon: Layers },
    { name: "Moderation Panel", path: "/admin/forum", icon: ShieldAlert, badge: badgeCount },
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
      style={{
        position: "fixed",
        top: 0,
        bottom: 0,
        left: 0,
        zIndex: 50,
        backgroundImage: "linear-gradient(to bottom, #0e0e10, #111113)",
        borderRight: "1px solid rgba(255, 255, 255, 0.07)",
        display: "flex",
        flexDirection: "column",
        boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
        overflow: "hidden",
        whiteSpace: "nowrap",
        paddingBottom: "env(safe-area-inset-bottom, 0px)"
      }}
    >
      {/* Header */}
      <div
        style={{
          height: "calc(68px + env(safe-area-inset-top, 0px))",
          paddingTop: "env(safe-area-inset-top, 0px)",
          display: "flex",
          alignItems: "center",
          flexShrink: 0,
          paddingLeft: "16px",
          paddingRight: "16px",
          borderBottom: "1px solid rgba(255, 255, 255, 0.07)",
          gap: "12px"
        }}
      >
        <Link to="/" style={{ display: "flex", alignItems: "center", gap: "12px", flexShrink: 0, textDecoration: "none" }} onClick={() => isMobile && toggleSidebar()}>
          <div
            style={{
              width: "32px",
              height: "32px",
              borderRadius: "50%",
              overflow: "hidden",
              border: "1px solid rgba(255, 255, 255, 0.1)",
              flexShrink: 0,
              background: "rgba(255, 255, 255, 0.03)"
            }}
          >
            <img src="/logo.png" alt="Logo" style={{ width: "100%", height: "100%", objectCover: "cover" }} />
          </div>
        </Link>
        <motion.div
          animate={{ opacity: expanded ? 1 : 0, width: expanded ? "auto" : 0 }}
          transition={{ duration: 0.15 }}
          style={{
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            flex: 1,
            minWidth: 0
          }}
        >
          <span
            style={{
              fontFamily: "'Instrument Serif', serif",
              fontStyle: "italic",
              fontSize: "19px",
              lineHeight: 1,
              whiteSpace: "nowrap",
              color: "#fff"
            }}
          >
            <span style={{ color: "#E8B84B" }}>H</span>ail<span style={{ color: "#E8B84B" }}>B</span>antai
          </span>
          <span
            style={{
              fontFamily: "'DM Mono', monospace",
              fontSize: "9px",
              fontWeight: 500,
              color: "#E8B84B",
              textTransform: "uppercase",
              letterSpacing: "0.15em",
              marginTop: "2px",
              whiteSpace: "nowrap"
            }}
          >
            Admin Console
          </span>
        </motion.div>

        {/* Desktop Pin Button */}
        {!isMobile && expanded && (
          <button
            onClick={togglePin}
            style={{
              background: "transparent",
              border: "none",
              cursor: "pointer",
              color: "rgba(255,255,255,0.45)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 0
            }}
            onMouseEnter={(e) => e.currentTarget.style.color = "#E8B84B"}
            onMouseLeave={(e) => e.currentTarget.style.color = "rgba(255,255,255,0.45)"}
          >
            {isPinned ? <PinOff style={{ height: "16px", width: "16px" }} /> : <Pin style={{ height: "16px", width: "16px" }} />}
          </button>
        )}
        {/* Mobile Close */}
        {isMobile && (
          <button
            onClick={toggleSidebar}
            style={{
              background: "transparent",
              border: "none",
              cursor: "pointer",
              color: "rgba(255,255,255,0.45)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 0
            }}
            onMouseEnter={(e) => e.currentTarget.style.color = "#fff"}
            onMouseLeave={(e) => e.currentTarget.style.color = "rgba(255,255,255,0.45)"}
          >
            <X style={{ height: "20px", width: "20px" }} />
          </button>
        )}
      </div>

      {/* Navigation */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          overflowX: "hidden",
          paddingTop: "16px",
          paddingBottom: "16px",
          paddingLeft: "8px",
          paddingRight: "8px",
          display: "flex",
          flexDirection: "column",
          gap: "4px"
        }}
      >
        {adminLinks.map(link => {
          const active = currentPath === link.path;
          return (
            <AdminSidebarLink
              key={link.name}
              link={link}
              active={active}
              expanded={expanded}
              onClick={() => isMobile && toggleSidebar()}
            />
          );
        })}
      </div>

      {/* User Footer */}
      {user && (
        <div style={{ padding: "12px", borderTop: "1px solid rgba(255,255,255,0.07)", flexShrink: 0 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              padding: "8px",
              borderRadius: "10px",
              background: expanded ? "rgba(255,255,255,0.015)" : "transparent",
              border: expanded ? "1px solid rgba(255,255,255,0.03)" : "1px solid transparent",
              transition: "all 0.15s ease"
            }}
          >
            <div
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "50%",
                overflow: "hidden",
                border: "1px solid rgba(232, 184, 75, 0.3)",
                flexShrink: 0,
                background: "rgba(232, 184, 75, 0.05)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "12px",
                fontWeight: "bold",
                color: "#E8B84B"
              }}
            >
              {profile?.avatar_url
                ? <img src={profile.avatar_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                : user?.name?.charAt(0).toUpperCase()
              }
            </div>
            <motion.div
              animate={{ opacity: expanded ? 1 : 0, width: expanded ? "auto" : 0 }}
              transition={{ duration: 0.15 }}
              style={{
                flex: 1,
                minWidth: 0,
                overflow: "hidden"
              }}
            >
              <p style={{ margin: 0, fontWeight: 600, fontSize: "12px", color: "#fff" }}>{profile?.username || user?.name}</p>
              <p style={{ margin: 0, fontSize: "10px", color: "rgba(255,255,255,0.35)", overflow: "hidden", textOverflow: "ellipsis" }}>{user?.email}</p>
            </motion.div>
          </div>

          {/* Navigation Helpers */}
          <motion.div animate={{ opacity: expanded ? 1 : 0, height: expanded ? "auto" : 0 }} style={{ overflow: "hidden", marginTop: "8px", display: "flex", flexDirection: "column", gap: "4px" }}>
            <Link
              to="/dashboard"
              style={{
                display: "flex",
                alignItems: "center",
                padding: "8px 12px",
                fontSize: "11px",
                fontWeight: 600,
                color: "rgba(255,255,255,0.45)",
                textDecoration: "none",
                borderRadius: "10px",
                transition: "all 0.15s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "rgba(255,255,255,0.02)";
                e.currentTarget.style.color = "#fff";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "transparent";
                e.currentTarget.style.color = "rgba(255,255,255,0.45)";
              }}
            >
              <ArrowLeft style={{ marginRight: "10px", height: "14px", width: "14px", flexShrink: 0 }} />
              User Dashboard
            </Link>

            <Link
              to="/"
              style={{
                display: "flex",
                alignItems: "center",
                padding: "8px 12px",
                fontSize: "11px",
                fontWeight: 600,
                color: "rgba(255,255,255,0.45)",
                textDecoration: "none",
                borderRadius: "10px",
                transition: "all 0.15s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "rgba(255,255,255,0.02)";
                e.currentTarget.style.color = "#fff";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "transparent";
                e.currentTarget.style.color = "rgba(255,255,255,0.45)";
              }}
            >
              <ArrowLeft style={{ marginRight: "10px", height: "14px", width: "14px", flexShrink: 0 }} />
              Back to Site
            </Link>

            <button
              onClick={handleLogout}
              style={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                background: "transparent",
                border: "none",
                cursor: "pointer",
                padding: "8px 12px",
                borderRadius: "10px",
                fontSize: "11px",
                fontFamily: "'Inter', sans-serif",
                fontWeight: 600,
                color: "#f47373",
                transition: "all 0.15s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "rgba(220,60,60,0.1)";
                e.currentTarget.style.color = "#ff8c8c";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "transparent";
                e.currentTarget.style.color = "#f47373";
              }}
            >
              <LogOut style={{ marginRight: "10px", height: "14px", width: "14px", flexShrink: 0 }} />
              Sign Out
            </button>
          </motion.div>
        </div>
      )}
    </motion.aside>
  );
}

export function AdminLayout() {
  useFonts();
  const { isMobile, isOpen, isPinned, toggleSidebar, handleEdgeHover } = useSidebar();
  const sidebarWidth = isMobile ? 0 : (isPinned ? 272 : 68);

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(160deg, #0e0e10 0%, #111113 100%)",
        color: "#ffffff",
        display: "flex",
        overflow: "hidden",
        fontFamily: "'Inter', sans-serif"
      }}
    >
      {/* Edge hover trigger for desktop */}
      {!isMobile && !isPinned && (
        <div
          style={{
            position: "fixed",
            top: 0,
            bottom: 0,
            left: 0,
            width: "10px",
            zIndex: 40,
            background: "transparent",
            cursor: "e-resize"
          }}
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
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 40,
              background: "rgba(14,14,16,0.8)",
              backdropFilter: "blur(4px)"
            }}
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
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          minHeight: "100vh",
          overflow: "hidden"
        }}
      >
        {/* Mobile Header */}
        {isMobile && (
          <header
            style={{
              height: "calc(64px + env(safe-area-inset-top, 0px))",
              paddingTop: "env(safe-area-inset-top, 0px)",
              borderBottom: "1px solid rgba(255,255,255,0.07)",
              background: "rgba(14,14,16,0.8)",
              backdropFilter: "blur(12px)",
              display: "flex",
              alignItems: "center",
              paddingLeft: "16px",
              paddingRight: "16px",
              flexShrink: 0,
              position: "sticky",
              top: 0,
              zIndex: 30
            }}
          >
            <button
              onClick={toggleSidebar}
              style={{
                background: "transparent",
                border: "none",
                color: "#fff",
                cursor: "pointer",
                padding: "8px",
                marginLeft: "-8px"
              }}
            >
              <Menu style={{ height: "24px", width: "24px" }} />
            </button>
            <span
              style={{
                fontFamily: "'Instrument Serif', serif",
                fontStyle: "italic",
                fontSize: "20px",
                marginLeft: "8px",
                color: "#fff"
              }}
            >
              Admin Console
            </span>
          </header>
        )}

        {/* Page Content */}
        <div style={{ 
          flex: 1, 
          overflowY: "auto", 
          paddingLeft: isMobile ? "16px" : "32px",
          paddingRight: isMobile ? "16px" : "32px",
          paddingTop: isMobile ? "16px" : "32px",
          paddingBottom: `calc(${isMobile ? "16px" : "32px"} + env(safe-area-inset-bottom, 0px))`
        }}>
          <div style={{ maxWidth: "1200px", marginLeft: "auto", marginRight: "auto" }}>
            <Outlet />
          </div>
        </div>
      </motion.main>
    </div>
  );
}
