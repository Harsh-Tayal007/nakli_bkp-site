import { useState, useEffect, useRef } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useAuthStore } from "@/store/useAuthStore";
import { useToast } from "@/context/ToastContext";
import { Button } from "@/components/ui/button";
import {
  LayoutDashboard, LogOut, Settings,
  User, Flame, Lock, ShieldAlert, ChevronDown, Megaphone,
  Globe
} from "lucide-react";
import { databases } from "@/lib/appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey } from "@/lib/queryCache";

const Github = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
  </svg>
);

const Linkedin = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
  </svg>
);

const Instagram = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
  </svg>
);

const Twitter = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M23.953 4.57a10 10 0 01-2.825.775 4.958 4.958 0 002.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 00-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 01-2.228-.616v.06a4.923 4.923 0 003.946 4.827 4.996 4.996 0 01-2.212.085 4.936 4.936 0 004.604 3.417 9.867 9.867 0 01-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 007.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0024 4.59z" />
  </svg>
);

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
            Take quizzes, post on the Fan Wall, or join the live chatroom. Just create a free account to unlock everything!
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

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";

const DEFAULT_FOOTER_CONFIG = {
  brandName: "HailBantai",
  brandDesc: "The definitive organic fan archive celebrating Emiway Bantai.",
  privacyLabel: "Privacy Policy",
  privacyHref: "/privacy",
  privacyEnabled: true,
  navigation: [
    { label: "Home", to: "/" },
    { label: "About", to: "/about" },
    { label: "Updates", to: "/updates" },
  ],
  team: [
    {
      name: "Harsh",
      links: [
        { platform: "github", href: "https://github.com/Harsh-Tayal007", enabled: true },
        { platform: "linkedin", href: "https://www.linkedin.com/in/harsh-tayal-619521247", enabled: true },
        { platform: "instagram", href: "https://www.instagram.com/harshisweeb/", enabled: true },
        { platform: "discord", href: "https://discord.gg/eZcF8eMu", enabled: true },
      ]
    },
    {
      name: "Kuldeep",
      links: [
        { platform: "github", href: "https://github.com/kuldeepvashisth", enabled: true },
        { platform: "linkedin", href: "https://www.linkedin.com/in/kuldeep-vashisth-974630380", enabled: true },
      ]
    }
  ],
  copyright: "© {year} HailBantai. All rights reserved.",
  builtText: "Built for the culture, by the fans.",
};

const PLATFORM_ICONS = {
  github: Github,
  linkedin: Linkedin,
  instagram: Instagram,
  twitter: Twitter,
  discord: ({ size }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  ),
  reddit: ({ size }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2C6.477 2 2 6.477 2 12c0 5.523 4.477 10 10 10s10-4.477 10-10c0-5.523-4.477-10-10-10zm4.5 9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm-9 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm9 4.5c-.75 1.25-2.5 1.5-4.5 1.5s-3.75-.25-4.5-1.5c-.15-.25 0-.5.25-.65.25-.15.5 0 .65.25.5.75 1.75 1 3.6 1 1.85 0 3.1-.25 3.6-1 .15-.25.4-.3.65-.2.25.15.35.4.15.65z" />
    </svg>
  )
};

/* ─── Layout Content ──────────────────────────────────────────── */
export function GlobalLayout() {
  const { user, profile, logout } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();
  const { showSuccess } = useToast();
  const dropdownRef = useRef(null);

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const { data: dbFooter } = useQuery(
    cacheKey("global", "footer_settings"),
    async () => {
      try {
        const doc = await databases.getDocument(DATABASE_ID, "homepage_config", "footer");
        if (doc && doc.config) {
          return JSON.parse(doc.config);
        }
      } catch (err) {
        // ignore
      }
      return DEFAULT_FOOTER_CONFIG;
    },
    { ttl: 10 * 60 * 1000 }
  );

  const cfg = dbFooter ?? DEFAULT_FOOTER_CONFIG;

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
                        className={`flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-muted/60 rounded-xl transition-colors ${label === "Admin Console"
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
      <main className="flex-1 overflow-y-auto no-scrollbar flex flex-col justify-between">
        <div className="p-5 md:p-8 flex-1 w-full">
          <Outlet />
        </div>

          {/* Unified Dynamic Footer */}
          <footer style={{
            position: "relative",
            marginTop: "auto",
            borderTop: "1px solid rgba(255, 255, 255, 0.05)",
            background: "#0e0e10",
            padding: "48px 24px 24px"
          }}>
            <div style={{
              display: "grid",
              gap: "40px",
              maxWidth: "1100px",
              margin: "0 auto",
              gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))"
            }}>

              {/* Brand Column */}
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <Link to="/" style={{ display: "inline-flex", alignItems: "center", gap: "10px", textDecoration: "none" }}>
                  <div style={{ width: "30px", height: "30px", borderRadius: "50%", overflow: "hidden", border: "1px solid rgba(255,255,255,0.1)" }}>
                    <img src="/logo.png" alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  </div>
                  <span style={{ fontFamily: "'Inter', sans-serif", fontWeight: 700, fontSize: "20px", color: "#fff" }}>
                    <span style={{ color: "#E11D48" }}>H</span>ail<span style={{ color: "#E11D48" }}>B</span>antai
                  </span>
                </Link>
                <p style={{ margin: 0, fontSize: "13px", color: "rgba(255,255,255,0.45)", lineHeight: "1.6", maxWidth: "340px", fontFamily: "'Inter', sans-serif" }}>
                  {cfg.brandDesc}
                </p>
                {cfg.privacyEnabled !== false && (
                  <div>
                    <Link
                      to={cfg.privacyHref}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        borderRadius: "20px",
                        border: "1px solid rgba(255,255,255,0.08)",
                        background: "rgba(255,255,255,0.03)",
                        padding: "5px 14px",
                        fontSize: "12px",
                        color: "rgba(255,255,255,0.7)",
                        textDecoration: "none",
                        transition: "all 0.15s ease",
                      }}
                      onMouseEnter={e => {
                        e.currentTarget.style.borderColor = "rgba(225,29,72,0.3)";
                        e.currentTarget.style.color = "#E11D48";
                        e.currentTarget.style.background = "rgba(225,29,72,0.04)";
                      }}
                      onMouseLeave={e => {
                        e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)";
                        e.currentTarget.style.color = "rgba(255,255,255,0.7)";
                        e.currentTarget.style.background = "rgba(255,255,255,0.03)";
                      }}
                    >
                      {cfg.privacyLabel}
                    </Link>
                  </div>
                )}
              </div>

              {/* Navigation Column */}
              <nav style={{ display: "flex", flexDirection: "column", gap: "16px" }} aria-label="Footer navigation">
                <h4 style={{ margin: 0, fontSize: "11px", fontFamily: "'DM Mono', monospace", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.15em", color: "rgba(255,255,255,0.3)" }}>
                  Navigation
                </h4>
                <ul style={{ display: "flex", flexDirection: "column", gap: "10px", padding: 0, margin: 0, listStyle: "none" }}>
                  {cfg.navigation?.filter(link => link.enabled !== false).map((link, idx) => (
                    <li key={idx}>
                      <Link
                        to={link.to}
                        style={{
                          fontSize: "13px",
                          color: "rgba(255,255,255,0.5)",
                          textDecoration: "none",
                          transition: "color 0.15s ease",
                          fontFamily: "'Inter', sans-serif"
                        }}
                        onMouseEnter={e => e.currentTarget.style.color = "#E11D48"}
                        onMouseLeave={e => e.currentTarget.style.color = "rgba(255,255,255,0.5)"}
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>

              {/* Connect Column */}
              <section style={{ display: "flex", flexDirection: "column", gap: "16px" }} aria-label="Team social links">
                <h4 style={{ margin: 0, fontSize: "11px", fontFamily: "'DM Mono', monospace", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.15em", color: "rgba(255,255,255,0.3)" }}>
                  Connect
                </h4>
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {cfg.team?.map((member, mIdx) => {
                    const activeLinks = member.links?.filter(l => l.enabled !== false) || [];
                    if (activeLinks.length === 0) return null;

                    return (
                      <div key={mIdx} style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        <span style={{ minWidth: "80px", fontSize: "12px", color: "rgba(255,255,255,0.45)", textTransform: "capitalize", fontFamily: "'Inter', sans-serif", fontWeight: 500, marginRight: "8px" }}>
                          {member.name}
                        </span>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          {activeLinks.map((link, lIdx) => {
                            const PlatformIcon = PLATFORM_ICONS[link.platform] || Globe;
                            return (
                              <a
                                key={lIdx}
                                href={link.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={`${member.name} on ${link.platform}`}
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  width: "28px",
                                  height: "28px",
                                  borderRadius: "8px",
                                  color: "rgba(255,255,255,0.4)",
                                  background: "rgba(255,255,255,0.02)",
                                  border: "1px solid rgba(255,255,255,0.06)",
                                  transition: "all 0.15s ease",
                                }}
                                onMouseEnter={e => {
                                  e.currentTarget.style.color = "#E11D48";
                                  e.currentTarget.style.background = "rgba(225,29,72,0.05)";
                                  e.currentTarget.style.borderColor = "rgba(225,29,72,0.25)";
                                }}
                                onMouseLeave={e => {
                                  e.currentTarget.style.color = "rgba(255,255,255,0.4)";
                                  e.currentTarget.style.background = "rgba(255,255,255,0.02)";
                                  e.currentTarget.style.borderColor = "rgba(255,255,255,0.06)";
                                }}
                              >
                                <PlatformIcon size={13} />
                              </a>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

            </div>

            {/* Bottom Row */}
            <div style={{
              marginTop: "40px",
              paddingTop: "20px",
              borderTop: "1px solid rgba(255,255,255,0.05)",
              display: "flex",
              flexDirection: "column",
              smFlexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              fontFamily: "'Inter', sans-serif"
            }}>
              <p style={{ margin: 0, fontSize: "12px", color: "rgba(255,255,255,0.35)" }}>
                {cfg.copyright?.replace("{year}", new Date().getFullYear().toString())}
              </p>
              <p style={{ margin: 0, fontSize: "12px", color: "rgba(255,255,255,0.35)" }}>
                {cfg.builtText}
              </p>
            </div>
          </footer>
      </main>

      {/* Auth modal */}
      <AnimatePresence>
        {showAuthModal && <AuthModal onClose={() => setShowAuthModal(false)} />}
      </AnimatePresence>
    </div>
  );
}