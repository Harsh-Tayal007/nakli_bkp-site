import React, { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion, useMotionValue, useSpring } from "framer-motion";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

const STYLES = `
  .footer-glass-pill {
    background: rgba(255, 255, 255, 0.02);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border: 1px solid rgba(255, 255, 255, 0.06);
    box-shadow: 
      0 4px 16px -4px rgba(0, 0, 0, 0.4),
      inset 0 1px 1px rgba(255, 255, 255, 0.03);
    transition: all 0.3s cubic-bezier(0.25, 1, 0.5, 1);
  }

  .footer-glass-pill:hover {
    background: rgba(225, 29, 72, 0.06);
    border-color: rgba(225, 29, 72, 0.25);
    color: #fff;
    box-shadow: 
      0 8px 24px -6px rgba(225, 29, 72, 0.2),
      inset 0 1px 1px rgba(255, 255, 255, 0.08);
  }

  .footer-glass-pill:active {
    transform: scale(0.97);
    background: rgba(225, 29, 72, 0.1);
  }

  .footer-aurora {
    background: radial-gradient(
      circle at 50% 50%,
      rgba(225, 29, 72, 0.14) 0%,
      rgba(249, 115, 22, 0.07) 40%,
      transparent 70%
    );
    filter: blur(40px);
  }

  @keyframes footerMarquee {
    0% { transform: translate3d(0, 0, 0); }
    100% { transform: translate3d(-50%, 0, 0); }
  }

  .animate-marquee-wrapper {
    display: flex;
    width: max-content;
    animation: footerMarquee 25s linear infinite;
  }

  .animate-marquee-wrapper:hover {
    animation-play-state: paused;
  }

  @keyframes footerHeartbeat {
    0%, 100% { transform: scale(1); }
    25% { transform: scale(1.15); }
    30% { transform: scale(1); }
    45% { transform: scale(1.15); }
    50% { transform: scale(1); }
  }

  .animate-footer-heartbeat {
    animation: footerHeartbeat 2.5s infinite;
    display: inline-block;
  }
`;

// Premium Spring-based Magnetic Button
export function MagneticButton({ children, className, as: Component = "button", ...props }) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const mouseX = useSpring(x, { stiffness: 150, damping: 15 });
  const mouseY = useSpring(y, { stiffness: 150, damping: 15 });

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    const mouseXInElement = e.clientX - rect.left - width / 2;
    const mouseYInElement = e.clientY - rect.top - height / 2;
    x.set(mouseXInElement * 0.35);
    y.set(mouseYInElement * 0.35);
  };

  const handleMouseLeave = () => {
    x.set(0);
    y.set(0);
  };

  const MotionComponent = motion.create(Component);

  return (
    <MotionComponent
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ x: mouseX, y: mouseY }}
      className={className}
      {...props}
    >
      {children}
    </MotionComponent>
  );
}

const AndroidSvgIcon = () => (
  <svg className="w-5 h-5 text-neutral-400 group-hover:text-white transition-colors" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M17.523 15.3414c-.5511 0-.9993-.4486-.9993-.9997s.4482-.9993.9993-.9993c.5511 0 .9993.4482.9993.9993.0004.5511-.4482.9997-.9993.9997m-11.046 0c-.5511 0-.9993-.4486-.9993-.9997s.4482-.9993.9993-.9993c.5511 0 .9993.4482.9993.9993.0004.5511-.4482.9997-.9993.9997m11.4045-6.02l1.9973-3.4592a.416.416 0 00-.1521-.5676.416.416 0 00-.5676.1521l-2.0222 3.503C15.5902 8.242 13.8533 7.85 12 7.85c-1.8533 0-3.5902.392-5.1369 1.1004L4.841 5.4475a.416.416 0 00-.5676-.1521.416.416 0 00-.1521.5676l1.9973 3.4592C2.6889 11.1867.3432 14.6589 0 18.761h24c-.3436-4.1021-2.6893-7.5743-6.1185-9.4396" />
  </svg>
);

const MarqueeItem = () => (
  <div className="flex items-center space-x-12 px-6 text-white/40 text-xs font-bold tracking-widest uppercase">
    <span>BANTAI KI PUBLIC</span> <span className="text-[#E11D48]/60 text-base">✦</span>
    <span>VERIFIED FACTS</span> <span className="text-[#E11D48]/60 text-base">✦</span>
    <span>COMMUNITY ARCHIVE</span> <span className="text-[#E11D48]/60 text-base">✦</span>
    <span>HAIL BANTAI</span> <span className="text-[#E11D48]/60 text-base">✦</span>
    <span>STREET CULTURE</span> <span className="text-[#E11D48]/60 text-base">✦</span>
  </div>
);

export function CinematicFooter({ config = {}, onDownloadApk, latestApkVersion, scroller }) {
  const wrapperRef = useRef(null);
  const footerInnerRef = useRef(null);
  const landscapeRef = useRef(null);

  const cfg = config || {};

  const location = useLocation();

  useEffect(() => {
    // Refresh ScrollTrigger when route changes to recalculate container offsets and trigger scroll bounds
    ScrollTrigger.refresh();
  }, [location.pathname]);

  useEffect(() => {
    const imgEl = landscapeRef.current?.querySelector("img");
    if (!imgEl) return;

    const ctx = gsap.context(() => {
      // Parallax effect on the landscape image
      gsap.to(imgEl, {
        scale: 1.10,           // Pulls back from 1.15 to 1.10 as it reveals to maintain aspect buffer
        y: "-5%",             // Slow upward drift relative to foreground, safely in scale boundaries
        ease: "none",
        scrollTrigger: {
          trigger: wrapperRef.current,
          scroller: scroller || window,
          start: "top bottom",
          end: "bottom top",
          scrub: 1.5,
        },
      });
    }, wrapperRef);

    return () => ctx.revert();
  }, [scroller, cfg.landscapeBgUrl]);

  return (
    <div ref={wrapperRef} className="relative w-full" style={{ height: "100vh" }}>
      <style dangerouslySetInnerHTML={{ __html: STYLES }} />

      {/* Sticky Curtain Drawer Wrapper */}
      <div
        ref={footerInnerRef}
        className="sticky bottom-0 h-screen w-full overflow-hidden flex flex-col justify-between bg-[#050508] text-foreground font-sans antialiased border-t border-white/5"
      >
        {/* PARALLAX LANDSCAPE BACKGROUND */}
        <div
          ref={landscapeRef}
          className="absolute inset-0 z-0 overflow-hidden pointer-events-none"
          aria-hidden="true"
        >
          {cfg.landscapeBgUrl ? (
            <img
              src={cfg.landscapeBgUrl}
              alt=""
              onLoad={() => ScrollTrigger.refresh()}
              className="w-full h-full object-cover object-center will-change-transform"
              style={{ transform: "scale(1.15)" }}
            />
          ) : (
            // Fallback: beautiful dark gradient landscape
            <div
              className="w-full h-full"
              style={{
                background: "linear-gradient(180deg, #09090b 0%, #15060d 40%, #250918 70%, #09090b 100%)"
              }}
            />
          )}

          {/* Three-stop premium gradient mask */}
          <div
            className="absolute inset-0 z-10"
            style={{
              background: "linear-gradient(180deg, rgba(9,9,11,0.95) 0%, rgba(9,9,11,0.4) 40%, rgba(9,9,11,0.5) 75%, rgba(9,9,11,0.98) 100%)"
            }}
          />
        </div>

        {/* Ambient Aurora Glow (Rose tinted for street culture) */}
        <div className="absolute inset-0 z-0 footer-aurora pointer-events-none" aria-hidden="true" />

        {/* FOREGROUND CONTENT WORKSPACE */}
        <div className="relative z-10 w-full h-full flex flex-col justify-between pt-16 pb-8 px-6 max-w-7xl mx-auto">
          
          {/* Top Row: Brand Info */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8 w-full border-b border-white/5 pb-12">
            <div>
              <Link to="/" className="inline-flex items-center gap-3 no-underline group mb-4">
                <div className="w-10 h-10 rounded-full overflow-hidden border border-white/10 group-hover:border-[#E11D48]/40 transition-colors shadow-lg">
                  <img src="/logo.png" alt="" className="w-full h-full object-cover" />
                </div>
                <span className="font-extrabold text-2xl tracking-tighter">
                  <span className="text-[#E11D48]">HAIL</span><span className="text-white">BANTAI</span>
                </span>
              </Link>
              <p className="text-zinc-300 text-sm max-w-md font-light leading-relaxed">
                {cfg.brandDesc || "The culture, the truth, HAIL BANTAI. The official fan portal for Emiway Bantai milestones, community, and verified facts."}
              </p>
            </div>
          </div>

          {/* Middle Section: Infinite Slogan Marquee */}
          <div className="relative w-screen left-1/2 right-1/2 -ml-[50vw] +mr-[50vw] overflow-hidden border-y border-white/5 py-5 bg-black/20 backdrop-blur-[2px] z-20">
            <div className="animate-marquee-wrapper flex whitespace-nowrap">
              <MarqueeItem />
              <MarqueeItem />
              <MarqueeItem />
              <MarqueeItem />
            </div>
          </div>

          {/* Interactive Centered Links Layout */}
          <div className="flex flex-col items-center gap-6 w-full py-8">
            {/* Primary Action (App Download) */}
            <div className="flex flex-wrap justify-center gap-4 w-full">
              <MagneticButton
                as="button"
                onClick={onDownloadApk}
                className="footer-glass-pill px-10 py-5 rounded-full text-white font-bold text-sm md:text-base flex items-center justify-center gap-3 group focus:outline-none focus:ring-2 focus:ring-rose-500/50"
              >
                <AndroidSvgIcon />
                <div className="text-left leading-tight">
                  <div className="text-[9px] uppercase tracking-wider text-neutral-400 font-bold mb-0.5">Android app</div>
                  <div>Download APK{latestApkVersion ? ` v${latestApkVersion}` : ""}</div>
                </div>
              </MagneticButton>
            </div>

            {/* Secondary Links Row (Centered flex wraps) */}
            <div className="flex flex-wrap justify-center gap-3 md:gap-6 w-full mt-2">
              <MagneticButton as={Link} to="/" className="footer-glass-pill px-6 py-3 rounded-full text-muted-foreground font-semibold text-xs md:text-sm hover:text-white flex items-center justify-center">
                Home
              </MagneticButton>
              <MagneticButton as={Link} to="/updates" className="footer-glass-pill px-6 py-3 rounded-full text-muted-foreground font-semibold text-xs md:text-sm hover:text-white flex items-center justify-center">
                Updates
              </MagneticButton>
              <MagneticButton as={Link} to="/privacy" className="footer-glass-pill px-6 py-3 rounded-full text-muted-foreground font-semibold text-xs md:text-sm hover:text-white flex items-center justify-center">
                Privacy Policy
              </MagneticButton>
              
              {/* Dynamic Social Links */}
              {cfg.team?.[0]?.links?.filter(l => l.enabled !== false).map((link, idx) => (
                <MagneticButton
                  key={idx}
                  as="a"
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer-glass-pill px-6 py-3 rounded-full text-muted-foreground font-semibold text-xs md:text-sm hover:text-white flex items-center justify-center capitalize"
                >
                  {link.platform}
                </MagneticButton>
              ))}
              {!cfg.team?.[0]?.links?.length && (
                <MagneticButton
                  as="a"
                  href="https://www.instagram.com/hailbantai.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer-glass-pill px-6 py-3 rounded-full text-muted-foreground font-semibold text-xs md:text-sm hover:text-white flex items-center justify-center"
                >
                  Instagram
                </MagneticButton>
              )}
            </div>
          </div>

          {/* Bottom Bar: Copyright & Crafted Pill */}
          <div className="flex flex-col sm:flex-row justify-between items-center gap-6 border-t border-white/5 pt-8 w-full">
            <div className="text-xs text-neutral-400 tracking-wide font-normal">
              {cfg.copyright?.replace("{year}", new Date().getFullYear().toString()) || `© ${new Date().getFullYear()} HailBantai. All rights reserved.`}
            </div>

            {/* Custom Created Badge (pulsing heart) */}
            <div className="flex items-center gap-4">
              <div className="footer-glass-pill px-5 py-2.5 rounded-full flex items-center gap-2 cursor-default text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                <span>{cfg.builtText || "Built for the culture, by Nakli Public"}</span>
                <span className="animate-footer-heartbeat text-xs text-[#E11D48]" aria-hidden="true">❤</span>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
