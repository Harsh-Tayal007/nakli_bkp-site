/**
 * GlobalNavbar.jsx
 *
 * ─── HOW TO USE ───────────────────────────────────────────────────────────────
 *
 * 1. GLOBAL LAYOUT  (src/components/layout/GlobalLayout.jsx)
 *    <GlobalNavbar />   ← logo shown by default
 *
 * 2. DASHBOARD LAYOUT  (src/components/layout/DashboardLayout.jsx)
 *    <GlobalNavbar hideLogo />   ← sidebar already owns the logo; skip it here
 *
 * ─── KEY FIX: TOOLTIP VISIBILITY ─────────────────────────────────────────────
 *    Tooltips are rendered via React Portal into document.body so they are NEVER
 *    clipped by the sticky header's stacking context or any overflow:hidden parent.
 */

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
    LayoutDashboard, LogOut, Settings,
    User, Flame, ShieldAlert, ChevronDown, Megaphone, Menu, X
} from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { useToast } from "@/context/ToastContext";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/context/SidebarContext";

/* ─── inject fire pulse once ──────────────────────────────────── */
if (typeof document !== "undefined" && !document.getElementById("__navbar-styles__")) {
    const s = document.createElement("style");
    s.id = "__navbar-styles__";
    s.textContent = `
    @keyframes pulse-fire {
      0%, 100% { transform: scale(1); }
      50%       { transform: scale(1.22) rotate(-5deg); }
    }
    .fire-pulse { animation: pulse-fire 1.6s ease-in-out infinite; }
    
    .ps-dropdown-btn {
      display: flex; align-items: center; gap: 8px;
      padding: 4px; border-radius: 99px;
      border: 1px solid rgba(255,255,255,0.09);
      background: rgba(255,255,255,0.04);
      cursor: pointer; transition: all 0.2s;
    }
    @media (min-width: 768px) {
      .ps-dropdown-btn {
        padding: 5px 12px 5px 5px;
      }
    }
  `;
    document.head.appendChild(s);
}

/* ─── Portal tooltip ──────────────────────────────────────────── */
function PortalTip({ anchorRef, visible, children }) {
    const [coords, setCoords] = useState({ top: 0, left: 0, width: 0 });

    useEffect(() => {
        if (!visible || !anchorRef.current) return;
        const update = () => {
            const r = anchorRef.current?.getBoundingClientRect();
            if (r) setCoords({ top: r.top, left: r.left, width: r.width });
        };
        update();
        window.addEventListener("scroll", update, { passive: true });
        window.addEventListener("resize", update);
        return () => {
            window.removeEventListener("scroll", update);
            window.removeEventListener("resize", update);
        };
    }, [visible, anchorRef]);

    if (!visible) return null;

    const NAVBAR_H = 72;
    const TIP_TOP = NAVBAR_H + 8;
    const centreLeft = coords.left + coords.width / 2;

    return createPortal(
        <div
            style={{
                position: "fixed",
                top: TIP_TOP,
                left: centreLeft,
                transform: "translateX(-50%)",
                zIndex: 99999,
                pointerEvents: "none",
            }}
        >
            <AnimatePresence>
                {visible && (
                    <motion.div
                        initial={{ opacity: 0, y: -6, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.95 }}
                        transition={{ duration: 0.14, ease: "easeOut" }}
                        style={{ transformOrigin: "top center" }}
                    >
                        {children}
                        <span
                            style={{
                                position: "absolute",
                                bottom: "100%",
                                left: "50%",
                                transform: "translateX(-50%)",
                                borderWidth: "6px",
                                borderStyle: "solid",
                                borderColor: "transparent transparent #1c1c22 transparent",
                            }}
                        />
                    </motion.div>
                )}
            </AnimatePresence>
        </div>,
        document.body
    );
}

/* ─── Simple icon tooltip ─────────────────────────────────────── */
function IconTip({ children, title, sub }) {
    const [visible, setVisible] = useState(false);
    const anchorRef = useRef(null);

    return (
        <div
            ref={anchorRef}
            onMouseEnter={() => setVisible(true)}
            onMouseLeave={() => setVisible(false)}
            style={{ position: "relative", display: "inline-flex" }}
        >
            {children}
            <PortalTip anchorRef={anchorRef} visible={visible}>
                <div
                    style={{
                        background: "#1c1c22",
                        backdropFilter: "blur(16px)",
                        border: "1px solid rgba(255,255,255,0.1)",
                        borderRadius: "10px",
                        padding: "9px 14px",
                        boxShadow: "0 12px 32px rgba(0,0,0,0.5), 0 0 0 0.5px rgba(255,255,255,0.05) inset",
                        whiteSpace: "nowrap",
                        textAlign: "center",
                    }}
                >
                    <p style={{ margin: 0, fontSize: "13px", fontWeight: 700, color: "rgba(255,255,255,0.92)", lineHeight: 1.3 }}>
                        {title}
                    </p>
                    {sub && (
                        <p style={{ margin: "3px 0 0", fontSize: "11px", color: "rgba(255,255,255,0.38)", lineHeight: 1.3 }}>
                            {sub}
                        </p>
                    )}
                </div>
            </PortalTip>
        </div>
    );
}

/* ─── Streak pill ─────────────────────────────────────────────── */
function StreakPill({ days, username }) {
    const [visible, setVisible] = useState(false);
    const anchorRef = useRef(null);
    const milestone = days < 7 ? 7 : days < 30 ? 30 : days < 100 ? 100 : 365;
    const progress = Math.min((days / milestone) * 100, 100);

    return (
        <div
            ref={anchorRef}
            onMouseEnter={() => setVisible(true)}
            onMouseLeave={() => setVisible(false)}
            style={{ position: "relative", display: "inline-flex" }}
        >
            <Link
                to={`/profile/${username}`}
                style={{
                    textDecoration: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "6px 14px",
                    borderRadius: "99px",
                    background: "rgba(249,115,22,0.12)",
                    border: "1px solid rgba(249,115,22,0.25)",
                    color: "#f97316",
                    fontSize: "13px",
                    fontWeight: 800,
                    transition: "all 0.2s",
                    userSelect: "none",
                }}
                onMouseEnter={e => {
                    e.currentTarget.style.background = "rgba(249,115,22,0.2)";
                    e.currentTarget.style.borderColor = "rgba(249,115,22,0.45)";
                }}
                onMouseLeave={e => {
                    e.currentTarget.style.background = "rgba(249,115,22,0.12)";
                    e.currentTarget.style.borderColor = "rgba(249,115,22,0.25)";
                }}
            >
                <span className="fire-pulse" style={{ fontSize: "15px", lineHeight: 1 }}>🔥</span>
                <span>{days}</span>
            </Link>

            <PortalTip anchorRef={anchorRef} visible={visible}>
                <div
                    style={{
                        background: "#1c1c22",
                        backdropFilter: "blur(20px)",
                        border: "1px solid rgba(249,115,22,0.25)",
                        borderRadius: "16px",
                        padding: "16px 18px",
                        boxShadow: "0 16px 48px rgba(0,0,0,0.6), 0 0 0 0.5px rgba(249,115,22,0.08) inset",
                        minWidth: "215px",
                        position: "relative",
                    }}
                >
                    <div style={{
                        position: "absolute", top: 0, left: "20px", right: "20px", height: "2px",
                        background: "linear-gradient(90deg, transparent, rgba(249,115,22,0.6), transparent)",
                        borderRadius: "0 0 2px 2px",
                    }} />
                    <div style={{ display: "flex", alignItems: "flex-start", gap: "12px", marginBottom: "14px" }}>
                        <span style={{ fontSize: "32px", fontWeight: 900, color: "#f97316", lineHeight: 1, letterSpacing: "-1px" }}>
                            {days}
                        </span>
                        <div>
                            <p style={{ margin: 0, fontSize: "14px", fontWeight: 700, color: "rgba(255,255,255,0.92)", lineHeight: 1.2 }}>
                                Day Streak 🔥
                            </p>
                            <p style={{ margin: "3px 0 0", fontSize: "11px", color: "rgba(255,255,255,0.35)" }}>
                                Keep it going!
                            </p>
                        </div>
                    </div>
                    <div style={{ height: "4px", background: "rgba(255,255,255,0.08)", borderRadius: "99px", overflow: "hidden", marginBottom: "7px" }}>
                        <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${progress}%` }}
                            transition={{ duration: 0.7, ease: "easeOut" }}
                            style={{
                                height: "100%",
                                borderRadius: "99px",
                                background: "linear-gradient(90deg, #ea580c, #f97316, #fbbf24)",
                                boxShadow: "0 0 8px rgba(249,115,22,0.5)",
                            }}
                        />
                    </div>
                    <p style={{ margin: "0", fontSize: "11px", color: "rgba(255,255,255,0.35)" }}>
                        {milestone - days} more days → {milestone}-day milestone
                    </p>
                </div>
            </PortalTip>
        </div>
    );
}

/* ─── Profile dropdown ───────────────────────────────────────── */
function ProfileDropdown({ user, profile, isAdmin, onLogout }) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        const fn = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener("mousedown", fn);
        return () => document.removeEventListener("mousedown", fn);
    }, []);

    const menuItems = [
        { label: "View Profile", path: `/profile/${profile?.username}`, icon: User },
        { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
        { label: "Settings", path: "/dashboard/settings", icon: Settings },
        ...(isAdmin ? [{ label: "Admin Console", path: "/admin", icon: ShieldAlert, external: true, accent: true }] : []),
    ];

    return (
        <div style={{ position: "relative" }} ref={ref}>
            <button
                onClick={() => setOpen((v) => !v)}
                className="ps-dropdown-btn"
                onMouseEnter={e => {
                    e.currentTarget.style.background = "rgba(255,255,255,0.08)";
                    e.currentTarget.style.borderColor = "rgba(255,255,255,0.16)";
                }}
                onMouseLeave={e => {
                    e.currentTarget.style.background = "rgba(255,255,255,0.04)";
                    e.currentTarget.style.borderColor = "rgba(255,255,255,0.09)";
                }}
            >
                <div style={{
                    width: "30px", height: "30px", borderRadius: "50%", overflow: "hidden",
                    flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: "12px", fontWeight: 900,
                    border: "1.5px solid rgba(225,29,72,0.35)",
                    background: "rgba(225,29,72,0.1)", color: "#E11D48",
                }}>
                    {profile?.avatar_url
                        ? <img src={profile.avatar_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        : (user?.name?.charAt(0).toUpperCase() || "?")}
                </div>
                <span className="hidden md:inline-block truncate" style={{ fontSize: "13px", fontWeight: 700, color: "rgba(255,255,255,0.9)", maxWidth: "90px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {profile?.username || user?.name}
                </span>
                <ChevronDown
                    className="hidden md:block"
                    style={{ width: "13px", height: "13px", color: "rgba(255,255,255,0.35)", transition: "transform 0.2s", transform: open ? "rotate(180deg)" : "rotate(0deg)", flexShrink: 0 }}
                />
            </button>

            <AnimatePresence>
                {open && (
                    <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.97 }}
                        transition={{ duration: 0.15, ease: [0.34, 1.1, 0.64, 1] }}
                        style={{
                            position: "absolute", right: 0, top: "calc(100% + 10px)",
                            width: "220px", zIndex: 99999,
                            background: "#141418",
                            border: "1px solid rgba(255,255,255,0.1)",
                            borderRadius: "18px", padding: "6px",
                            boxShadow: "0 24px 64px rgba(0,0,0,0.55)",
                            transformOrigin: "top right",
                        }}
                    >
                        <div style={{ padding: "10px 12px 10px", borderBottom: "1px solid rgba(255,255,255,0.07)", marginBottom: "4px" }}>
                            <p style={{ margin: 0, fontSize: "13px", fontWeight: 700, color: "rgba(255,255,255,0.9)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {profile?.username || user?.name}
                            </p>
                            <p style={{ margin: "2px 0 0", fontSize: "11px", color: "rgba(255,255,255,0.38)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {user?.email}
                            </p>
                        </div>

                        {menuItems.map(({ label, path, icon: Icon, external, accent }) => (
                            <Link
                                key={path}
                                to={path}
                                target={external ? "_blank" : undefined}
                                rel={external ? "noopener noreferrer" : undefined}
                                onClick={() => setOpen(false)}
                                style={{
                                    display: "flex", alignItems: "center", gap: "10px",
                                    padding: "9px 12px", borderRadius: "11px",
                                    fontSize: "13px", fontWeight: accent ? 600 : 400,
                                    color: accent ? "#f59e0b" : "rgba(255,255,255,0.6)",
                                    textDecoration: "none", transition: "all 0.15s",
                                }}
                                onMouseEnter={e => {
                                    e.currentTarget.style.background = accent ? "rgba(245,158,11,0.08)" : "rgba(255,255,255,0.07)";
                                    e.currentTarget.style.color = accent ? "#f59e0b" : "rgba(255,255,255,0.95)";
                                }}
                                onMouseLeave={e => {
                                    e.currentTarget.style.background = "transparent";
                                    e.currentTarget.style.color = accent ? "#f59e0b" : "rgba(255,255,255,0.6)";
                                }}
                            >
                                <Icon style={{ width: "14px", height: "14px", flexShrink: 0, opacity: 0.65 }} />
                                {label}
                            </Link>
                        ))}

                        <div style={{ height: "1px", background: "rgba(255,255,255,0.06)", margin: "4px 0" }} />

                        <button
                            onClick={() => { setOpen(false); onLogout(); }}
                            style={{
                                display: "flex", alignItems: "center", gap: "10px", width: "100%",
                                padding: "9px 12px", borderRadius: "11px",
                                fontSize: "13px", fontWeight: 500,
                                color: "rgba(239,68,68,0.75)", background: "none", border: "none",
                                cursor: "pointer", textAlign: "left", transition: "all 0.15s",
                            }}
                            onMouseEnter={e => {
                                e.currentTarget.style.background = "rgba(239,68,68,0.08)";
                                e.currentTarget.style.color = "#f87171";
                            }}
                            onMouseLeave={e => {
                                e.currentTarget.style.background = "transparent";
                                e.currentTarget.style.color = "rgba(239,68,68,0.75)";
                            }}
                        >
                            <LogOut style={{ width: "14px", height: "14px", flexShrink: 0 }} />
                            Logout
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

/* ═══ Main export ════════════════════════════════════════════════
   hideLogo — pass this prop when used inside DashboardLayout,
   since the sidebar already renders the logo. Without it the logo
   shows normally (e.g. in GlobalLayout / public pages).
══════════════════════════════════════════════════════════════════ */
export function GlobalNavbar({ hideLogo = false }) {
    const { user, profile, logout } = useAuthStore();
    const { showSuccess } = useToast();
    const navigate = useNavigate();

    const isAdmin = ["admin", "super_admin", "moderator"].includes(profile?.role);

    let sidebar = null;
    try {
        sidebar = useSidebar();
    } catch (e) {
        // Rendered outside of SidebarProvider (e.g. in GlobalLayout)
    }

    const handleLogout = async () => {
        await logout();
        showSuccess("Logged out successfully");
        navigate("/");
    };

    return (
        <header
            style={{
                height: "calc(72px + env(safe-area-inset-top, 0px))",
                paddingTop: "env(safe-area-inset-top, 0px)",
                flexShrink: 0,
                position: "sticky",
                top: 0,
                zIndex: 50,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                paddingLeft: "24px",
                paddingRight: "24px",
                background: "rgba(12,12,14,0.88)",
                backdropFilter: "blur(20px) saturate(140%)",
                WebkitBackdropFilter: "blur(20px) saturate(140%)",
                borderBottom: "1px solid rgba(255,255,255,0.07)",
                overflow: "visible",
            }}
        >
            {/* ── Left Group: Sidebar Trigger Button + Logo ── */}
            <div style={{ display: "flex", alignItems: "center" }}>
                {/* Sidebar Trigger Button: ONLY in mobile view */}
                {sidebar && sidebar.isMobile && (
                    <button
                        onClick={sidebar.toggleSidebar}
                        style={{
                            marginRight: "14px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            border: "none",
                            background: "transparent",
                            color: "rgba(255,255,255,0.65)",
                            cursor: "pointer",
                            transition: "all 0.2s",
                            flexShrink: 0,
                            padding: "8px",
                            borderRadius: "8px",
                        }}
                        onMouseEnter={e => {
                            e.currentTarget.style.color = "rgba(255,255,255,0.95)";
                            e.currentTarget.style.background = "rgba(255,255,255,0.06)";
                        }}
                        onMouseLeave={e => {
                            e.currentTarget.style.color = "rgba(255,255,255,0.65)";
                            e.currentTarget.style.background = "transparent";
                        }}
                        title={sidebar.isPinned ? "Unlock Sidebar" : "Lock/Open Sidebar"}
                    >
                        {sidebar.isOpen || sidebar.isPinned ? (
                            <X style={{ width: "20px", height: "20px" }} />
                        ) : (
                            <Menu style={{ width: "20px", height: "20px" }} />
                        )}
                    </button>
                )}

                {/* Desktop Brand Text: NO logo, just HailBantai text, visible in desktop view in both dashboard and global layouts */}
                <div className="hidden lg:block">
                    <Link
                        to="/"
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            textDecoration: "none",
                            fontSize: "20px",
                            fontWeight: 900,
                            letterSpacing: "-0.5px",
                            lineHeight: 1,
                        }}
                    >
                        <span style={{ color: "#E11D48" }}>HAIL</span>
                        <span style={{ color: "#ffffff" }}>Bantai</span>
                    </Link>
                </div>

                {/* Mobile Logo/Brand: Rendered on mobile when hideLogo is false */}
                <div className="lg:hidden">
                    {!hideLogo && (
                        <Link
                            to="/"
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "10px",
                                textDecoration: "none",
                            }}
                            onMouseEnter={e => {
                                const ring = e.currentTarget.querySelector(".logo-ring");
                                if (ring) {
                                    ring.style.borderColor = "rgba(225,29,72,0.45)";
                                    ring.style.boxShadow = "0 0 0 4px rgba(225,29,72,0.1)";
                                }
                            }}
                            onMouseLeave={e => {
                                const ring = e.currentTarget.querySelector(".logo-ring");
                                if (ring) {
                                    ring.style.borderColor = "rgba(255,255,255,0.12)";
                                    ring.style.boxShadow = "none";
                                }
                            }}
                        >
                            <div
                                className="logo-ring"
                                style={{
                                    width: "36px",
                                    height: "36px",
                                    borderRadius: "50%",
                                    overflow: "hidden",
                                    border: "1px solid rgba(255,255,255,0.12)",
                                    background: "rgba(255,255,255,0.04)",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    flexShrink: 0,
                                    transition: "border-color 0.2s, box-shadow 0.2s",
                                }}
                            >
                                <img
                                    src="/logo.png"
                                    alt="HailBantai"
                                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                    onError={(e) => {
                                        e.currentTarget.style.display = "none";
                                        e.currentTarget.parentElement.innerHTML =
                                            `<span style="font-size:11px;font-weight:900;color:#E11D48">HB</span>`;
                                    }}
                                />
                            </div>
                            <span style={{ fontSize: "20px", fontWeight: 900, letterSpacing: "-0.5px", lineHeight: 1 }}>
                                <span style={{ color: "#E11D48" }}>HAIL</span>
                                <span style={{ color: "#ffffff" }}>Bantai</span>
                            </span>
                        </Link>
                    )}
                </div>
            </div>

            {/* ── Right cluster ── */}
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>

                {/* Megaphone — hidden on mobile */}
                <div className="hidden md:block">
                    <IconTip title="Platform Updates" sub="Changelogs & announcements">
                        <Link
                            to="/updates"
                            style={{
                                width: "36px", height: "36px", borderRadius: "50%",
                                display: "flex", alignItems: "center", justifyContent: "center",
                                border: "1px solid rgba(255,255,255,0.09)",
                                background: "rgba(255,255,255,0.04)",
                                color: "rgba(255,255,255,0.45)",
                                transition: "all 0.2s", textDecoration: "none",
                            }}
                            onMouseEnter={e => {
                                e.currentTarget.style.background = "rgba(255,255,255,0.09)";
                                e.currentTarget.style.borderColor = "rgba(255,255,255,0.18)";
                                e.currentTarget.style.color = "rgba(255,255,255,0.9)";
                            }}
                            onMouseLeave={e => {
                                e.currentTarget.style.background = "rgba(255,255,255,0.04)";
                                e.currentTarget.style.borderColor = "rgba(255,255,255,0.09)";
                                e.currentTarget.style.color = "rgba(255,255,255,0.45)";
                            }}
                        >
                            <Megaphone style={{ width: "16px", height: "16px" }} />
                        </Link>
                    </IconTip>
                </div>

                {/* Streak pill — hidden on mobile, only when logged in */}
                {user && profile?.streak_days > 0 && (
                    <div className="hidden md:block">
                        <StreakPill
                            days={profile.streak_days}
                            username={profile?.username}
                        />
                    </div>
                )}

                {/* Auth */}
                {user ? (
                    <ProfileDropdown
                        user={user}
                        profile={profile}
                        isAdmin={isAdmin}
                        onLogout={handleLogout}
                    />
                ) : (
                    <Button
                        asChild
                        variant="outline"
                        size="sm"
                        style={{
                            borderRadius: "99px",
                            fontWeight: 700,
                            fontSize: "13px",
                            height: "36px",
                            padding: "0 20px",
                            borderColor: "rgba(255,255,255,0.12)",
                            transition: "all 0.2s",
                        }}
                    >
                        <Link to="/login">Login</Link>
                    </Button>
                )}
            </div>
        </header>
    );
}