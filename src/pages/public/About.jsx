import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Shield, Award, Users, Trophy, ArrowRight, MessageSquare, CheckSquare, Globe, Loader2
} from "lucide-react";
import { databases } from "@/lib/appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey } from "@/lib/queryCache";

const DB = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLL = "homepage_config";
const DOC_ID = "about";

const DEFAULT_ABOUT_CONFIG = {
  theme: "red",
  fontFamily: "Outfit",
  header: {
    title: "About",
    accentText: "HailBantai",
    subtitle: "The definitive community-driven cultural archive and active hub for Emiway Bantai Ki Public.",
    enabled: true
  },
  sections: [
    {
      id: "sec_who",
      type: "text",
      title: "Our Mission & BKP Culture",
      body: "HailBantai was designed and engineered as a central, verified reference point for Emiway Bantai's streaming milestones, chart-topping records, global awards, and philanthropic deeds. The Bantai Ki Public (BKP) community stands as one of the most passionate forces in global Hip Hop, and this platform is built to immortalize that culture.\n\nEvery milestone and historical record indexed on this site is crowdsourced from real fans, vetted with rigorous moderation processes, and archived onto public-facing, search-engine crawlable views to guarantee transparent, permanent access for music critics and the general public alike.",
      enabled: true
    },
    {
      id: "sec_guide",
      type: "text",
      title: "BKP Member Playbook & Guide",
      body: "Getting started on HailBantai is simple but offers deep gamified rewards. By creating a free account, you unlock a personalized BKP Profile Card, initialize your Daily Streak Multiplier, and receive a starting rank of 'Nakli'. To level up:\n\n1. Play Discography Quizzes: Challenge your lyrics comprehension and timeline knowledge to earn raw XP.\n2. Participate in the Culture: Upload fan paintings to the Fan Artworks Gallery, write active comments on the public Fan Wall, and chat in the real-time Chatroom.\n3. Secure Verified Badges: Upload digital ticket stubs or memory proofs from Emiway's historic concerts to earn certified profile badges reviewed by administrators.",
      enabled: true
    },
    {
      id: "sec_modules",
      type: "cards",
      title: "Core Platform Modules",
      cards: [
        { title: "Verified Milestone Proofs", text: "A public, bulletproof database detailing streaming benchmarks, music video view count records, and official awards verified with direct digital sources.", icon: "Shield" },
        { title: "Gamified XP & Leaderboards", text: "Climb the active community leaderboard. Earn XP through quizzes, streak check-ins, and community engagement to level up your card ranks from Nakli to Legend.", icon: "Trophy" },
        { title: "Real-time Live Chatroom", text: "Connect with thousands of BKP fans in our lightning-fast live chatroom featuring automated worker-driven cleanup cycles.", icon: "MessageSquare" },
        { title: "Culture Wall & Galleries", text: "A dedicated creative canvas. Post thoughts on the moderatable Fan Wall or submit graphic designs and illustrations to the Artworks Showcase.", icon: "CheckSquare" }
      ],
      enabled: true
    },
    {
      id: "sec_team",
      type: "team",
      title: "Platform Core Team",
      members: [
        {
          name: "Harsh",
          role: "Platform Lead & Full Stack Architect",
          links: [
            { platform: "github", href: "https://github.com/Harsh-Tayal007", enabled: true },
            { platform: "linkedin", href: "https://www.linkedin.com/in/harsh-tayal-619521247", enabled: true },
            { platform: "instagram", href: "https://www.instagram.com/harshisweeb/", enabled: true },
            { platform: "discord", href: "https://discord.gg/eZcF8eMu", enabled: true }
          ]
        },
        {
          name: "Kuldeep",
          role: "Core Developer & Systems Integrator",
          links: [
            { platform: "github", href: "https://github.com/kuldeepvashisth", enabled: true },
            { platform: "linkedin", href: "https://www.linkedin.com/in/kuldeep-vashisth-974630380", enabled: true }
          ]
        }
      ],
      enabled: true
    },
    {
      id: "sec_cta",
      type: "cta",
      title: "Ready to Join Bantai Ki Public?",
      text: "Claim your official BKP profile card, verify your concert badges, rank up on the global leaderboard, and keep the culture growing!",
      btnText: "Claim Your BKP Card",
      btnHref: "/register",
      enabled: true
    }
  ]
};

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

const discord = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
  </svg>
);

const Twitter = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M23.953 4.57a10 10 0 01-2.825.775 4.958 4.958 0 002.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 00-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 01-2.228-.616v.06a4.923 4.923 0 003.946 4.827 4.996 4.996 0 01-2.212.085 4.936 4.936 0 004.604 3.417 9.867 9.867 0 01-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 007.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0024 4.59z" />
  </svg>
);

const Reddit = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2C6.477 2 2 6.477 2 12c0 5.523 4.477 10 10 10s10-4.477 10-10c0-5.523-4.477-10-10-10zm4.5 9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm-9 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm9 4.5c-.75 1.25-2.5 1.5-4.5 1.5s-3.75-.25-4.5-1.5c-.15-.25 0-.5.25-.65.25-.15.5 0 .65.25.5.75 1.75 1 3.6 1 1.85 0 3.1-.25 3.6-1 .15-.25.4-.3.65-.2.25.15.35.4.15.65z" />
  </svg>
);

// ─── Design tokens ───────────────────────────────────────────────
const T = {
  bg:          "#0e0e10",
  bgCard:      "rgba(255,255,255,0.025)",
  cardBorder:  "rgba(255,255,255,0.06)",
  text:        "#f0f0f0",
  textMuted:   "rgba(255,255,255,0.45)",
};

const THEME_MAP = {
  red: {
    primary: "#E11D48",
    dim: "rgba(225,29,72,0.08)",
    border: "rgba(225,29,72,0.2)"
  },
  gold: {
    primary: "#E8B84B",
    dim: "rgba(232,184,75,0.08)",
    border: "rgba(232,184,75,0.2)"
  },
  blue: {
    primary: "#3B82F6",
    dim: "rgba(59,130,246,0.08)",
    border: "rgba(59,130,246,0.2)"
  },
  emerald: {
    primary: "#10B981",
    dim: "rgba(16,185,129,0.08)",
    border: "rgba(16,185,129,0.2)"
  }
};

const PLATFORM_ICONS = {
  github: Github,
  linkedin: Linkedin,
  instagram: Instagram,
  discord: discord,
  twitter: Twitter,
  reddit: Reddit
};

const ICON_MAP = {
  Shield: Shield,
  Trophy: Trophy,
  MessageSquare: MessageSquare,
  CheckSquare: CheckSquare,
  Award: Award,
  Users: Users
};

export function About() {
  const { data: dbData, loading } = useQuery(
    cacheKey("global", "about_settings"),
    async () => {
      try {
        const doc = await databases.getDocument(DB, COLL, DOC_ID);
        if (doc && doc.config) {
          return JSON.parse(doc.config);
        }
      } catch (err) {
        // Safe database fallback
      }
      return DEFAULT_ABOUT_CONFIG;
    },
    { ttl: 10 * 60 * 1000 }
  );

  const config = dbData || DEFAULT_ABOUT_CONFIG;
  const themeVal = THEME_MAP[config.theme] || THEME_MAP.red;
  const selectedFont = config.fontFamily || "Outfit";

  // Re-scroll container immediately on navigation/reload mount
  useEffect(() => {
    window.scrollTo(0, 0);
    const mainEl = document.querySelector("main");
    if (mainEl) {
      mainEl.scrollTo(0, 0);
    }
  }, []);

  // Inject chosen Google Font dynamically inside the client head
  useEffect(() => {
    if (selectedFont) {
      const fontId = `google-font-${selectedFont.replace(/\s+/g, "-").toLowerCase()}`;
      if (!document.getElementById(fontId)) {
        const link = document.createElement("link");
        link.id = fontId;
        link.rel = "stylesheet";
        const encodedFont = encodeURIComponent(selectedFont);
        link.href = `https://fonts.googleapis.com/css2?family=${encodedFont}:wght@400;500;600;700&display=swap`;
        document.head.appendChild(link);
      }
    }
  }, [selectedFont]);

  const customStyles = `
    .hb-about-container {
      font-family: 'Inter', sans-serif;
    }
    .hb-about-title {
      font-family: '${selectedFont}', sans-serif;
      font-weight: 700;
      color: #fff;
    }
    .hb-about-heading {
      font-family: '${selectedFont}', sans-serif;
      font-weight: 600;
      color: #fff;
    }
    .hb-about-card:hover {
      border-color: ${themeVal.border} !important;
      background: rgba(255,255,255,0.04) !important;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
  `;

  if (loading && !dbData) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "80vh", background: T.bg, gap: "16px" }}>
        <Loader2 style={{ height: "24px", width: "24px", color: themeVal.primary, animation: "spin 1.5s linear infinite" }} />
        <p style={{ fontSize: "12px", color: "rgba(255,255,255,0.45)", fontFamily: "'DM Mono', monospace" }}>Loading about builder...</p>
      </div>
    );
  }

  return (
    <div style={{ background: T.bg, minHeight: "80vh", color: T.text, padding: "60px 24px" }} className="hb-about-container">
      <style>{customStyles}</style>

      <div style={{ maxWidth: "800px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "48px" }}>

        {/* SEO Crawlable Header */}
        {config.header?.enabled !== false && (
          <header style={{ display: "flex", flexDirection: "column", gap: "12px", borderBottom: "1px solid rgba(255,255,255,0.06)", paddingBottom: "24px" }}>
            <h1 className="hb-about-title" style={{ fontSize: "clamp(2rem, 5vw, 3rem)", margin: 0, lineHeight: 1.15 }}>
              {config.header?.title || "About"} <span style={{ color: themeVal.primary }}>{config.header?.accentText || ""}</span>
            </h1>
            <p style={{ margin: 0, fontSize: "16px", color: T.textMuted, lineHeight: "1.6" }}>
              {config.header?.subtitle}
            </p>
          </header>
        )}

        {/* Dynamic Section Mapping */}
        {config.sections?.filter(sec => sec.enabled !== false).map((sec) => {
          if (sec.type === "text") {
            return (
              <section key={sec.id} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <h2 className="hb-about-heading" style={{ fontSize: "20px", margin: 0 }}>
                  {sec.title}
                </h2>
                {sec.body?.split("\n\n").map((para, pIdx) => (
                  <p key={pIdx} style={{ margin: 0, fontSize: "14px", color: T.textMuted, lineHeight: "1.7" }}>
                    {para}
                  </p>
                ))}
              </section>
            );
          }

          if (sec.type === "cards") {
            return (
              <section key={sec.id} style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                <h2 className="hb-about-heading" style={{ fontSize: "20px", margin: 0 }}>
                  {sec.title}
                </h2>
                <div style={{ display: "grid", gap: "16px", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
                  {sec.cards?.map((card, cIdx) => {
                    const CardIcon = ICON_MAP[card.icon] || Shield;
                    return (
                      <div
                        key={cIdx}
                        className="hb-about-card"
                        style={{
                          padding: "20px",
                          background: T.bgCard,
                          border: `1px solid ${T.cardBorder}`,
                          borderRadius: "8px",
                          borderLeft: `3px solid ${themeVal.primary}`,
                          transition: "all 0.2s ease"
                        }}
                      >
                        <CardIcon style={{ height: "20px", width: "20px", color: themeVal.primary, marginBottom: "12px" }} />
                        <h3 style={{ margin: "0 0 8px 0", fontSize: "14px", fontWeight: 600, color: "#fff" }}>{card.title}</h3>
                        <p style={{ margin: 0, fontSize: "12px", color: T.textMuted, lineHeight: "1.6" }}>
                          {card.text}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          }

          if (sec.type === "team") {
            return (
              <section key={sec.id} style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                <h2 className="hb-about-heading" style={{ fontSize: "20px", margin: 0 }}>
                  {sec.title}
                </h2>
                <div style={{ display: "grid", gap: "20px", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
                  {sec.members?.map((member, idx) => (
                    <div key={idx} style={{
                      background: T.bgCard,
                      border: `1px solid ${T.cardBorder}`,
                      borderRadius: "8px",
                      padding: "20px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "12px"
                    }}>
                      <div>
                        <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 600, color: "#fff" }}>{member.name}</h3>
                        <span style={{ fontSize: "12px", color: themeVal.primary, fontWeight: 500 }}>{member.role}</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        {member.links?.filter(l => l.enabled !== false).map((link, lIdx) => {
                          const PlatformIcon = PLATFORM_ICONS[link.platform] || Globe;
                          return (
                            <a
                              key={lIdx}
                              href={link.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={link.platform}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                width: "30px",
                                height: "30px",
                                borderRadius: "6px",
                                background: "rgba(255,255,255,0.03)",
                                border: "1px solid rgba(255,255,255,0.06)",
                                color: "rgba(255,255,255,0.5)",
                                transition: "all 0.15s ease"
                              }}
                              onMouseEnter={e => {
                                e.currentTarget.style.color = themeVal.primary;
                                e.currentTarget.style.background = themeVal.dim;
                                e.currentTarget.style.borderColor = themeVal.border;
                              }}
                              onMouseLeave={e => {
                                e.currentTarget.style.color = "rgba(255,255,255,0.5)";
                                e.currentTarget.style.background = "rgba(255,255,255,0.03)";
                                e.currentTarget.style.borderColor = "rgba(255,255,255,0.06)";
                              }}
                            >
                              <PlatformIcon size={14} />
                            </a>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          if (sec.type === "cta") {
            return (
              <section key={sec.id} style={{
                textAlign: "center",
                padding: "40px 20px",
                background: T.bgCard,
                border: `1px solid ${T.cardBorder}`,
                borderRadius: "8px",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "16px"
              }}>
                <h2 className="hb-about-heading" style={{ fontSize: "22px", margin: 0 }}>
                  {sec.title}
                </h2>
                <p style={{ margin: 0, fontSize: "14px", color: T.textMuted, maxWidth: "420px", lineHeight: "1.6" }}>
                  {sec.text}
                </p>
                <Link
                  to={sec.btnHref || "/"}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    background: themeVal.primary,
                    color: "#fff",
                    textDecoration: "none",
                    padding: "10px 22px",
                    borderRadius: "6px",
                    fontWeight: 600,
                    fontSize: "13px",
                    transition: "opacity 0.15s ease"
                  }}
                  onMouseEnter={e => e.currentTarget.style.opacity = "0.85"}
                  onMouseLeave={e => e.currentTarget.style.opacity = "1"}
                >
                  {sec.btnText} <ArrowRight size={14} />
                </Link>
              </section>
            );
          }

          return null;
        })}

      </div>
    </div>
  );
}
