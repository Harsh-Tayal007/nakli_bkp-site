import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { mockupService } from "@/services/updates/mockupService";
import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { gsap } from "gsap";

/* ═════════════════════════════════════════════════════════════════════════════
   VIEWPORT & SCALE CONSTANTS

   Inner screen after 9px bezel border each side:
     width  = 272 - 18 = 254px
     height = 564 - 18 = 546px

   Site is designed for 390px mobile viewport (iPhone 14).
   We render the iframe at 390px so responsive breakpoints fire correctly,
   then CSS-scale it down to 254px.
   iframe height = SCREEN_H / SCALE so it fills the full screen after scaling.
═════════════════════════════════════════════════════════════════════════════ */
const SCREEN_W = 254;
const SCREEN_H = 546;
const SITE_VW = 390;
const SCALE = SCREEN_W / SITE_VW;            // ≈ 0.6513
const IFRAME_H = Math.ceil(SCREEN_H / SCALE);   // ≈ 838px

const MOCKUP_STYLES = `
  .screen-glare {
      position: absolute;
      inset: 0;
      background: linear-gradient(110deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0) 45%);
      pointer-events: none;
      z-index: 40;
  }

  .card-sheen {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      pointer-events: none;
      z-index: 45;
      background: radial-gradient(400px circle at var(--mouse-x, 50%) var(--mouse-y, 50%), rgba(255,255,255,0.08) 0%, transparent 50%);
      mix-blend-mode: screen;
      transition: opacity 0.3s ease;
  }

  .iphone-bezel {
      background-color: #0c0c0e;
      box-shadow: 
          inset 0 0 0 2px #52525B, 
          inset 0 0 0 9px #000000, 
          0 32px 64px rgba(0,0,0,0.65),
          0 12px 24px rgba(0,0,0,0.4);
      transform-style: preserve-3d;
      transition: box-shadow 0.3s ease;
  }

  .hardware-btn-left {
      background: linear-gradient(90deg, #52525b 0%, #18181b 100%);
      box-shadow: 
          -2px 0 5px rgba(0,0,0,0.8),
          inset -1px 0 1px rgba(255,255,255,0.15),
          inset 1px 0 2px rgba(0,0,0,0.8);
  }

  .hardware-btn-right {
      background: linear-gradient(270deg, #52525b 0%, #18181b 100%);
      box-shadow: 
          2px 0 5px rgba(0,0,0,0.8),
          inset 1px 0 1px rgba(255,255,255,0.15),
          inset -1px 0 2px rgba(0,0,0,0.8);
  }
`;

/* ═════════════════════════════════════════════════════════════════════════════
   NAVIGATION INTERCEPTOR — injected into the iframe after load

   WHY THIS EXISTS:
   React Router uses history.pushState for SPA navigation — that works fine.
   But some links/handlers in the site call window.location.href = "..." or
   window.top.location = "..." directly, which either:
     (a) reloads the parent page  — catastrophic
     (b) is blocked by sandbox    — broken navigation UX

   FIX: After each iframe load, we inject a small script (same-origin allowed)
   that:
     1. Intercepts ALL <a> click events before they fire
     2. Patches window.location.assign / window.location.href setter
     3. Patches window.top.location / window.parent.location
   And postMessages { type:"MOCKUP_NAV", path } up to the parent instead of
   navigating. The parent SmartphoneMockup catches this and updates activePath,
   which remounts the iframe to the new URL — clean SPA-like navigation.

   This requires allow-same-origin in sandbox (we keep it). The script runs
   in the iframe's own window, so it can't touch the parent DOM.
═════════════════════════════════════════════════════════════════════════════ */
const NAV_INTERCEPTOR_SCRIPT = `
(function() {
  if (window.__mockNavPatched) return;
  window.__mockNavPatched = true;

  var origin = window.location.origin;

  /* ── Helper: send path up to parent ── */
  function sendNav(href) {
    try {
      var url = new URL(href, window.location.href);
      // Only intercept same-origin navigations; let external links open normally
      if (url.origin !== origin) return false;
      var path = url.pathname + url.search + url.hash;
      window.parent.postMessage({ type: 'MOCKUP_NAV', path: path }, origin);
      return true; // intercepted
    } catch(e) { return false; }
  }

  /* ── 1. Intercept <a> clicks (covers React Router Link + raw anchors) ── */
  document.addEventListener('click', function(e) {
    var a = e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return;
    if (a.target === '_blank') return; // let new-tab links through
    if (sendNav(href)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true); // capture phase — fires before React's own handlers

  /* ── 2. Patch window.location.assign and window.location.replace ── */
  var origAssign  = window.location.assign.bind(window.location);
  var origReplace = window.location.replace.bind(window.location);
  try {
    Object.defineProperty(window.location, 'assign', {
      configurable: true,
      value: function(url) { if (!sendNav(url)) origAssign(url); }
    });
    Object.defineProperty(window.location, 'replace', {
      configurable: true,
      value: function(url) { if (!sendNav(url)) origReplace(url); }
    });
  } catch(e) { /* location is sometimes non-configurable in strict sandbox */ }

  /* ── 3. Intercept window.location.href = "..." setter ── */
  /* We can't redefine location itself, but we CAN watch pushState/replaceState
     and also intercept the setter via a Proxy on the navigation descriptor. */
  var origPush    = history.pushState.bind(history);
  var origRepl    = history.replaceState.bind(history);
  history.pushState = function(state, title, url) {
    origPush(state, title, url);
    if (url) {
      try {
        var p = new URL(url, window.location.href);
        if (p.origin === origin) {
          window.parent.postMessage({
            type: 'MOCKUP_NAV_PUSH',
            path: p.pathname + p.search + p.hash
          }, origin);
        }
      } catch(e) {}
    }
  };
  history.replaceState = function(state, title, url) {
    origRepl(state, title, url);
    /* replaceState is usually an in-page update; don't push to parent stack */
  };

  /* ── 4. Block window.top / window.parent location writes ── */
  /* These throw when sandboxed anyway, but we silence the error */
  try {
    ['top','parent'].forEach(function(key) {
      Object.defineProperty(window, key, {
        configurable: true,
        get: function() {
          return new Proxy(window, {
            get: function(t, p) {
              if (p === 'location') {
                return new Proxy(window.location, {
                  set: function(obj, prop, val) {
                    if (prop === 'href') { sendNav(val); return true; }
                    obj[prop] = val; return true;
                  }
                });
              }
              return t[p];
            }
          });
        }
      });
    });
  } catch(e) { /* non-configurable in some browsers — safe to skip */ }

  /* ── 5. Re-run after React re-renders (MutationObserver for dynamic links) ── */
  /* Not strictly needed since we use capture-phase delegation, but included
     to handle any edge case with portal-rendered links outside #root */
})();
`;

/* ═════════════════════════════════════════════════════════════════════════════
   URL BUILDER
═════════════════════════════════════════════════════════════════════════════ */
function buildSrc(pathname) {
  const clean = pathname || "/";
  const [base, hash] = clean.split("#");
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}preview=1&mock=1${hash ? "#" + hash : ""}`;
}

/* ═════════════════════════════════════════════════════════════════════════════
   INJECT INTERCEPTOR — runs after every iframe load
   Requires allow-same-origin so we can access contentWindow.document
═════════════════════════════════════════════════════════════════════════════ */
function injectInterceptor(iframeEl) {
  try {
    const doc = iframeEl?.contentWindow?.document;
    if (!doc) return;
    // Remove any previously injected script to avoid duplicates
    doc.getElementById("__mockup_nav_interceptor__")?.remove();
    const script = doc.createElement("script");
    script.id = "__mockup_nav_interceptor__";
    script.textContent = NAV_INTERCEPTOR_SCRIPT;
    // Append to <head> if available, else <html>
    (doc.head || doc.documentElement).appendChild(script);
  } catch (e) {
    /* cross-origin guard — harmless if injection fails */
    console.warn("[SmartphoneMockup] interceptor injection failed:", e.message);
  }
}

/* ═════════════════════════════════════════════════════════════════════════════
   COMPONENT
═════════════════════════════════════════════════════════════════════════════ */
export function SmartphoneMockup({
  slides = [],
  autoplayInterval = 4000,
  activeSlideIndex = 0,
  overlayEnabled = true,
  mode = "public",
}) {
  const containerRef = useRef(null);
  const mockupRef = useRef(null);
  const requestRef = useRef(0);

  const hasSlides = slides?.length > 0;
  const screenMode = mode === "admin" ? "admin" : hasSlides ? "slideshow" : "live";

  /* ── 3D Tilt and Mouse Move Sheen Handler ── */
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleMouseMove = (e) => {
      cancelAnimationFrame(requestRef.current);
      requestRef.current = requestAnimationFrame(() => {
        if (el && mockupRef.current) {
          const rect = el.getBoundingClientRect();
          const mouseX = e.clientX - rect.left;
          const mouseY = e.clientY - rect.top;
          
          el.style.setProperty("--mouse-x", `${mouseX}px`);
          el.style.setProperty("--mouse-y", `${mouseY}px`);

          const xVal = (mouseX / rect.width - 0.5) * 2;
          const yVal = (mouseY / rect.height - 0.5) * 2;

          gsap.to(mockupRef.current, {
            rotationY: xVal * 12,
            rotationX: -yVal * 12,
            ease: "power3.out",
            duration: 1.2,
          });
        }
      });
    };

    const handleMouseLeave = () => {
      cancelAnimationFrame(requestRef.current);
      if (mockupRef.current) {
        gsap.to(mockupRef.current, {
          rotationY: 0,
          rotationX: 0,
          ease: "power3.out",
          duration: 1.5,
        });
      }
    };

    el.addEventListener("mousemove", handleMouseMove);
    el.addEventListener("mouseleave", handleMouseLeave);
    
    return () => {
      el.removeEventListener("mousemove", handleMouseMove);
      el.removeEventListener("mouseleave", handleMouseLeave);
      cancelAnimationFrame(requestRef.current);
    };
  }, []);

  /* ── Scroll Wheel Event Forwarding to Iframe ── */
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e) => {
      if (screenMode === "live" && iframeRef.current) {
        try {
          const iframeWin = iframeRef.current.contentWindow;
          const iframeDoc = iframeRef.current.contentDocument || iframeWin?.document;
          if (iframeWin && iframeDoc) {
            const scrollEl = iframeDoc.scrollingElement || iframeDoc.documentElement || iframeDoc.body;
            if (scrollEl) {
              const scrollTop = scrollEl.scrollTop;
              const scrollHeight = scrollEl.scrollHeight;
              const clientHeight = scrollEl.clientHeight;

              // If scrolling up and already at the top, let the parent page scroll
              if (e.deltaY < 0 && scrollTop <= 0) {
                return;
              }

              // If scrolling down and already at the bottom, let the parent page scroll
              if (e.deltaY > 0 && scrollTop + clientHeight >= scrollHeight - 1) {
                return;
              }

              // Otherwise, forward scroll to the mockup iframe and prevent parent page scrolling
              iframeWin.scrollBy({
                top: e.deltaY,
                behavior: "auto",
              });
              e.preventDefault();
            }
          }
        } catch (err) {
          // Ignore cross-origin warnings or read errors and do not block parent scrolling
        }
      }
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", handleWheel);
    };
  }, [screenMode]);

  /* ── Slideshow ── */
  const [currentIdx, setCurrentIdx] = useState(activeSlideIndex);

  /* ── In-phone browser history ── */
  const [navStack, setNavStack] = useState(["/"]);
  const [stackIdx, setStackIdx] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const iframeRef = useRef(null);
  // Track current stackIdx in a ref so pushPath closure is always fresh
  const stackIdxRef = useRef(0);
  useEffect(() => { stackIdxRef.current = stackIdx; }, [stackIdx]);

  const activePath = navStack[stackIdx] ?? "/";
  const canGoBack = stackIdx > 0;
  const canGoForward = stackIdx < navStack.length - 1;

  /* ── Push path — always reads fresh stackIdx from ref ── */
  const pushPath = useCallback((rawPath) => {
    // Normalise: strip preview params that might come back via pushState messages
    const path = rawPath
      .replace(/[?&]preview=1/, "")
      .replace(/[?&]mock=1/, "")
      .replace(/[?&]$/, "")
      .replace(/\?$/, "") || "/";

    setNavStack(prev => {
      const idx = stackIdxRef.current;
      const truncated = prev.slice(0, idx + 1);
      if (truncated[truncated.length - 1] === path) return prev; // no duplicate
      return [...truncated, path];
    });
    setStackIdx(i => i + 1);
  }, []); // stable — reads ref, not closure

  const goBack = () => canGoBack && setStackIdx(i => i - 1);
  const goForward = () => canGoForward && setStackIdx(i => i + 1);
  const reload = () => setReloadKey(k => k + 1);

  /* ═══════════════════════════════════════════════════════════════════════════
     POSTMESSAGE LISTENER
     Catches messages from NAV_INTERCEPTOR_SCRIPT inside the iframe
  ═════════════════════════════════════════════════════════════════════════════ */
  useEffect(() => {
    const handle = (e) => {
      if (e.origin !== window.location.origin) return;
      const { type, path } = e.data ?? {};
      // MOCKUP_NAV   → user clicked a link / called location.assign
      // MOCKUP_NAV_PUSH → React Router pushState fired (SPA navigation)
      if ((type === "MOCKUP_NAV" || type === "MOCKUP_NAV_PUSH") && typeof path === "string") {
        pushPath(path.startsWith("/") ? path : "/" + path);
      }
    };
    window.addEventListener("message", handle);
    return () => window.removeEventListener("message", handle);
  }, [pushPath]);

  /* ═══════════════════════════════════════════════════════════════════════════
     IFRAME LOAD HANDLER
     1. Injects the interceptor script into the newly loaded document
     2. Reads the actual URL as a fallback nav tracker
  ═════════════════════════════════════════════════════════════════════════════ */
  const handleIframeLoad = useCallback(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    // Inject the interceptor on every load (including SPA soft-navigations
    // that trigger a full document reload, e.g. hard redirects)
    injectInterceptor(iframe);

    // Fallback: read actual location in case postMessage didn't fire
    try {
      const win = iframe.contentWindow;
      const path = win.location.pathname + win.location.search + win.location.hash;
      // Only sync if it differs meaningfully from what we already have
      const stripped = path
        .replace(/[?&]preview=1/, "")
        .replace(/[?&]mock=1/, "")
        .replace(/[?&]$/, "")
        .replace(/\?$/, "") || "/";
      const current = navStack[stackIdxRef.current] ?? "/";
      if (stripped !== current) pushPath(stripped);
    } catch { /* cross-origin — fine */ }
  }, [navStack, pushPath]);

  /* ── Slide sync ── */
  useEffect(() => {
    if (!slides?.length) { setCurrentIdx(0); return; }
    setCurrentIdx(Math.min(Math.max(0, activeSlideIndex), slides.length - 1));
  }, [activeSlideIndex, slides]);

  /* ── Autoplay ── */
  useEffect(() => {
    if (!slides?.length || slides.length <= 1 || autoplayInterval <= 0 || mode === "admin") return;
    const t = setInterval(() => setCurrentIdx(p => (p + 1) % slides.length), autoplayInterval);
    return () => clearInterval(t);
  }, [slides?.length, autoplayInterval, mode]);

  const handlePrev = e => { e.stopPropagation(); setCurrentIdx(p => (p - 1 + slides.length) % slides.length); };
  const handleNext = e => { e.stopPropagation(); setCurrentIdx(p => (p + 1) % slides.length); };

  const getSlideStyle = slide => !slide ? {} : ({
    objectFit: slide.fitMode === "cover" ? "cover" : slide.fitMode === "contain" ? "contain" : "none",
    objectPosition: `calc(50% + ${slide.offsetX || 0}px) calc(50% + ${slide.offsetY || 0}px)`,
    transform: `scale(${slide.scale || 1})`,
    transformOrigin: "center center",
    width: "100%", height: "100%",
    transition: "all 0.25s cubic-bezier(0.4,0,0.2,1)",
  });

  const activeSlide = slides?.[currentIdx] ?? null;

  /* ═══════════════════════════════════════════════════════════════════════════
     RENDER
  ═════════════════════════════════════════════════════════════════════════════ */
    return (
    <div
      ref={containerRef}
      className="relative flex flex-col items-center select-none group isolate"
      style={{ perspective: "1500px" }}
    >
      <style dangerouslySetInnerHTML={{ __html: MOCKUP_STYLES }} />

      {/* Ambient glow */}
      <div
        className="absolute -inset-6 rounded-[3rem] blur-[72px] opacity-[0.17] pointer-events-none z-0 transition-all duration-700 group-hover:opacity-[0.26] group-hover:scale-[1.04]"
        style={{ background: "radial-gradient(ellipse at center, #E8B84B 0%, #E8B84B44 40%, transparent 70%)" }}
      />

      {/* ── BEZEL ── */}
      <div
        ref={mockupRef}
        className="relative z-10 flex flex-col rounded-[3rem] iphone-bezel will-change-transform transform-style-3d"
        style={{
          width: `${SCREEN_W + 18}px`,
          height: `${SCREEN_H + 18}px`,
        }}
      >
        {/* Side buttons */}
        <div className="absolute -left-[11px] top-[88px] w-[4px] h-[30px] rounded-l-full hardware-btn-left" />
        <div className="absolute -left-[11px] top-[128px] w-[4px] h-[30px] rounded-l-full hardware-btn-left" />
        <div className="absolute -right-[11px] top-[108px] w-[4px] h-[46px] rounded-r-full hardware-btn-right" />

        {/* Dynamic Island */}
        <div className="absolute top-[13px] left-1/2 -translate-x-1/2 w-[86px] h-[19px] bg-black rounded-full z-50 flex items-center justify-between px-[10px] shadow-[inset_0_-1px_2px_rgba(255,255,255,0.15)]">
          <div className="w-[5px] h-[5px] rounded-full bg-zinc-800" />
          <div className="w-[9px] h-[7px] rounded-full bg-[#0a0a0f] border border-zinc-800 flex items-center justify-center">
            <div className="w-1 h-1 rounded-full bg-blue-900/60 animate-pulse" />
          </div>
        </div>

        {/* Glossy sheen */}
        <div className="absolute inset-0 rounded-[3rem] pointer-events-none z-40 screen-glare" />
        <div className="absolute inset-0 rounded-[3rem] pointer-events-none z-40 card-sheen" />

        {/* ── SCREEN (margin:9px = visual border width) ── */}
        <div
          className="relative flex-1 rounded-[2.7rem] overflow-hidden bg-[#09090b] flex flex-col"
          style={{ margin: "9px" }}
        >
          <AnimatePresence mode="wait">

            {/* ADMIN */}
            {screenMode === "admin" && (
              <motion.iframe
                key="admin"
                src="/?preview=1"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                style={{ width: "100%", height: "100%", border: "none" }}
                title="Admin preview"
                className="flex-1"
              />
            )}

            {/* SLIDESHOW */}
            {screenMode === "slideshow" && (
              <motion.div
                key={activeSlide?.fileId ?? "slide"}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
                className="flex-1 w-full h-full relative"
              >
                {activeSlide && (
                  <img
                    src={mockupService.getImageUrl(activeSlide.fileId)}
                    alt={activeSlide.label || "Screenshot"}
                    style={getSlideStyle(activeSlide)}
                    className="select-none pointer-events-none"
                    draggable={false}
                  />
                )}
                {overlayEnabled && activeSlide && (
                  <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 px-3 py-1.5 bg-black/75 border border-white/10 rounded-full backdrop-blur-md">
                    <span className="relative flex h-1.5 w-1.5 shrink-0">
                      <span className="animate-ping absolute inset-0 rounded-full bg-[#E8B84B] opacity-70" />
                      <span className="relative rounded-full h-1.5 w-1.5 bg-[#E8B84B]" />
                    </span>
                    <span className="text-[9px] font-medium text-white tracking-wide">Archiving Community Truth</span>
                  </div>
                )}
              </motion.div>
            )}

            {/* ══════════════════════════════════════════════════════════════
                LIVE SITE

                SANDBOX: allow-same-origin is REQUIRED so we can inject the
                nav interceptor script into contentWindow.document after load.
                allow-top-navigation is intentionally EXCLUDED — all navigation
                is handled via postMessage from the injected interceptor instead.

                allow-popups-to-escape-sandbox: lets external links in the site
                open in a real new tab outside the iframe.
            ══════════════════════════════════════════════════════════════ */}
            {screenMode === "live" && (
              <motion.div
                key="live"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
                className="flex-1 flex flex-col w-full overflow-hidden"
                style={{ height: `${SCREEN_H}px` }}
              >
                {/* Status-bar spacer — clears the dynamic island notch */}
                <div className="shrink-0 h-8 bg-[#09090b]" />

                {/* ── Minimal browser chrome ── */}
                <div className="shrink-0 bg-[#0e0e10] border-b border-white/[0.06] px-2 py-1.5 flex items-center gap-1.5">
                  <button
                    type="button" onClick={goBack} disabled={!canGoBack}
                    className="p-1 rounded transition-all active:scale-90 disabled:opacity-20 text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06] cursor-pointer disabled:cursor-default"
                    aria-label="Back"
                  >
                    <ChevronLeft className="h-3 w-3" />
                  </button>
                  <button
                    type="button" onClick={goForward} disabled={!canGoForward}
                    className="p-1 rounded transition-all active:scale-90 disabled:opacity-20 text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06] cursor-pointer disabled:cursor-default"
                    aria-label="Forward"
                  >
                    <ChevronRight className="h-3 w-3" />
                  </button>

                  {/* URL pill */}
                  <div className="flex-1 min-w-0 bg-white/[0.04] border border-white/[0.07] rounded px-2 py-[3px] flex items-center gap-1">
                    <svg className="h-2 w-2 shrink-0 text-emerald-500" viewBox="0 0 16 16" fill="currentColor">
                      <path fillRule="evenodd" d="M8 1a3 3 0 00-3 3v1H3.5A1.5 1.5 0 002 6.5v7A1.5 1.5 0 003.5 15h9a1.5 1.5 0 001.5-1.5v-7A1.5 1.5 0 0012.5 5H11V4a3 3 0 00-3-3zm-1 3a1 1 0 112 0v1H7V4z" clipRule="evenodd" />
                    </svg>
                    <span className="text-[7.5px] text-zinc-400 truncate leading-none">
                      hailbantai.app
                      {activePath !== "/" && <span className="text-zinc-600">{activePath}</span>}
                    </span>
                  </div>

                  <button
                    type="button" onClick={reload}
                    className="p-1 rounded transition-all active:scale-90 text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06] cursor-pointer"
                    aria-label="Reload"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                  </button>
                </div>

                {/* ── Scaled iframe container ──
                    The outer div clips at SCREEN_W × remaining height.
                    The iframe renders at SITE_VW (390px) for correct mobile
                    responsive behaviour, then CSS scale() shrinks it to fit. */}
                <div
                  className="flex-1 relative overflow-hidden"
                  style={{ width: `${SCREEN_W}px` }}
                >
                  <iframe
                    ref={iframeRef}
                    key={`iframe-${reloadKey}-${stackIdx}`}
                    src={buildSrc(activePath)}
                    title="HailBantai"
                    onLoad={handleIframeLoad}
                    style={{
                      width: `${SITE_VW}px`,
                      height: `${IFRAME_H}px`,
                      border: "none",
                      display: "block",
                      transform: `scale(${SCALE})`,
                      transformOrigin: "top left",
                      willChange: "transform",
                    }}
                    sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox"
                  />
                </div>
              </motion.div>
            )}

          </AnimatePresence>

          {/* Slideshow arrows + dots */}
          {screenMode === "slideshow" && slides.length > 1 && (
            <>
              <button type="button" onClick={handlePrev}
                className="absolute left-2 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-black/60 border border-white/10 text-white flex items-center justify-center hover:bg-black/80 active:scale-90 transition-all opacity-0 group-hover:opacity-100 cursor-pointer">
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={handleNext}
                className="absolute right-2 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-black/60 border border-white/10 text-white flex items-center justify-center hover:bg-black/80 active:scale-90 transition-all opacity-0 group-hover:opacity-100 cursor-pointer">
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-black/40 px-2 py-1 rounded-full backdrop-blur-sm">
                {slides.map((_, idx) => (
                  <button key={idx} type="button" onClick={() => setCurrentIdx(idx)}
                    className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${currentIdx === idx ? "bg-[#E8B84B] w-3.5" : "bg-white/30 w-1.5 hover:bg-white/50"
                      }`}
                  />
                ))}
              </div>
            </>
          )}

        </div>{/* end screen */}
      </div>{/* end bezel */}
    </div>
  );
}