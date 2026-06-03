// src/components/layout/GlobalLayout.jsx
import { useState, useEffect, useRef, useCallback } from "react";
import { Link, Outlet, useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CinematicFooter } from "../ui/motion-footer";
import { ScrollerContext } from "@/context/ScrollerContext";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}
import { useAuthStore } from "@/store/useAuthStore";
import { useToast } from "@/context/ToastContext";
import { Globe } from "lucide-react";
import { databases } from "@/lib/appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey } from "@/lib/queryCache";
import { useStreakToastStore } from "../../store/useStreakToastStore";
import { StreakToast } from "../streak/StreakToast";
import { GlobalNavbar } from "../GlobalNavbar";
import { useSidebar } from "@/context/SidebarContext";
import { DashboardSidebar, GuestAuthModal, EXPANDED_W, COLLAPSED_W } from "./DashboardLayout";
import { UserSearchModal } from "../profile/UserSearchModal";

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

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";

const DEFAULT_FOOTER_CONFIG = {
  brandName: "HailBantai",
  brandDesc: "A fan platform created by Bantai ki Public (BKP), rapper Emiway Bantai's fanbase for various purposes.",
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
      name: "HailBantai",
      links: [
        { platform: "instagram", href: "https://www.instagram.com/hailbantai.in/", enabled: true },
        { platform: "discord", href: "https://discord.gg/eZcF8eMu", enabled: true },
        { platform: "reddit", href: "https://www.reddit.com/r/EmiwayBantai/", enabled: true }
      ]
    }
  ],
  copyright: "© {year} HailBantai. All rights reserved.",
  builtText: "Built for the Lala, by Nakli Public",
};

/* ─── Layout Content ──────────────────────────────────────────── */
export function GlobalLayout() {
  const { isMobile, isOpen, isPinned, toggleSidebar, handleEdgeHover, handleSidebarLeave } = useSidebar();
  const { user, profile } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const mainScrollRef = useRef(null);

  // Expose the live DOM node through state so consumers re-render once it's ready.
  // Using state (not just the ref) ensures the context value updates after mount.
  const [scrollerEl, setScrollerEl] = useState(null);

  // Called when the <main> node mounts or changes
  const setMainRef = useCallback((node) => {
    mainScrollRef.current = node;
    setScrollerEl(node);
  }, []);

  const [searchOpen, setSearchOpen] = useState(false);

  // Sync GSAP ScrollTrigger defaults with the window viewport
  useEffect(() => {
    ScrollTrigger.defaults({ scroller: window });
  }, []);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTitle, setAuthModalTitle] = useState("Sign in to use Dashboard");

  const sidebarWidth = isMobile ? 0 : (isPinned ? EXPANDED_W : COLLAPSED_W);

  const { toast: streakToast, hideStreakToast } = useStreakToastStore();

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
    {
      ttl: 10 * 60 * 1000,
      initialData: DEFAULT_FOOTER_CONFIG,
    }
  );

  const cfg = dbFooter ?? DEFAULT_FOOTER_CONFIG;

  // Custom Event Bus listeners for Search and Auth modals
  useEffect(() => {
    const searchHandler = () => setSearchOpen(true);
    const authHandler = (e) => {
      if (e.detail?.title) {
        setAuthModalTitle(e.detail.title);
      } else {
        setAuthModalTitle("Sign in to use Dashboard");
      }
      setAuthModalOpen(true);
    };
    window.addEventListener("trigger-search-modal", searchHandler);
    window.addEventListener("trigger-auth-modal", authHandler);
    return () => {
      window.removeEventListener("trigger-search-modal", searchHandler);
      window.removeEventListener("trigger-auth-modal", authHandler);
    };
  }, []);

  // Lock mobile body scroll when modal overlays or sidebar are active
  useEffect(() => {
    if (isMobile && (isOpen || authModalOpen || searchOpen)) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => { document.body.style.overflow = prev; };
    }
  }, [isMobile, isOpen, authModalOpen, searchOpen]);

  return (
    // Provide the window element to the entire subtree
    <ScrollerContext.Provider value={window}>
      <div className="min-h-screen bg-background text-foreground flex">

        {/* Edge hover strip (desktop only, unpinned) */}
        {!isMobile && !isPinned && (
          <div
            className="fixed inset-y-0 left-0 w-2 z-40"
            onMouseEnter={handleEdgeHover}
            onMouseLeave={handleSidebarLeave}
          />
        )}

        {/* Mobile backdrop */}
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

        {/* Sidebar */}
        <DashboardSidebar onSearchOpen={() => setSearchOpen(true)} onAuthRequired={(title) => {
          if (title) setAuthModalTitle(title);
          setAuthModalOpen(true);
        }} />

        {/* Main column */}
        <motion.div
          initial={false}
          animate={{ x: sidebarWidth }}
          transition={{ type: "spring", stiffness: 320, damping: 32 }}
          className="flex flex-col min-h-screen relative"
          style={{
            willChange: "transform",
            width: isMobile ? "100%" : `calc(100% - ${sidebarWidth}px)`,
            flexGrow: 0,
            flexShrink: 0,
            flexBasis: "auto"
          }}
        >
          <GlobalNavbar hideLogo={!isMobile} />

          {/* Scrollable page content */}
          <main ref={setMainRef} className="flex-1 flex flex-col justify-between">
            {location.pathname === "/" ? (
              <div className="flex-1 w-full">
                <Outlet />
              </div>
            ) : (
              <div className="p-5 md:p-8 flex-1 w-full">
                <div className="max-w-5xl mx-auto">
                  <Outlet />
                </div>
              </div>
            )}

            <CinematicFooter
              config={cfg}
              onDownloadApk={() => {
                if (location.pathname !== "/") {
                  navigate("/");
                  setTimeout(() => {
                    window.dispatchEvent(new CustomEvent("scroll-to-download"));
                  }, 100);
                } else {
                  window.dispatchEvent(new CustomEvent("scroll-to-download"));
                }
              }}
              latestApkVersion={null}
              scroller={window}
            />
          </main>
        </motion.div>

        <UserSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />

        <AnimatePresence>
          {authModalOpen && (
            <GuestAuthModal key="guest-auth-modal" isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} title={authModalTitle} />
          )}
        </AnimatePresence>

        {streakToast && (
          <StreakToast
            days={streakToast.days}
            xp={streakToast.xp}
            rankUp={streakToast.rankUp}
            onDismiss={hideStreakToast}
          />
        )}
      </div>
    </ScrollerContext.Provider>
  );
}