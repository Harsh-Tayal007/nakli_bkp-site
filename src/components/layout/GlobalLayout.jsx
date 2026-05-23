import { useState, useEffect, useRef } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useAuthStore } from "@/store/useAuthStore";
import { useToast } from "@/context/ToastContext";
import { Button } from "@/components/ui/button";
import {
  LayoutDashboard, LogOut, Settings,
  User, Flame, Lock, ShieldAlert, ChevronDown, Megaphone
} from "lucide-react";

/* ─── Scrollbar hide utility – inject once ────────────────────── */
const scrollbarStyles = `
  .no-scrollbar { scrollbar-width: none; -ms-overflow-style: none; }
  .no-scrollbar::-webkit-scrollbar { display: none; }
`;
if (typeof document !== "undefined" && !document.getElementById("__no-scrollbar__")) {
  const s = document.createElement("style");
  s.id = "__no-scrollbar__";
  s.textContent = scrollbarStyles;
  document.head.appendChild(s);
}

/* ─── Auth Modal ──────────────────────────────────────────────── */
function AuthModal({ onClose }) {
  const navigate = useNavigate();
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.96, opacity: 0, y: 8 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.96, opacity: 0, y: 8 }}
        transition={{ duration: 0.18 }}
        className="bg-card border border-border p-8 rounded-2xl max-w-sm w-full text-center space-y-6 shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="w-11 h-11 bg-primary/10 border border-primary/20 rounded-full flex items-center justify-center mx-auto">
          <Lock className="h-5 w-5 text-primary" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-heading font-black tracking-tight">Sign in required</h2>
          <p className="text-muted-foreground text-xs leading-relaxed">
            Take quizzes, post on the Fan Wall, or join the live chatroom — create a free account to unlock everything.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Button onClick={() => { onClose(); navigate("/login"); }} className="w-full font-bold text-sm">
            Sign In
          </Button>
          <Button onClick={() => { onClose(); navigate("/register"); }} variant="outline" className="w-full font-bold text-sm border-border">
            Register
          </Button>
        </div>
        <button onClick={onClose} className="text-xs text-muted-foreground hover:text-foreground transition-colors underline underline-offset-2">
          Continue browsing
        </button>
      </motion.div>
    </motion.div>
  );
}

/* ─── Layout Content ──────────────────────────────────────────── */
export function GlobalLayout() {
  const { user, profile, logout } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();
  const { showSuccess } = useToast();
  const dropdownRef = useRef(null);

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const currentPath = location.pathname;
  const isAdmin = ["admin", "super_admin", "moderator"].includes(profile?.role);

  const handleLogout = async () => {
    await logout();
    showSuccess("Logged out successfully");
    setDropdownOpen(false);
    navigate("/");
  };

  useEffect(() => {
    const fn = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setDropdownOpen(false);
    };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Top header navigation */}
      <header className="h-[68px] border-b border-border bg-card/85 backdrop-blur-md flex items-center justify-between px-5 shrink-0 sticky top-0 z-50">
        {/* Left branding */}
        <div className="flex items-center gap-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-full overflow-hidden border border-border bg-muted">
              <img src="/logo.png" alt="Logo" className="w-full h-full object-cover" />
            </div>
            <span className="font-heading font-black text-xl tracking-tight">
              <span className="text-primary">H</span>ail<span className="text-primary">B</span>antai
            </span>
          </Link>
        </div>

        {/* Right tools: updates, streak, and profile dropdown */}
        <div className="flex items-center gap-3">
          {/* Update logs broadcast redirect (hidden on mobile) */}
          <Link
            to="/updates"
            className="hidden md:flex items-center justify-center w-8 h-8 rounded-full border border-border bg-muted/30 hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-all duration-200"
            title="Platform updates & changelogs"
          >
            <Megaphone className="h-4 w-4" />
          </Link>

          {/* Streak (hidden on mobile) */}
          {user && profile?.streak_days > 0 && (
            <Link
              to={`/profile/${profile?.username}`}
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1 bg-orange-500/10 border border-orange-500/20 hover:border-orange-500/40 text-orange-500 rounded-full text-xs font-bold transition-colors select-none"
              title={`${profile.streak_days} day streak`}
            >
              <Flame className="h-3.5 w-3.5 fill-orange-500" />
              <span>{profile.streak_days}</span>
            </Link>
          )}

          {/* Profile dropdown */}
          {user ? (
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setDropdownOpen(v => !v)}
                className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-full border border-border bg-muted/30 hover:bg-muted/60 transition-colors"
              >
                <div className="w-7 h-7 rounded-full overflow-hidden border border-border bg-muted flex items-center justify-center text-xs font-bold text-primary">
                  {profile?.avatar_url
                    ? <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
                    : user?.name?.charAt(0).toUpperCase()
                  }
                </div>
                <span className="text-xs font-semibold max-w-[80px] truncate">{profile?.username || user.name}</span>
                <ChevronDown className={`h-3 w-3 text-muted-foreground transition-transform duration-200 ${dropdownOpen ? "rotate-180" : ""}`} />
              </button>

              <AnimatePresence>
                {dropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.13 }}
                    className="absolute right-0 top-full mt-2 w-52 bg-card border border-border rounded-2xl shadow-xl p-1.5 z-50 origin-top-right"
                  >
                    <div className="px-3 py-2 mb-1 border-b border-border/50">
                      <p className="font-semibold text-xs truncate">{profile?.username || user.name}</p>
                      <p className="text-[10px] text-muted-foreground truncate">{user.email}</p>
                    </div>
                    {[
                      { label: "View Profile", path: `/profile/${profile?.username}`, icon: User },
                      { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
                      { label: "Settings", path: "/dashboard/settings", icon: Settings },
                      ...(isAdmin ? [{ label: "Admin Console", path: "/admin", icon: ShieldAlert, external: true }] : [])
                    ].map(({ label, path, icon: Icon, external }) => (
                      <Link
                        key={path}
                        to={path}
                        target={external ? "_blank" : undefined}
                        rel={external ? "noopener noreferrer" : undefined}
                        onClick={() => setDropdownOpen(false)}
                        className={`flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-muted/60 rounded-xl transition-colors ${
                          label === "Admin Console"
                            ? "text-amber-500 font-semibold"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        {label}
                      </Link>
                    ))}
                    <div className="my-1 h-px bg-border/50" />
                    <button
                      onClick={handleLogout}
                      className="flex items-center gap-2.5 w-full px-3 py-2 text-xs text-red-500 hover:text-red-400 hover:bg-red-500/8 rounded-xl transition-colors font-medium text-left"
                    >
                      <LogOut className="h-3.5 w-3.5 shrink-0" />
                      Logout
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <Button asChild variant="outline" size="sm" className="border-border font-semibold text-xs h-8 px-4">
              <Link to="/login">Login</Link>
            </Button>
          )}
        </div>
      </header>

      {/* Main content body */}
      <main className="flex-1 overflow-y-auto no-scrollbar">
        <div className="p-5 md:p-8 min-h-[calc(100vh-68px)] flex flex-col justify-between">
          <div className="flex-1 w-full">
            <Outlet />
          </div>

          {/* Unified Footer */}
          <footer className="border-t border-border mt-16 pt-6 pb-2">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-muted-foreground max-w-5xl mx-auto">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-full overflow-hidden border border-border bg-muted">
                  <img src="/logo.png" alt="" className="w-full h-full object-cover" />
                </div>
                <span className="font-heading font-black text-sm text-foreground">
                  <span className="text-primary">H</span>ail<span className="text-primary">B</span>antai
                </span>
              </div>
              <p className="text-xs text-center">
                The definitive organic fan archive celebrating Emiway Bantai.
              </p>
              <p className="text-[10px] opacity-40">
                &copy; {new Date().getFullYear()} HailBantai
              </p>
            </div>
          </footer>
        </div>
      </main>

      {/* Auth modal */}
      <AnimatePresence>
        {showAuthModal && <AuthModal onClose={() => setShowAuthModal(false)} />}
      </AnimatePresence>
    </div>
  );
}