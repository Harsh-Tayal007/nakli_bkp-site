import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey } from "@/lib/queryCache";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldAlert, Shield, Award, User, Calendar,
  Loader2, ArrowLeft, Flame, Zap, Settings,
  ChevronDown, ChevronUp, SlidersHorizontal, Clock, Trophy,
  Download, X
} from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { FollowButton } from "@/components/profile/FollowButton";
import { FollowModal } from "@/components/profile/FollowModal";
import { ProfileSkeleton } from "@/components/profile/ProfileSkeleton";
import { ReplyCard } from "@/components/profile/ReplyCard";
import { ThreadCard } from "@/components/forum/ThreadCard";
import { fetchFlairs } from "@/services/forum/flairService";
import { getFollowers, getFollowing } from "@/services/user/followService";
import { useBookmarks } from "@/hooks/forum/useBookmarks";
import { useToast } from "@/context/ToastContext";
import { saveImageToDevice } from "@/lib/saveMedia";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLLECTION_ID = import.meta.env.VITE_APPWRITE_COLLECTION_USERS || "users";

/* ─────────────────────────────────────────────────────────────── */
/* Helpers                                                          */
/* ─────────────────────────────────────────────────────────────── */
function getRoleConfig(role) {
  const map = {
    super_admin: { label: "Super Admin", bg: "rgba(208,2,27,.1)", border: "rgba(208,2,27,.35)", color: "#ff4455", accentColor: "#D0021B", icon: <ShieldAlert size={11} /> },
    moderator: { label: "Moderator", bg: "rgba(168,85,247,.1)", border: "rgba(168,85,247,.35)", color: "#c084fc", accentColor: "#a855f7", icon: <Shield size={11} /> },
    contributor: { label: "Contributor", bg: "rgba(245,158,11,.1)", border: "rgba(245,158,11,.35)", color: "#fbbf24", accentColor: "#f59e0b", icon: <Award size={11} /> },
  };
  return map[role] || { label: "BKP Member", bg: "rgba(100,100,100,.08)", border: "rgba(100,100,100,.2)", color: "#888", accentColor: "#555", icon: <User size={11} /> };
}

/* Walk up the DOM and return the first scrollable ancestor, or null (= window scrolls). */
function findScrollContainer(el) {
  let cur = el?.parentElement;
  while (cur && cur !== document.documentElement) {
    const { overflowY } = window.getComputedStyle(cur);
    if (overflowY === "scroll" || overflowY === "auto") return cur;
    cur = cur.parentElement;
  }
  return null;
}

/* ─────────────────────────────────────────────────────────────── */
/* SVG Icons                                                        */
/* ─────────────────────────────────────────────────────────────── */
const InstagramIcon = ({ size = 18 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="20" x="2" y="2" rx="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><line x1="17.5" x2="17.51" y1="6.5" y2="6.5" /></svg>;
const TwitterIcon = ({ size = 18 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" /></svg>;
const DiscordIcon = ({ size = 18 }) => <svg width={size} height={size} viewBox="0 0 127.14 96.36" fill="currentColor"><path d="M107.7,8.07A105.15,105.15,0,0,0,77.26,0a77.19,77.19,0,0,0-3.3,6.83A96.67,96.67,0,0,0,53.22,6.83,77.19,77.19,0,0,0,49.88,0,105.15,105.15,0,0,0,19.44,8.07C3.66,31.58-1.95,54.65,1,77.53a107.84,107.84,0,0,0,32,16.15,86.39,86.39,0,0,0,6.85-11.11,68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.65-2a75.58,75.58,0,0,0,71,0c.85.68,1.74,1.36,2.65,2a68.28,68.28,0,0,1-10.85,5.18,86.78,86.78,0,0,0,6.85,11.11,107.84,107.84,0,0,0,32-16.15C129.66,48.24,123.63,25.41,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53S36.18,40.36,42.45,40.36,53.83,46,53.83,53,48.72,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.24,60,73.24,53S78.41,40.36,84.69,40.36,96.07,46,96.07,53,91,65.69,84.69,65.69Z" /></svg>;
const RedditIcon = ({ size = 18 }) => <svg width={size} height={size} viewBox="0 0 20 20" fill="currentColor"><path d="M17.16,8.74a2.21,2.21,0,0,0-3.66-1.57,11.89,11.89,0,0,0-5.18-1.63l1.1-3.46,3,1a1.64,1.64,0,1,0,1.63-1.63,1.62,1.62,0,0,0-1.55,1.15l-3.26-1.07a.4.4,0,0,0-.49.25L7.49,6.07A11.9,11.9,0,0,0,2.5,7.17,2.21,2.21,0,0,0,1,10.74c0,.08,0,.16,0,.24a4.91,4.91,0,0,0,2.15,3.9c-.06.27-.1.55-.1.83C3,18.06,6.15,20,10,20s7-1.94,7-4.29c0-.28,0-.56-.1-.83A4.91,4.91,0,0,0,19,11c0-.08,0,.16,0,.24A2.22,2.22,0,0,0,17.16,8.74ZM6.67,11.39A1.33,1.33,0,1,1,8,12.72,1.33,1.33,0,0,1,6.67,11.39Zm7.19,3.78c-1.12,1.12-3.23,1.21-3.86,1.21s-2.74-.09-3.86-1.21a.34.34,0,1,1,.48-.48c.91.91,2.69,1,3.38,1s2.47-.09,3.38-1a.34.34,0,1,1,.48.48Zm-.52-2.45A1.33,1.33,0,1,1,14.67,11.39,1.33,1.33,0,0,1,13.34,12.72Z" /></svg>;

/* ─────────────────────────────────────────────────────────────── */
/* useScrollStuck — fires when headerCard fully leaves the         */
/* viewport of whatever is actually scrolling (window OR a div).   */
/* ─────────────────────────────────────────────────────────────── */
function useScrollStuck(headerRef) {
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;

    // IntersectionObserver fires inside whatever scroll container it lives in.
    // No root = uses the viewport (works for both window and div scroll).
    const io = new IntersectionObserver(
      ([entry]) => setStuck(!entry.isIntersecting),
      { threshold: 0, rootMargin: "0px" }
    );
    io.observe(header);
    return () => io.disconnect();
  }, [headerRef]);

  return stuck;
}

/* ─────────────────────────────────────────────────────────────── */
/* useInfiniteScroll — IntersectionObserver on sentinel div        */
/* ─────────────────────────────────────────────────────────────── */
function useInfiniteScroll(onIntersect, enabled) {
  const ref = useRef(null);
  // Keep a stable ref to the callback so the observer never needs to re-attach
  const cbRef = useRef(onIntersect);
  useEffect(() => { cbRef.current = onIntersect; }, [onIntersect]);

  useEffect(() => {
    if (!enabled) return;
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) cbRef.current(); },
      { threshold: 0, rootMargin: "120px" } // start loading 120px before edge
    );
    io.observe(el);
    return () => io.disconnect();
  }, [enabled]);          // only re-attach when enabled flips

  return ref;
}

/* ─────────────────────────────────────────────────────────────── */
/* SortDropdown                                                     */
/* ─────────────────────────────────────────────────────────────── */
function SortDropdown({ value, onChange, open, setOpen }) {
  const opts = [
    { key: "hot", icon: <Flame size={11} />, label: "Hot" },
    { key: "new", icon: <Clock size={11} />, label: "New" },
    { key: "top", icon: <Trophy size={11} />, label: "Top" },
  ];
  return (
    <div style={{ position: "relative" }} className="up-no-select">
      <button className="up-sort-btn" onClick={() => setOpen(o => !o)}>
        <SlidersHorizontal size={11} style={{ color: "#D0021B" }} />
        <span className="up-sort-label">Sort:</span>
        <span className="up-sort-value">{value}</span>
        <ChevronDown size={11} style={{ color: "#555", transition: "transform .2s", transform: open ? "rotate(180deg)" : "none" }} />
      </button>
      <AnimatePresence>
        {open && (
          <div
            key="sort-dropdown-backdrop"
            style={{ position: "fixed", inset: 0, zIndex: 40 }}
            onClick={() => setOpen(false)}
          />
        )}
        {open && (
          <motion.div
            key="sort-dropdown-menu"
            initial={{ opacity: 0, y: -8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.95 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            style={{ transformOrigin: "top right" }}
            className="up-sort-menu"
          >
            {opts.map(o => (
              <button key={o.key} className={`up-sort-item${value === o.key ? " active" : ""}`}
                onClick={() => { onChange(o.key); setOpen(false); }}>
                {o.icon} {o.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────── */
/* SocialButton                                                     */
/* ─────────────────────────────────────────────────────────────── */
function SocialButton({ href, icon: Icon, label, activeBg, activeColor, activeBorder }) {
  if (href) return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label}
      className="up-social-btn" style={{ background: activeBg, borderColor: activeBorder, color: activeColor }}>
      <Icon size={16} />
    </a>
  );
  return (
    <div className="up-social-btn up-social-btn-off" aria-label={`${label} (not connected)`}>
      <Icon size={16} />
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────── */
/* ProfileImageModal                                                */
/* ─────────────────────────────────────────────────────────────── */
function ProfileImageModal({ src, onClose, title = "Image Preview" }) {
  const { showSuccess, showError } = useToast();
  const [saving, setSaving] = useState(false);

  const handleSave = useCallback(async () => {
    if (saving) return;
    setSaving(true);
    try {
      const result = await saveImageToDevice(
        src,
        `${title.toLowerCase().replace(/\s+/g, "-")}-${Date.now()}.jpg`
      );
      if (result.success) showSuccess(result.message || "Saved to gallery");
      else showError(result.message || "Save failed.");
    } finally {
      setSaving(false);
    }
  }, [src, title, saving, showSuccess, showError]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={onClose}
      className="fixed inset-0 z-[9999] bg-black/95 backdrop-blur-md flex flex-col items-center justify-center p-4"
    >
      <div
        className="absolute top-0 left-0 right-0 flex items-center justify-between px-6 z-10 bg-gradient-to-b from-black/90 via-black/50 to-transparent"
        style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 16px)", paddingBottom: "16px" }}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="text-white/80 text-xs font-semibold tracking-wider uppercase font-sans">
          {title}
        </span>
        <div className="flex items-center gap-3">
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-1.5 bg-[#D0021B] hover:bg-[#a80015] text-white text-xs font-semibold px-3 py-1.5 rounded-full transition-all active:scale-95 shadow-md shadow-[#D0021B]/20 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {saving ? (
              <><Loader2 size={12} className="animate-spin" /> Saving...</>
            ) : (
              "Save"
            )}
          </button>
          <button
            onClick={onClose}
            className="text-white/50 hover:text-white transition-colors"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      <motion.img
        src={src}
        alt={title}
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.92, opacity: 0 }}
        transition={{ duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94] }}
        onClick={(e) => e.stopPropagation()}
        className="max-w-[92vw] max-h-[82vh] object-contain rounded-xl shadow-2xl border border-white/5"
        draggable={false}
      />
    </motion.div>
  );
}

/* ─────────────────────────────────────────────────────────────── */
/* CSS                                                              */
/*                                                                  */
/* KEY INSIGHT FOR STICKY:                                          */
/* The app has a left-rail nav, so the page content scrolls inside  */
/* an overflow:auto div, NOT the window. For position:sticky to    */
/* work inside that container, top must be 0 (or small offset)     */
/* relative to that container — NOT the window navbar height.      */
/*                                                                  */
/* We use top:0 for the tab bar and top: <tabBarHeight> for the    */
/* sidebar card. Both values are computed via JS after mount and    */
/* stored as inline styles (not CSS vars, which can race).         */
/* ─────────────────────────────────────────────────────────────── */
const STYLES = `
  .up-wrap { font-family: 'DM Sans', sans-serif; background: #0c0c0c; min-height: 100vh; }
  .up-wrap * { box-sizing: border-box; }
  .up-no-select { user-select: none; }

  /* Header card */
  .up-header-card {
    background: #151515; border: 1px solid #272727;
    border-radius: 20px; overflow: hidden;
    box-shadow: 0 8px 28px rgba(0,0,0,.55);
  }
  .up-cover { width:100%; height:100px; background:linear-gradient(135deg,#1c1c1c,#0c0c0c); overflow:hidden; cursor:pointer; }
  @media(min-width:768px){ .up-cover { height:148px; } }
  .up-cover img { width:100%; height:100%; object-fit:cover; display:block; transition:opacity .2s; }
  .up-cover:hover img { opacity: 0.88; }

  .up-avatar-wrap { margin-top:-38px; position:relative; z-index:10; cursor:pointer; }
  @media(min-width:768px){ .up-avatar-wrap { margin-top:-46px; } }
  .up-avatar-ring { border-radius:50%; padding:3px; display:inline-flex; background:#151515; border:3px solid #272727; box-shadow:0 4px 14px rgba(0,0,0,.55); transition:transform .2s, border-color .2s; }
  .up-avatar-wrap:hover .up-avatar-ring { transform:scale(1.04); border-color: rgba(208,2,27,.35); }
  .up-avatar-img  { width:68px; height:68px; border-radius:50%; object-fit:cover; display:block; }
  @media(min-width:768px){ .up-avatar-img { width:84px; height:84px; } }
  .up-avatar-ph   { width:68px; height:68px; border-radius:50%; background:#1e1e1e; display:flex; align-items:center; justify-content:center; }
  @media(min-width:768px){ .up-avatar-ph { width:84px; height:84px; } }

  /* Grid — align-items: stretch by default so children can stretch and stick */
  .up-grid { display:grid; grid-template-columns:1fr; gap:14px; margin-top:14px; }
  @media(min-width:992px){ .up-grid { grid-template-columns:1fr 272px; gap:18px; } }

  /*
   * TAB BAR — position:sticky, top injected as inline style by JS.
   * The JS measures whether scroll is window-based or div-based
   * and sets the correct pixel value directly on the element.
   * This is more reliable than CSS custom properties which can
   * be blocked by specificity or inheritance.
   */
  .up-tabs-bar {
    position: sticky;
    /* top is set via inline style in JSX — see tabsBarStyle below */
    z-index: 30;
    background: #0c0c0c;
    padding: 8px 0;
    border-bottom: 1px solid transparent;
    transition: border-color .2s, box-shadow .2s;
  }
  .up-tabs-bar.stuck {
    border-bottom-color: #272727;
    box-shadow: 0 6px 24px rgba(0,0,0,.55);
  }

  .up-tabs-pill { display:inline-flex; background:#0f0f0f; border:1px solid #1f1f1f; padding:4px; border-radius:12px; gap:3px; box-shadow:0 2px 10px rgba(0,0,0,.35); overflow-x:auto; scrollbar-width:none; }
  .up-tabs-pill::-webkit-scrollbar { display:none; }
  .up-tab-btn { font-family:'Barlow Condensed',sans-serif; font-weight:700; font-size:12px; letter-spacing:.08em; text-transform:uppercase; color:#888; padding:7px 16px; border:none; background:transparent; cursor:pointer; border-radius:9px; transition:all .18s; white-space:nowrap; }
  .up-tab-btn:hover { color:#f0f0f0; background:rgba(255,255,255,.03); }
  .up-tab-btn.active { color:#fff; background:#D0021B; box-shadow:0 3px 10px rgba(208,2,27,.3); }

  /* SIDEBAR — position:sticky, top injected as inline style by JS */
  .up-sidebar-col { display:none; }
  @media(min-width:992px){ .up-sidebar-col { display:flex; flex-direction:column; gap:12px; align-self:stretch; height:100%; } }
  .up-sidebar-card {
    background:#151515; border:1px solid #272727; border-radius:14px; padding:18px;
    display:flex; flex-direction:column; gap:16px;
    box-shadow:0 6px 22px rgba(0,0,0,.42);
    position:sticky;
    /* top is set via inline style in JSX */
    overflow-y:auto; scrollbar-width:thin; scrollbar-color:#2a2a2a transparent;
  }
  .up-sidebar-card::-webkit-scrollbar { width:3px; }
  .up-sidebar-card::-webkit-scrollbar-thumb { background:#2a2a2a; border-radius:4px; }

  /* Sidebar internals */
  .up-stat-row { display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,255,255,.03); padding-bottom:9px; }
  .up-stat-row:last-child { border-bottom:none; padding-bottom:0; }
  .up-stat-lbl { font-size:10px; font-weight:600; color:#888; text-transform:uppercase; letter-spacing:.06em; }
  .up-stat-val { font-family:'Barlow Condensed',sans-serif; font-weight:900; font-size:18px; color:#f0f0f0; display:flex; align-items:center; gap:4px; }
  .up-sec-head { font-family:'Barlow Condensed',sans-serif; font-weight:800; font-size:10px; color:#555; text-transform:uppercase; letter-spacing:.12em; text-align:center; margin-bottom:9px; }

  /* Role badge */
  .up-role-badge { display:inline-flex; align-items:center; gap:5px; padding:3px 10px; border-radius:30px; border:1px solid; font-size:10px; font-weight:600; letter-spacing:.02em; }

  /* Social */
  .up-social-btn { width:36px; height:36px; border-radius:8px; border:1px solid; display:flex; align-items:center; justify-content:center; text-decoration:none; transition:opacity .15s, transform .1s; }
  .up-social-btn:hover { transform:translateY(-2px); opacity:.8; }
  .up-social-btn-off { background:#1e1e1e; border-color:#272727; color:#444; cursor:not-allowed; }

  /* Concert badge */
  .up-concert-badge { display:inline-flex; align-items:center; gap:6px; padding:4px 9px; background:rgba(208,2,27,.07); border:1px solid rgba(208,2,27,.18); border-radius:6px; font-size:11px; font-weight:600; color:rgba(208,2,27,.9); cursor:default; max-width:100%; transition:border-color .15s,background .15s; }
  .up-concert-badge:hover { border-color:rgba(208,2,27,.38); background:rgba(208,2,27,.12); }
  .up-concert-dot { width:5px; height:5px; border-radius:50%; background:#D0021B; flex-shrink:0; }

  /* Stat click buttons */
  .up-stat-btn { background:transparent; border:none; cursor:pointer; font-family:'DM Sans',sans-serif; padding:0; color:inherit; transition:color .15s; }
  .up-stat-btn:hover { color:#fff; }

  /* Back + edit */
  .up-back { display:inline-flex; align-items:center; gap:6px; font-size:12px; font-weight:600; color:#888; background:none; border:none; cursor:pointer; padding:5px 8px; border-radius:6px; text-decoration:none; transition:color .15s,background .15s; }
  .up-back:hover { color:#f0f0f0; background:#1e1e1e; }
  .up-edit-btn { display:inline-flex; align-items:center; gap:7px; background:#111; border:1px solid #272727; color:#fff; border-radius:11px; font-family:'Barlow Condensed',sans-serif; font-weight:700; font-size:11px; letter-spacing:.08em; text-transform:uppercase; padding:9px 18px; text-decoration:none; transition:border-color .2s,background .2s; }
  .up-edit-btn:hover { border-color:rgba(208,2,27,.4); background:rgba(208,2,27,.05); }

  /* Sort */
  .up-sort-btn { display:flex; align-items:center; gap:5px; padding:7px 12px; background:#111; border:1px solid #222; color:#aaa; border-radius:10px; font-family:'Barlow Condensed',sans-serif; font-weight:700; font-size:11px; letter-spacing:.08em; text-transform:uppercase; cursor:pointer; transition:border-color .15s,color .15s; }
  .up-sort-btn:hover { border-color:rgba(208,2,27,.3); color:#f0f0f0; }
  .up-sort-menu { position:absolute; right:0; top:calc(100% + 6px); width:128px; background:#0d0d0d; border:1px solid #222; border-radius:12px; padding:6px 0; z-index:50; box-shadow:0 12px 40px rgba(0,0,0,.6); display:flex; flex-direction:column; }
  .up-sort-item { display:flex; align-items:center; gap:7px; width:100%; text-align:left; padding:8px 12px; background:transparent; border:none; font-size:12px; font-family:'DM Sans',sans-serif; color:#666; cursor:pointer; transition:background .12s,color .12s; }
  .up-sort-item:hover { background:rgba(208,2,27,.07); color:#e11d48; }
  .up-sort-item.active { color:#e11d48; font-weight:700; background:rgba(208,2,27,.05); }

  /* Feed */
  .up-feed { display:flex; flex-direction:column; gap:10px; padding-bottom:80px; }
  .up-empty { padding:44px 20px; text-align:center; border:1px solid #272727; background:#151515; border-radius:14px; }
  .up-sentinel { height:1px; width:100%; }
  .up-loader { display:flex; justify-content:center; padding:16px 0; }
  .up-all-done { text-align:center; font-size:11px; color:#777; padding:4px 0 8px; }

  /* Mobile about */
  .up-mobile-about { display:block; }
  @media(min-width:992px){ .up-mobile-about { display:none; } }

  /* Error */
  .up-err-icon { width:52px; height:52px; border-radius:12px; background:rgba(208,2,27,.08); border:1px solid rgba(208,2,27,.2); display:flex; align-items:center; justify-content:center; }

  @keyframes up-spin { to { transform:rotate(360deg); } }
  .up-spin { animation:up-spin .85s linear infinite; }

  @media(max-width:480px){
    .up-tabs-pill { padding: 3px; gap: 2px; }
    .up-tab-btn { padding: 6px 10px; font-size: 11px; }
    .up-sort-btn { padding: 6px 8px; font-size: 10px; gap: 3.5px; }
    .up-sort-label { display: none; }
    .up-sort-value { text-transform: capitalize; font-weight: 800; }
    .up-sort-menu { width: 110px; }
    .up-sort-item { padding: 6px 10px; font-size: 11px; }
  }
`;

let stylesInjected = false;
function injectStyles() {
  if (stylesInjected || document.getElementById("up-profile-styles")) { stylesInjected = true; return; }
  const el = document.createElement("style");
  el.id = "up-profile-styles";
  el.textContent = STYLES;
  document.head.appendChild(el);
  stylesInjected = true;
}

/* ─────────────────────────────────────────────────────────────── */
/* Main component                                                   */
/* ─────────────────────────────────────────────────────────────── */
export function UserProfile() {
  // Inject styles once on mount
  useEffect(() => { injectStyles(); }, []);

  const { username } = useParams();
  const { user: currentUser } = useAuthStore();
  const { showSuccess, showError } = useToast();

  /* ── UI state ── */
  const [activeTab, setActiveTab] = useState("posts");
  const [isAboutExpanded, setIsAboutExpanded] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);

  /* ── Sort filters ── */
  const [postsFilter, setPostsFilter] = useState("new");
  const [commentsFilter, setCommentsFilter] = useState("new");
  const [showPostsSort, setShowPostsSort] = useState(false);
  const [showCommentsSort, setShowCommentsSort] = useState(false);

  /* ── Pagination ── */
  const [threads, setThreads] = useState([]);
  const [threadsOff, setThreadsOff] = useState(0);
  const [moreThreads, setMoreThreads] = useState(true);
  const [loadingT, setLoadingT] = useState(false);
  const loadingTRef = useRef(false); // ref mirror so callbacks see latest value without re-creating

  const [comments, setComments] = useState([]);
  const [commentsOff, setCommentsOff] = useState(0);
  const [moreComments, setMoreComments] = useState(true);
  const [loadingC, setLoadingC] = useState(false);
  const loadingCRef = useRef(false);

  /* ── Follow modals ── */
  const [showFollowersModal, setShowFollowersModal] = useState(false);
  const [showFollowingModal, setShowFollowingModal] = useState(false);
  const [followersList, setFollowersList] = useState([]);
  const [followingList, setFollowingList] = useState([]);
  const [loadingFollows, setLoadingFollows] = useState(false);

  /* ── Refs ── */
  const headerCardRef = useRef(null);
  const tabsBarRef = useRef(null);
  const sidebarRef = useRef(null);

  /* ── Sticky top values (set after mount by measuring the DOM) ── */
  const [tabsTop, setTabsTop] = useState(0);
  const [sidebarTop, setSidebarTop] = useState(50);
  const [sidebarMaxH, setSidebarMaxH] = useState("calc(100vh - 58px)");

  /* ─────────────────────────── Queries ──────────────── */
  const { data: profile, loading: profileLoading, error: profileError, setData: setProfileData } = useQuery(
    cacheKey("profile", username),
    async () => {
      const res = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [
        Query.equal("username", username.toLowerCase())
      ]);
      if (!res.documents.length) throw new Error("User not found");
      return res.documents[0];
    },
    { ttl: 3 * 60 * 1000, enabled: !!username, deps: [username] }
  );

  /*
   * STICKY MEASUREMENT
   * After the component mounts, we:
   *  1. Find the actual scroll container (div or window)
   *  2. If it's a div: top = 0 (sticky relative to container top)
   *     If it's window: top = height of any fixed/sticky navbar
   *  3. Sidebar top = tabsBar top + tabsBar height + gap
   * We use inline styles (not CSS vars) for reliability.
   */
  useEffect(() => {
    function measure() {
      const header = headerCardRef.current;
      const tabsBar = tabsBarRef.current;
      if (!header || !tabsBar) return;

      const scrollContainer = findScrollContainer(header);
      let navOffset = 0;

      if (!scrollContainer) {
        // Window scrolls — find fixed/sticky navbar above this component
        const allFixed = Array.from(document.querySelectorAll("*")).filter(el => {
          if (el === tabsBar || tabsBar.contains(el)) return false;
          if (el === sidebarRef.current || sidebarRef.current?.contains(el)) return false;
          const s = window.getComputedStyle(el);
          return (s.position === "fixed" || s.position === "sticky") && el.getBoundingClientRect().top < 10;
        });
        navOffset = allFixed.reduce((max, el) => Math.max(max, el.getBoundingClientRect().height), 0);
      }
      // If scrollContainer exists, navOffset stays 0 — sticky top is relative to that div's top edge.

      const tabsH = tabsBar.offsetHeight;
      const st = navOffset;            // tabs bar sticks at this distance from container top
      const sd = navOffset + 13;       // sidebar sticks exactly 13px from container top to match filter strip
      const sdMaxH = `calc(100vh - ${sd + 8}px)`;

      setTabsTop(st);
      setSidebarTop(sd);
      setSidebarMaxH(sdMaxH);
    }

    // Run after first paint, then on resize
    const raf = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", measure); };
  }, [profile]); // once on mount / profile load

  /* ── Tab bar "stuck" shadow via IntersectionObserver ── */
  const isTabsStuck = useScrollStuck(headerCardRef);

  const { data: badges } = useQuery(
    cacheKey("user_badges", profile?.user_id),
    async () => {
      if (!profile?.user_id) return [];
      const res = await databases.listDocuments(DATABASE_ID, "concert_proofs", [
        Query.equal("user_id", profile.user_id),
        Query.equal("status", "approved"),
        Query.limit(50),
      ]);
      return res.documents;
    },
    { ttl: 5 * 60 * 1000, enabled: !!profile?.user_id, deps: [profile?.user_id] }
  );

  const { data: flairDocs } = useQuery(cacheKey("forum::flairs"), fetchFlairs, { ttl: 15 * 60 * 1000 });
  const flairsMap = {};
  if (flairDocs) flairDocs.forEach(f => { flairsMap[f.$id] = f; });

  const isOwnProfile = currentUser?.$id === profile?.user_id;
  const { bookmarks, loading: bookmarksLoading, toggle: handleBookmarkToggle, isBookmarked } = useBookmarks(
    isOwnProfile ? currentUser?.$id : null
  );

  const [bookmarkAuthorsMap, setBookmarkAuthorsMap] = useState({});
  useEffect(() => {
    if (!bookmarks.length) return;
    const ids = Array.from(new Set(bookmarks.map(t => t.authorId))).filter(id => !bookmarkAuthorsMap[id]);
    if (!ids.length) return;
    (async () => {
      try {
        const chunk = (a, s) => Array.from({ length: Math.ceil(a.length / s) }, (_, i) => a.slice(i * s, i * s + s));
        const results = await Promise.all(
          chunk(ids, 100).map(batch =>
            databases.listDocuments(DATABASE_ID, COLLECTION_ID, [Query.equal("user_id", batch), Query.limit(100)])
          )
        );
        const map = {};
        results.flatMap(r => r.documents).forEach(u => { map[u.user_id] = u; });
        setBookmarkAuthorsMap(prev => ({ ...prev, ...map }));
      } catch (e) { console.error(e); }
    })();
  }, [bookmarks]);

  const { data: pinnedThread, setData: setPinnedThread } = useQuery(
    cacheKey("pinned-thread", profile?.pinned_thread_id),
    async () => {
      if (!profile?.pinned_thread_id) return null;
      try { return await databases.getDocument(DATABASE_ID, "forum_threads", profile.pinned_thread_id); }
      catch { return null; }
    },
    { ttl: 5 * 60 * 1000, enabled: !!profile?.pinned_thread_id, deps: [profile?.pinned_thread_id] }
  );

  const handleProfilePinToggle = async (threadId) => {
    if (!profile || !isOwnProfile) return;
    const wasPinned = profile.pinned_thread_id === threadId;
    try {
      await databases.updateDocument(DATABASE_ID, COLLECTION_ID, profile.$id, {
        pinned_thread_id: wasPinned ? "" : threadId,
      });
      setProfileData({ ...profile, pinned_thread_id: wasPinned ? "" : threadId });
      setPinnedThread(wasPinned ? null : (threads.find(t => t.$id === threadId) ?? null));
      showSuccess(wasPinned ? "Post unpinned." : "Post pinned to profile!");
    } catch (err) { console.error(err); showError("Failed to update pinned post."); }
  };

  /* Reset on profile change */
  useEffect(() => {
    setThreads([]); setThreadsOff(0); setMoreThreads(true);
    setComments([]); setCommentsOff(0); setMoreComments(true);
    setActiveTab("posts");
  }, [username, profile?.user_id]);

  /* Scroll to top when switching tabs */
  useEffect(() => {
    const header = headerCardRef.current;
    if (!header) return;
    const scrollContainer = findScrollContainer(header) || window;
    scrollContainer.scrollTo({ top: 0, behavior: "smooth" });
  }, [activeTab]);

  /* Scroll to top of feed when sorting changes */
  const initialFilterRender = useRef(true);
  useEffect(() => {
    if (initialFilterRender.current) {
      initialFilterRender.current = false;
      return;
    }
    const gridEl = document.querySelector(".up-grid");
    if (gridEl) {
      gridEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [postsFilter, commentsFilter]);

  /* ─────────────────────────── Fetch fns ─────────────── */
  /*
   * DUPLICATE KEY FIX:
   * The console showed duplicate keys because when `reset=false`
   * we were appending but `threadsOff` was stale inside the
   * callback closure. We fix this by using functional setState
   * for offset tracking and passing offset explicitly.
   *
   * We also deduplicate by $id before setting state to be safe.
   */
  const fetchThreads = useCallback(async (reset = false, currentOffset = 0) => {
    if (loadingTRef.current) return;
    if (!profile?.user_id) return;
    loadingTRef.current = true;
    setLoadingT(true);
    try {
      const off = reset ? 0 : currentOffset;
      const q = [
        Query.equal("authorId", profile.user_id),
        Query.equal("deleted", false),
        Query.limit(10),
        Query.offset(off),
        postsFilter === "hot" ? Query.orderDesc("lastActivityAt") :
          postsFilter === "top" ? Query.orderDesc("upvotes") :
            Query.orderDesc("$createdAt"),
      ];
      const res = await databases.listDocuments(DATABASE_ID, "forum_threads", q);
      const docs = res.documents;
      if (reset) {
        setThreads(docs);
        setThreadsOff(docs.length);
      } else {
        setThreads(prev => {
          const existingIds = new Set(prev.map(t => t.$id));
          const fresh = docs.filter(d => !existingIds.has(d.$id));
          return [...prev, ...fresh];
        });
        setThreadsOff(off + docs.length);
      }
      setMoreThreads(docs.length === 10);
    } catch (e) { console.error(e); }
    finally { loadingTRef.current = false; setLoadingT(false); }
  }, [profile?.user_id, postsFilter]); // offset NOT in deps — passed explicitly

  const fetchComments = useCallback(async (reset = false, currentOffset = 0) => {
    if (loadingCRef.current) return;
    if (!profile?.user_id) return;
    loadingCRef.current = true;
    setLoadingC(true);
    try {
      const off = reset ? 0 : currentOffset;
      const q = [
        Query.equal("authorId", profile.user_id),
        Query.equal("deleted", false),
        Query.limit(10),
        Query.offset(off),
        commentsFilter === "top" ? Query.orderDesc("upvotes") : Query.orderDesc("$createdAt"),
      ];
      const res = await databases.listDocuments(DATABASE_ID, "forum_replies", q);
      const docs = res.documents;
      if (reset) {
        setComments(docs);
        setCommentsOff(docs.length);
      } else {
        setComments(prev => {
          const existingIds = new Set(prev.map(c => c.$id));
          const fresh = docs.filter(d => !existingIds.has(d.$id));
          return [...prev, ...fresh];
        });
        setCommentsOff(off + docs.length);
      }
      setMoreComments(docs.length === 10);
    } catch (e) { console.error(e); }
    finally { loadingCRef.current = false; setLoadingC(false); }
  }, [profile?.user_id, commentsFilter]);

  /* Re-fetch on filter change */
  useEffect(() => { if (profile?.user_id) fetchThreads(true, 0); }, [postsFilter, profile?.user_id]);
  useEffect(() => { if (profile?.user_id) fetchComments(true, 0); }, [commentsFilter, profile?.user_id]);

  /* Initial fetch on tab switch */
  useEffect(() => {
    if (!profile?.user_id) return;
    if (activeTab === "posts" && threads.length === 0) fetchThreads(true, 0);
    if (activeTab === "comments" && comments.length === 0) fetchComments(true, 0);
  }, [activeTab, profile?.user_id]);

  /* ─── Infinite scroll sentinels ─── */
  /*
   * We pass threadsOff/commentsOff as captured values through
   * a ref so the sentinel callback always has the latest offset
   * without needing to re-create the IntersectionObserver.
   */
  const threadsOffRef = useRef(0);
  const commentsOffRef = useRef(0);
  useEffect(() => { threadsOffRef.current = threadsOff; }, [threadsOff]);
  useEffect(() => { commentsOffRef.current = commentsOff; }, [commentsOff]);

  const onThreadsSentinel = useCallback(() => fetchThreads(false, threadsOffRef.current), [fetchThreads]);
  const onCommentsSentinel = useCallback(() => fetchComments(false, commentsOffRef.current), [fetchComments]);

  const threadsSentinelRef = useInfiniteScroll(onThreadsSentinel, activeTab === "posts" && moreThreads && !loadingT);
  const commentsSentinelRef = useInfiniteScroll(onCommentsSentinel, activeTab === "comments" && moreComments && !loadingC);

  /* ── Follow handlers ── */
  const handleOpenFollowers = async () => {
    setShowFollowersModal(true);
    if (!profile?.user_id) return;
    setLoadingFollows(true);
    try { setFollowersList(await getFollowers(profile.user_id)); } catch (e) { console.error(e); }
    finally { setLoadingFollows(false); }
  };
  const handleOpenFollowing = async () => {
    setShowFollowingModal(true);
    if (!profile?.user_id) return;
    setLoadingFollows(true);
    try { setFollowingList(await getFollowing(profile.user_id)); } catch (e) { console.error(e); }
    finally { setLoadingFollows(false); }
  };

  /* ── Loading / error ── */
  if (profileLoading) return <ProfileSkeleton />;
  if (profileError || !profile) return (
    <div className="up-wrap" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "70vh", padding: "24px", textAlign: "center" }}>
      <div className="up-err-icon" style={{ margin: "0 auto 20px" }}><ShieldAlert size={22} color="#D0021B" /></div>
      <div style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 900, fontSize: 28, textTransform: "uppercase", letterSpacing: ".06em", color: "#f0f0f0", marginBottom: 8 }}>User Not Found</div>
      <p style={{ fontSize: 13, color: "#888", marginBottom: 24, lineHeight: 1.6, maxWidth: 300 }}>
        The user <strong style={{ color: "#f0f0f0" }}>@{username}</strong> doesn't exist yet.
      </p>
      <Link to="/" className="up-back"><ArrowLeft size={13} /> Back to Home</Link>
    </div>
  );

  const roleConfig = getRoleConfig(profile.role);
  const formattedJoin = profile.join_date
    ? new Date(profile.join_date).toLocaleDateString(undefined, { year: "numeric", month: "long" })
    : null;
  const hasSocials = profile.instagram_link || profile.twitter_link || profile.discord_link || profile.reddit_link;
  const filteredThreads = threads.filter(t => t.$id !== profile.pinned_thread_id);

  /* ── Shared sidebar/about content ── */
  const AboutContent = () => (
    <>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div className="up-stat-row">
          <span className="up-stat-lbl">Karma</span>
          <span className="up-stat-val"><Zap size={13} style={{ color: "#D0021B", fill: "#D0021B" }} />{(profile.karma ?? 0).toLocaleString()}</span>
        </div>
        <div className="up-stat-row">
          <span className="up-stat-lbl">Streak</span>
          <span className="up-stat-val" style={{ color: "#ff7b00" }}><Flame size={13} style={{ color: "#ff7b00", fill: "#ff7b00" }} />{profile.streak_days ?? 0}d</span>
        </div>
        <div className="up-stat-row">
          <span className="up-stat-lbl">Total XP</span>
          <span className="up-stat-val" style={{ color: "#fbbf24" }}><Award size={13} style={{ color: "#fbbf24" }} />{(profile.xp ?? 0).toLocaleString()}</span>
        </div>
        {formattedJoin && (
          <div className="up-stat-row">
            <span className="up-stat-lbl">Cake Day</span>
            <span style={{ fontSize: 11, color: "#f0f0f0", display: "flex", alignItems: "center", gap: 4, fontWeight: 600 }}>
              <Calendar size={11} style={{ color: "#666" }} />{formattedJoin}
            </span>
          </div>
        )}
      </div>

      <div style={{ borderTop: "1px solid #1e1e1e", paddingTop: 14 }}>
        <div className="up-sec-head">Social Channels</div>
        <div style={{ display: "flex", justifyContent: "center", gap: 10 }}>
          <SocialButton href={profile.instagram_link} icon={InstagramIcon} label="Instagram" activeBg="rgba(225,48,108,.08)" activeColor="#e1306c" activeBorder="rgba(225,48,108,.22)" />
          <SocialButton href={profile.twitter_link} icon={TwitterIcon} label="Twitter" activeBg="rgba(29,161,242,.08)" activeColor="#1da1f2" activeBorder="rgba(29,161,242,.22)" />
          <SocialButton href={profile.discord_link} icon={DiscordIcon} label="Discord" activeBg="rgba(88,101,242,.08)" activeColor="#5865f2" activeBorder="rgba(88,101,242,.22)" />
          <SocialButton href={profile.reddit_link} icon={RedditIcon} label="Reddit" activeBg="rgba(255,69,0,.08)" activeColor="#ff4500" activeBorder="rgba(255,69,0,.22)" />
        </div>
        {!hasSocials && <p style={{ textAlign: "center", fontSize: 11, color: "#2e2e2e", marginTop: 8 }}>No socials connected.</p>}
      </div>

      {badges?.length > 0 && (
        <div style={{ borderTop: "1px solid #1e1e1e", paddingTop: 14 }}>
          <div className="up-sec-head">Concert Memories ({badges.length})</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {badges.map(b => (
              <div key={b.$id} className="up-concert-badge" title={`Verified: ${b.show_name}`}>
                <div className="up-concert-dot" />
                <span style={{ fontSize: 11, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{b.show_name}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );

  /* ── Render ── */
  return (
    <div className="up-wrap" style={{ padding: "14px 14px 0" }}>
      {/* Ambient glow */}
      <div style={{ position: "fixed", top: 0, left: "50%", transform: "translateX(-50%)", width: "min(480px,100vw)", height: "200px", background: `radial-gradient(ellipse, ${roleConfig.accentColor}0d 0%, transparent 70%)`, pointerEvents: "none", zIndex: 0 }} />

      <div style={{ width: "100%", maxWidth: "1020px", margin: "0 auto", position: "relative", zIndex: 1 }}>

        {/* Back */}
        <div style={{ marginBottom: 10 }}>
          <Link to="/" className="up-back"><ArrowLeft size={13} /> Back</Link>
        </div>

        {/* ── Profile header card ── */}
        <div ref={headerCardRef} className="up-header-card">
          <div className="up-cover" onClick={() => profile.cover_url && setLightboxImage({ src: profile.cover_url, title: `@${profile.username}'s Header` })}>
            {profile.cover_url ? <img src={profile.cover_url} alt="" /> : null}
          </div>

          <div style={{ padding: "14px 16px 16px" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>

              {/* Avatar + name + action row */}
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 10 }}>
                <div style={{ display: "flex", alignItems: "flex-end", gap: 14 }}>
                  <div
                    className="up-avatar-wrap up-no-select"
                    style={{ flexShrink: 0 }}
                    onClick={() => profile.avatar_url && setLightboxImage({ src: profile.avatar_url, title: `@${profile.username}'s Avatar` })}
                  >
                    <div className="up-avatar-ring">
                      {profile.avatar_url
                        ? <img src={profile.avatar_url} alt="" className="up-avatar-img" />
                        : <div className="up-avatar-ph"><User size={30} color="#444" /></div>
                      }
                    </div>
                  </div>
                  <div style={{ paddingBottom: 2 }}>
                    <h1 style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 800, fontSize: "clamp(16px,3.5vw,21px)", textTransform: "uppercase", letterSpacing: ".05em", color: "#fff", lineHeight: 1, margin: 0 }}>
                      @{profile.username}
                    </h1>
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 7 }}>
                      <span className="up-role-badge" style={{ background: roleConfig.bg, borderColor: roleConfig.border, color: roleConfig.color }}>
                        {roleConfig.icon} {roleConfig.label}
                      </span>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, color: "#555", fontWeight: 600, letterSpacing: ".04em", textTransform: "uppercase" }}>
                        <button className="up-stat-btn" onClick={handleOpenFollowers}>
                          <strong style={{ color: "#f0f0f0", fontSize: 13 }}>{profile.follower_count ?? 0}</strong> followers
                        </button>
                        <span style={{ color: "#222" }}>•</span>
                        <button className="up-stat-btn" onClick={handleOpenFollowing}>
                          <strong style={{ color: "#f0f0f0", fontSize: 13 }}>{profile.following_count ?? 0}</strong> following
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="up-no-select" style={{ flexShrink: 0 }}>
                  {isOwnProfile
                    ? <Link to="/dashboard/settings" className="up-edit-btn"><Settings size={13} style={{ color: "#D0021B" }} />Edit Profile</Link>
                    : <FollowButton targetUserId={profile.user_id} size="md" />
                  }
                </div>
              </div>

              {/* Bio — selectable */}
              {profile.bio && (
                <p style={{ margin: 0, fontSize: 12.5, color: "#666", lineHeight: 1.65, borderTop: "1px solid #1a1a1a", paddingTop: 10, userSelect: "text" }}>
                  {profile.bio.replace(/^["']|["']$/g, "")}
                </p>
              )}

              {/* Mobile collapsible about */}
              <div className="up-mobile-about" style={{ borderTop: "1px solid #1a1a1a", paddingTop: 12 }}>
                <button
                  onClick={() => setIsAboutExpanded(v => !v)}
                  style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", background: "none", border: "none", cursor: "pointer", color: "#555", fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 800, fontSize: 10, textTransform: "uppercase", letterSpacing: ".1em", userSelect: "none" }}
                >
                  <span>Stats &amp; Memories</span>
                  {isAboutExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
                <AnimatePresence>
                  {isAboutExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }} transition={{ duration: .22, ease: "easeOut" }}
                      style={{ overflow: "hidden" }}
                    >
                      <div style={{ paddingTop: 14, display: "flex", flexDirection: "column", gap: 16 }}>
                        <AboutContent />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

            </div>
          </div>
        </div>
        {/* end header card */}

        {/* ── Main grid ── */}
        <div className="up-grid">

          {/* Left: tabs + feed */}
          <div style={{ minWidth: 0 }}>

            {/* ── Tab bar — top set via measured JS value ── */}
            <div
              ref={tabsBarRef}
              className={`up-tabs-bar${isTabsStuck ? " stuck" : ""}`}
              style={{ top: `${tabsTop}px` }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
                <div className="up-tabs-pill up-no-select">
                  {["posts", "comments", ...(isOwnProfile ? ["saved"] : [])].map(tab => (
                    <button key={tab} className={`up-tab-btn${activeTab === tab ? " active" : ""}`}
                      onClick={() => setActiveTab(tab)}>
                      {tab.charAt(0).toUpperCase() + tab.slice(1)}
                    </button>
                  ))}
                </div>
                {activeTab === "posts" && <SortDropdown value={postsFilter} onChange={setPostsFilter} open={showPostsSort} setOpen={setShowPostsSort} />}
                {activeTab === "comments" && <SortDropdown value={commentsFilter} onChange={setCommentsFilter} open={showCommentsSort} setOpen={setShowCommentsSort} />}
              </div>
            </div>

            {/* ── Feed ── */}
            <div className="up-feed" style={{ marginTop: 10 }}>

              {/* POSTS */}
              {activeTab === "posts" && (
                <>
                  {pinnedThread && (
                    <ThreadCard
                      key={`pinned-${pinnedThread.$id}`}
                      thread={pinnedThread} authorProfile={profile}
                      flair={flairsMap[pinnedThread.flairId]} currentUserId={currentUser?.$id}
                      isProfileView isProfilePinned isOwnProfile={isOwnProfile}
                      onProfilePinToggle={handleProfilePinToggle}
                    />
                  )}
                  {filteredThreads.length === 0 && !pinnedThread && !loadingT
                    ? <div className="up-empty"><p style={{ fontSize: 13, color: "#777", margin: 0 }}>No discussions started yet.</p></div>
                    : filteredThreads.map(thread => (
                      <ThreadCard
                        key={thread.$id} thread={thread}
                        authorProfile={profile} flair={flairsMap[thread.flairId]}
                        currentUserId={currentUser?.$id}
                        isProfileView isProfilePinned={false} isOwnProfile={isOwnProfile}
                        onProfilePinToggle={handleProfilePinToggle}
                        onBookmarkToggle={handleBookmarkToggle}
                        isBookmarked={isBookmarked(thread.$id)}
                      />
                    ))
                  }
                  {moreThreads && <div ref={threadsSentinelRef} className="up-sentinel" />}
                  {loadingT && <div className="up-loader"><Loader2 size={18} className="up-spin" style={{ color: "#D0021B" }} /></div>}
                  {!moreThreads && filteredThreads.length > 0 && <p className="up-all-done" style={{ color: "#777" }}>All posts loaded</p>}
                </>
              )}

              {/* COMMENTS */}
              {activeTab === "comments" && (
                <>
                  {comments.length === 0 && !loadingC
                    ? <div className="up-empty"><p style={{ fontSize: 13, color: "#777", margin: 0 }}>No comments posted yet.</p></div>
                    : comments.map(reply => (
                      <ReplyCard key={reply.$id} reply={reply} authorProfile={profile} />
                    ))
                  }
                  {moreComments && <div ref={commentsSentinelRef} className="up-sentinel" />}
                  {loadingC && <div className="up-loader"><Loader2 size={18} className="up-spin" style={{ color: "#D0021B" }} /></div>}
                  {!moreComments && comments.length > 0 && <p className="up-all-done" style={{ color: "#777" }}>All comments loaded</p>}
                </>
              )}

              {/* SAVED */}
              {activeTab === "saved" && isOwnProfile && (
                <>
                  {bookmarksLoading
                    ? <div className="up-loader"><Loader2 size={18} className="up-spin" style={{ color: "#D0021B" }} /></div>
                    : bookmarks.length === 0
                      ? <div className="up-empty"><p style={{ fontSize: 13, color: "#777", margin: 0 }}>No bookmarks yet.</p></div>
                      : bookmarks.map(thread => (
                        <ThreadCard
                          key={thread.$id} thread={thread}
                          authorProfile={bookmarkAuthorsMap[thread.authorId]}
                          flair={flairsMap[thread.flairId]} currentUserId={currentUser?.$id}
                          isProfileView isProfilePinned={profile.pinned_thread_id === thread.$id}
                          isOwnProfile={isOwnProfile}
                          onProfilePinToggle={handleProfilePinToggle}
                          onBookmarkToggle={handleBookmarkToggle}
                          isBookmarked={isBookmarked(thread.$id)}
                        />
                      ))
                  }
                </>
              )}

            </div>
          </div>

          {/* Right: sticky sidebar — desktop only */}
          <div className="up-sidebar-col">
            <div
              ref={sidebarRef}
              className="up-sidebar-card"
              style={{ top: `${sidebarTop}px`, maxHeight: sidebarMaxH }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6, paddingBottom: 12, borderBottom: "1px solid #1a1a1a", fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 800, fontSize: 12, color: "#f0f0f0", textTransform: "uppercase", letterSpacing: ".06em" }}>
                <User size={13} style={{ color: "#D0021B" }} /> About @{profile.username}
              </div>
              <AboutContent />
            </div>
          </div>

        </div>
      </div>

      {/* Modals */}
      <FollowModal isOpen={showFollowersModal} onClose={() => setShowFollowersModal(false)} title={`${profile.follower_count ?? 0} Followers`} userIds={followersList} isLoading={loadingFollows} />
      <FollowModal isOpen={showFollowingModal} onClose={() => setShowFollowingModal(false)} title={`Following ${profile.following_count ?? 0}`} userIds={followingList} isLoading={loadingFollows} />

      {/* Lightbox Modal */}
      <AnimatePresence>
        {lightboxImage && (
          <ProfileImageModal
            src={lightboxImage.src}
            title={lightboxImage.title}
            onClose={() => setLightboxImage(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
