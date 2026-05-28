import { useState, useEffect, useRef } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard, Settings, Menu, X, Pin, PinOff, LogOut,
  Trophy, MessageSquare, CheckSquare, HelpCircle,
  ChevronDown, Flame, User, Sparkles, Link2, Compass, Search, Megaphone,
  Image, MessagesSquare
} from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { useSidebar } from "@/context/SidebarContext";
import { useToast } from "@/context/ToastContext";
import { UserSearchModal } from "../profile/UserSearchModal";
import { StreakToast } from "@/components/streak/StreakToast";
import { useStreakToastStore } from "@/store/useStreakToastStore";
import { GlobalNavbar } from "../GlobalNavbar";

/* ─── no-scrollbar injection ─────────────────────────────────── */
if (typeof document !== "undefined" && !document.getElementById("__no-scrollbar__")) {
  const s = document.createElement("style");
  s.id = "__no-scrollbar__";
  s.textContent = ".no-scrollbar{scrollbar-width:none;-ms-overflow-style:none}.no-scrollbar::-webkit-scrollbar{display:none}";
  document.head.appendChild(s);
}

const EXPANDED_W = 272;
const COLLAPSED_W = 68;
const NAVBAR_H = 72;   // must match GlobalNavbar height
const SIDEBAR_H = 68;  // sidebar header height — kept close to navbar

/* ─── Section label ───────────────────────────────────────────── */
function NavLabel({ label, visible }) {
  if (!visible) return null;
  return (
    <motion.span
      animate={{ opacity: visible ? 1 : 0 }}
      transition={{ duration: 0.15 }}
      className="block px-3 mb-1 mt-3 text-[10px] font-black uppercase tracking-widest text-muted-foreground/40 select-none pointer-events-none"
    >
      {label}
    </motion.span>
  );
}

/* ─── Single nav item ─────────────────────────────────────────── */
function NavItem({ item, active, expanded, onClick }) {
  return (
    <Link
      to={item.path}
      onClick={onClick}
      className={`group relative flex items-center gap-3 w-full rounded-xl text-sm transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-primary/40
  ${expanded ? "px-3 py-2.5" : "justify-center p-2.5"}
  ${active
          ? "bg-primary text-primary-foreground font-semibold shadow-sm"
          : "text-muted-foreground hover:bg-muted/80 hover:text-foreground"}`}
    >
      <item.icon
        className={`h-4 w-4 shrink-0 transition-colors ${active ? "text-primary-foreground" : "text-muted-foreground group-hover:text-foreground"}`}
      />
      <motion.span
        animate={{ opacity: expanded ? 1 : 0, width: expanded ? "auto" : 0 }}
        transition={{ duration: 0.15 }}
        className="truncate overflow-hidden whitespace-nowrap flex-1 text-left"
      >
        {item.name}
      </motion.span>
      {!expanded && (
        <span className="pointer-events-none absolute left-full ml-3 z-[60] hidden group-hover:block bg-popover border border-border text-foreground text-xs font-medium px-2.5 py-1.5 rounded-lg shadow-lg whitespace-nowrap">
          {item.name}
        </span>
      )}
    </Link>
  );
}

/* ─── Collapsible nav group ───────────────────────────────────── */
function NavGroup({ group, currentPath, expanded, onNavigate, defaultOpen = false }) {
  const hasActive = group.items.some(i => currentPath === i.path);
  const [open, setOpen] = useState(hasActive || defaultOpen);

  useEffect(() => {
    if (hasActive) setOpen(true);
  }, [hasActive]);

  return (
    <div>
      <button
        onClick={() => expanded && setOpen(v => !v)}
        className={`group relative flex items-center gap-3 w-full rounded-xl text-sm transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-primary/40
  ${expanded ? "px-3 py-2.5" : "justify-center p-2.5"}
  ${hasActive
            ? "text-foreground font-semibold"
            : "text-muted-foreground hover:bg-muted/80 hover:text-foreground"
          }`}
      >
        <group.icon className={`h-4 w-4 shrink-0 ${hasActive ? "text-foreground" : "text-muted-foreground"}`} />
        <motion.span
          animate={{ opacity: expanded ? 1 : 0, width: expanded ? "auto" : 0 }}
          transition={{ duration: 0.15 }}
          className="truncate overflow-hidden whitespace-nowrap flex-1 text-left"
        >
          {group.name}
        </motion.span>
        {expanded && (
          <motion.div animate={{ rotate: open ? 0 : -90 }} transition={{ duration: 0.15 }}>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50" />
          </motion.div>
        )}
        {!expanded && (
          <span className="pointer-events-none absolute left-full ml-3 z-[60] hidden group-hover:block bg-popover border border-border text-foreground text-xs font-medium px-2.5 py-1.5 rounded-lg shadow-lg whitespace-nowrap">
            {group.name}
          </span>
        )}
      </button>

      <AnimatePresence initial={false}>
        {open && expanded && (
          <motion.div
            key="group-children"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <div className="mt-0.5 ml-3.5 pl-3.5 border-l border-border/50 space-y-0.5 pb-1">
              {group.items.map(item => (
                <NavItem
                  key={item.path}
                  item={item}
                  active={currentPath === item.path}
                  expanded={expanded}
                  onClick={onNavigate}
                />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─── Sidebar ─────────────────────────────────────────────────── */
function DashboardSidebar({ onSearchOpen }) {
  const {
    isOpen, setIsOpen, isPinned, isMobile,
    toggleSidebar, togglePin, handleSidebarLeave,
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
    navigate("/");
  };

  const onNavigate = () => { if (isMobile) setIsOpen(false); };

  const mySpaceItems = [
    { name: "Overview", path: "/dashboard", icon: LayoutDashboard },
    { name: "My Profile", path: `/profile/${profile?.username || "me"}`, icon: User },
    { name: "Settings", path: "/dashboard/settings", icon: Settings },
  ];

  const activityGroup = {
    name: "My Activity",
    icon: Flame,
    items: [
      { name: "BKP Quiz", path: "/quiz", icon: CheckSquare },
      { name: "Leaderboard", path: "/leaderboard", icon: Trophy },
      { name: "Fan Wall", path: "/wall", icon: MessageSquare },
      { name: "Live Chatroom", path: "/chat", icon: HelpCircle },
      { name: "Community Forum", path: "/forum", icon: MessagesSquare },
    ],
  };

  const discoverGroup = {
    name: "Explore Site",
    icon: Compass,
    items: [
      { name: "Verified Milestones", path: "/archive", icon: Sparkles },
      { name: "Artwork Gallery", path: "/gallery", icon: Image },
      { name: "Artist Hub", path: "/hub", icon: Link2 },
      { name: "Update Logs", path: "/updates", icon: Megaphone },
    ],
  };

  return (
    <motion.aside
      initial={false}
      animate={{
        width: expanded ? EXPANDED_W : isMobile ? 0 : COLLAPSED_W,
        x: isMobile && !isOpen ? -(EXPANDED_W + 16) : 0,
      }}
      transition={{ type: "spring", stiffness: 320, damping: 32 }}
      onMouseEnter={() => { if (!isMobile && !isPinned) setIsOpen(true); }}
      onMouseLeave={handleSidebarLeave}
      className="fixed inset-y-0 left-0 flex flex-col bg-card border-r border-border overflow-hidden"
      // ── KEY FIX: z-[60] > navbar z-[50] so sidebar paints over the navbar
      // strip on the left edge, giving a seamless full-height panel look.
      style={{ zIndex: 60, willChange: "width, transform" }}
    >
      {/* ── Header — same visual weight as navbar ── */}
      <div
        className="flex items-center shrink-0 px-4 border-b border-border gap-3"
        style={{ height: NAVBAR_H }} // matches navbar exactly → no seam
      >
        <Link
          to="/"
          onClick={() => isMobile && toggleSidebar()}
          className="flex items-center gap-3 shrink-0 group"
        >
          <div className="w-8 h-8 rounded-full overflow-hidden border border-border shrink-0 bg-muted">
            <img src="/logo.png" alt="HailBantai logo" className="w-full h-full object-cover" />
          </div>

          <motion.div
            animate={{ opacity: expanded ? 1 : 0, width: expanded ? "auto" : 0 }}
            transition={{ duration: 0.15 }}
            className="flex flex-col overflow-hidden"
          >
            <span className="font-heading font-black text-base tracking-tight leading-none whitespace-nowrap select-none">
              <span className="text-primary">HAIL</span>
              <span className="text-foreground">Bantai</span>
            </span>
            <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-[0.15em] mt-0.5 whitespace-nowrap">
              My Dashboard
            </span>
          </motion.div>
        </Link>

        {expanded && !isMobile && (
          <button
            onClick={togglePin}
            className="ml-auto p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors shrink-0"
            title={isPinned ? "Unpin sidebar" : "Pin sidebar"}
          >
            {isPinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
          </button>
        )}
        {isMobile && (
          <button
            onClick={toggleSidebar}
            className="ml-auto p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* ── Inline user identity card (expanded only) ── */}
      <AnimatePresence>
        {expanded && user && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden shrink-0"
          >
            <Link
              to={`/profile/${profile?.username || "me"}`}
              onClick={onNavigate}
              className="flex items-center gap-3 mx-3 mt-3 px-3 py-2.5 rounded-xl bg-muted/40 border border-border/60 hover:bg-muted/70 hover:border-primary/20 transition-all group"
            >
              <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-border shrink-0 bg-muted flex items-center justify-center text-sm font-bold text-primary">
                {profile?.avatar_url
                  ? <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
                  : user?.name?.charAt(0).toUpperCase()
                }
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold truncate group-hover:text-primary transition-colors">
                  {profile?.username || user?.name}
                </p>
                <p className="text-[10px] text-muted-foreground truncate">{user?.email}</p>
              </div>
              {profile?.streak_days > 0 && (
                <div className="flex items-center gap-1 text-orange-500 shrink-0">
                  <Flame className="h-3 w-3 fill-orange-500" />
                  <span className="text-[10px] font-black">{profile.streak_days}</span>
                </div>
              )}
            </Link>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Search users ── */}
      <div className={`${expanded ? "px-3 pt-3 pb-1" : "px-2 pt-2 pb-1"} shrink-0`}>
        {expanded ? (
          <button
            onClick={onSearchOpen}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-muted-foreground bg-muted/40 border border-border/60 hover:text-foreground hover:bg-muted/70 hover:border-primary/20 transition-all duration-150 group cursor-pointer"
          >
            <Search className="h-4 w-4 shrink-0 opacity-60 group-hover:opacity-100 transition-opacity text-muted-foreground group-hover:text-foreground" />
            <span className="flex-1 text-left text-xs opacity-60 group-hover:opacity-100 transition-opacity">
              Search users…
            </span>
            <kbd className="text-[10px] bg-muted px-1.5 py-0.5 rounded font-mono text-muted-foreground/60 border border-border/60 group-hover:border-border transition-colors">
              /
            </kbd>
          </button>
        ) : (
          <button
            onClick={onSearchOpen}
            className="w-full flex items-center justify-center p-2.5 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-all cursor-pointer"
            title="Search users"
          >
            <Search className="h-4 w-4 shrink-0" />
          </button>
        )}
      </div>

      {/* ── Navigation ── */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar py-3 px-2 space-y-0.5">
        <NavLabel label="My Space" visible={expanded} />
        <div className="space-y-0.5">
          {mySpaceItems.map(item => (
            <NavItem
              key={item.path}
              item={item}
              active={currentPath === item.path}
              expanded={expanded}
              onClick={onNavigate}
            />
          ))}
        </div>

        <div className={`h-px bg-border/40 ${expanded ? "my-3 mx-3" : "my-2 mx-1"}`} />

        <NavLabel label="Activity" visible={expanded} />
        <NavGroup
          group={activityGroup}
          currentPath={currentPath}
          expanded={expanded}
          onNavigate={onNavigate}
          defaultOpen={true}
        />

        <div className={`h-px bg-border/40 ${expanded ? "my-3 mx-3" : "my-2 mx-1"}`} />

        <NavLabel label="Discover" visible={expanded} />
        <NavGroup
          group={discoverGroup}
          currentPath={currentPath}
          expanded={expanded}
          onNavigate={onNavigate}
          defaultOpen={false}
        />
      </div>

      {/* ── Footer: sign out ── */}
      {user && (
        <div className="shrink-0 border-t border-border p-2">
          {expanded ? (
            <button
              onClick={handleLogout}
              className="flex items-center gap-2.5 w-full px-3 py-2.5 text-xs font-medium text-red-500 hover:text-red-400 hover:bg-red-500/8 rounded-xl transition-colors"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              Sign Out
            </button>
          ) : (
            <button
              onClick={handleLogout}
              className="group relative flex items-center justify-center w-full p-2.5 rounded-xl text-red-500/50 hover:text-red-500 hover:bg-red-500/8 transition-colors"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span className="pointer-events-none absolute left-full ml-3 z-[60] hidden group-hover:block bg-popover border border-border text-foreground text-xs font-medium px-2.5 py-1.5 rounded-lg shadow-lg whitespace-nowrap">
                Sign Out
              </span>
            </button>
          )}
        </div>
      )}
    </motion.aside>
  );
}

/* ═══════════════════════════════════════════════════════════════ */
export function DashboardLayout() {
  const { isMobile, isOpen, isPinned, toggleSidebar, handleEdgeHover } = useSidebar();
  const { profile } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();

  const isDashboardRoute = location.pathname.startsWith("/dashboard") ||
                           location.pathname === "/chat" ||
                           location.pathname === "/quiz";

  const [searchOpen, setSearchOpen] = useState(false);

  // When pinned the sidebar occupies real space; when collapsed it floats over content
  const sidebarWidth = isMobile ? 0 : (isPinned ? EXPANDED_W : COLLAPSED_W);

  const { toast: streakToast, hideStreakToast } = useStreakToastStore();

  // Global "/" shortcut → open search
  useEffect(() => {
    const handler = (e) => {
      if (e.key === "/" && !e.target.matches("input,textarea,[contenteditable]")) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    /*
      Root shell: plain flex row, full viewport.
      No overflow:hidden here — that would clip fixed children.
    */
    <div className="h-screen bg-background text-foreground flex overflow-hidden">

      {/* Edge hover strip (desktop only, unpinned) */}
      {!isMobile && !isPinned && (
        <div className="fixed inset-y-0 left-0 w-2 z-40" onMouseEnter={handleEdgeHover} />
      )}

      {/* Mobile backdrop — z-[55] sits between sidebar(60) and content(40) */}
      <AnimatePresence>
        {isMobile && isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={toggleSidebar}
            onWheel={e => e.stopPropagation()}
            onTouchMove={e => e.stopPropagation()}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm touch-none"
            style={{ zIndex: 55 }}
          />
        )}
      </AnimatePresence>

      {/* Sidebar — z-[60], renders over the navbar strip on the left edge */}
      <DashboardSidebar onSearchOpen={() => setSearchOpen(true)} />

      {/*
        Main column: offset by sidebar width (when pinned) so content
        never hides behind the sidebar. Uses flex-col so the sticky
        navbar + scrollable content stack vertically.
      */}
      <motion.div
        initial={false}
        animate={{ marginLeft: sidebarWidth }}
        transition={{ type: "spring", stiffness: 320, damping: 32 }}
        className="flex flex-col flex-1 h-screen overflow-hidden relative"
        style={{ willChange: "margin-left" }}
      >
        {isMobile && isDashboardRoute && (
          <button
            onClick={toggleSidebar}
            className="fixed top-[18px] left-[18px] z-[52] flex items-center justify-center w-9 h-9 rounded-full border border-border bg-card/60 backdrop-blur-md text-muted-foreground hover:text-foreground hover:bg-muted/80 hover:border-primary/20 transition-all cursor-pointer"
            aria-label="Toggle Sidebar"
          >
            <Menu className="h-4 w-4" />
          </button>
        )}
        {/*
          GlobalNavbar: sticky top-0, z-[50].
          The sidebar (z-60) floats above it on the left — so the sidebar
          header appears seamlessly continuous with the navbar.
          Pass hideLogo dynamically so it's hidden on desktop or dashboard views,
          but shown on mobile public views.
        */}
        <GlobalNavbar hideLogo={!isMobile || isDashboardRoute} />

        {/* Scrollable page content */}
        <main className="flex-1 overflow-y-auto no-scrollbar px-5 pb-5 pt-0 md:px-8 md:pb-8 md:pt-0">
          <div className="max-w-5xl mx-auto pt-5 md:pt-8">
            <Outlet />
          </div>
        </main>
      </motion.div>

      <UserSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />

      {streakToast && (
        <StreakToast
          days={streakToast.days}
          xp={streakToast.xp}
          rankUp={streakToast.rankUp}
          onDismiss={hideStreakToast}
        />
      )}
    </div>
  );
}