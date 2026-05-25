// UserProfile.jsx — Barlow Condensed + DM Sans design system
import { useParams, Link } from "react-router-dom";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey } from "@/lib/queryCache";
import { motion } from "framer-motion";
import {
  ShieldAlert, Shield, Award, User, Calendar,
  Loader2, ArrowLeft, Flame, Zap
} from "lucide-react";

const DATABASE_ID = "nakli_bkp_db";
const COLLECTION_ID = "users";

/* ── Font + CSS ─────────────────────────────────────────────── */
const STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;600;700;800;900&family=DM+Sans:wght@400;500;600&display=swap');

  :root {
    --up-red: #D0021B;
    --up-red-dim: rgba(208,2,27,0.1);
    --up-bg: #0c0c0c;
    --up-surface: #151515;
    --up-surface2: #1e1e1e;
    --up-border: #272727;
    --up-text: #f0f0f0;
    --up-muted: #888;
    --up-dim: #444;
    --up-font-display: 'Barlow Condensed', sans-serif;
    --up-font-body: 'DM Sans', sans-serif;
  }
  .up-wrap { font-family: var(--up-font-body); background: var(--up-bg); min-height: 100vh; box-sizing: border-box; }
  .up-wrap * { box-sizing: border-box; }

  /* Card */
  .up-card {
    background: var(--up-surface);
    border: 1px solid var(--up-border);
    border-radius: 12px;
    overflow: hidden;
    max-width: 480px;
    width: 100%;
    position: relative;
  }

  /* Accent bar */
  .up-accent-bar { height: 3px; width: 100%; }

  /* Avatar ring */
  .up-avatar-ring {
    border-radius: 50%;
    padding: 3px;
    display: inline-flex;
  }
  .up-avatar-img {
    width: 96px; height: 96px;
    border-radius: 50%;
    object-fit: cover;
    display: block;
  }
  .up-avatar-placeholder {
    width: 96px; height: 96px;
    border-radius: 50%;
    background: var(--up-surface2);
    display: flex; align-items: center; justify-content: center;
  }

  /* Role badge */
  .up-role-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 12px;
    border-radius: 30px;
    border: 1px solid;
    font-family: var(--up-font-body);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.02em;
  }

  /* Stat card */
  .up-stat {
    flex: 1;
    background: var(--up-surface2);
    border: 1px solid var(--up-border);
    border-radius: 8px;
    padding: 14px 16px;
    text-align: center;
  }
  .up-stat-value {
    font-family: var(--up-font-display);
    font-weight: 800;
    font-size: 26px;
    letter-spacing: 0.03em;
    line-height: 1;
    display: flex; align-items: center; justify-content: center; gap: 6px;
  }
  .up-stat-label {
    font-family: var(--up-font-body);
    font-size: 10px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: var(--up-muted);
    margin-top: 4px;
  }

  /* Divider */
  .up-divider { height: 1px; background: var(--up-border); }

  /* Section label */
  .up-section-label {
    font-family: var(--up-font-body);
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.15em;
    color: var(--up-muted);
    display: flex; align-items: center; gap: 6px;
  }

  /* Bio */
  .up-bio {
    font-family: var(--up-font-body);
    font-size: 13.5px;
    line-height: 1.65;
    color: var(--up-muted);
    border-left: 2px solid var(--up-red);
    padding-left: 14px;
    margin: 0;
    font-style: italic;
  }

  /* Concert badge */
  .up-concert-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 12px;
    background: rgba(208,2,27,0.07);
    border: 1px solid rgba(208,2,27,0.18);
    border-radius: 6px;
    font-family: var(--up-font-body);
    font-size: 11px;
    font-weight: 600;
    color: rgba(208,2,27,0.9);
    transition: border-color 0.15s, background 0.15s;
    cursor: default;
    max-width: 180px;
  }
  .up-concert-badge:hover {
    border-color: rgba(208,2,27,0.4);
    background: rgba(208,2,27,0.12);
  }
  .up-concert-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--up-red); flex-shrink: 0; }

  /* Social button */
  .up-social-btn {
    width: 44px; height: 44px;
    border-radius: 8px;
    border: 1px solid;
    display: flex; align-items: center; justify-content: center;
    text-decoration: none;
    transition: background 0.15s, color 0.15s, border-color 0.15s, transform 0.1s;
  }
  .up-social-btn:hover { transform: translateY(-2px); }
  .up-social-btn-inactive { background: var(--up-surface2); border-color: var(--up-border); color: var(--up-dim); cursor: not-allowed; }

  /* Back btn */
  .up-back-btn {
    display: inline-flex; align-items: center; gap: 6px;
    font-family: var(--up-font-body);
    font-size: 12px; font-weight: 600;
    color: var(--up-muted);
    background: none; border: none; cursor: pointer;
    padding: 6px 8px;
    border-radius: 6px;
    text-decoration: none;
    transition: color 0.15s, background 0.15s;
  }
  .up-back-btn:hover { color: var(--up-text); background: var(--up-surface2); }

  /* Error / loading states */
  .up-error-icon {
    width: 56px; height: 56px;
    border-radius: 12px;
    background: rgba(208,2,27,0.08);
    border: 1px solid rgba(208,2,27,0.2);
    display: flex; align-items: center; justify-content: center;
  }

  @keyframes up-spin { to { transform: rotate(360deg); } }
  .up-spin { animation: up-spin 0.9s linear infinite; }
`;

function injectStyles() {
  if (document.getElementById("up-styles")) return;
  const el = document.createElement("style");
  el.id = "up-styles";
  el.textContent = STYLES;
  document.head.appendChild(el);
}

/* ── Icons ───────────────────────────────────────────────────── */
function InstagramIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="20" x="2" y="2" rx="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><line x1="17.5" x2="17.51" y1="6.5" y2="6.5" /></svg>;
}
function TwitterIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" /></svg>;
}
function DiscordIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 127.14 96.36" fill="currentColor"><path d="M107.7,8.07A105.15,105.15,0,0,0,77.26,0a77.19,77.19,0,0,0-3.3,6.83A96.67,96.67,0,0,0,53.22,6.83,77.19,77.19,0,0,0,49.88,0,105.15,105.15,0,0,0,19.44,8.07C3.66,31.58-1.95,54.65,1,77.53a107.84,107.84,0,0,0,32,16.15,86.39,86.39,0,0,0,6.85-11.11,68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.65-2a75.58,75.58,0,0,0,71,0c.85.68,1.74,1.36,2.65,2a68.28,68.28,0,0,1-10.85,5.18,86.78,86.78,0,0,0,6.85,11.11,107.84,107.84,0,0,0,32-16.15C129.66,48.24,123.63,25.41,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53S36.18,40.36,42.45,40.36,53.83,46,53.83,53,48.72,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.24,60,73.24,53S78.41,40.36,84.69,40.36,96.07,46,96.07,53,91,65.69,84.69,65.69Z" /></svg>;
}
function RedditIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 20 20" fill="currentColor"><path d="M17.16,8.74a2.21,2.21,0,0,0-3.66-1.57,11.89,11.89,0,0,0-5.18-1.63l1.1-3.46,3,1a1.64,1.64,0,1,0,1.63-1.63,1.62,1.62,0,0,0-1.55,1.15l-3.26-1.07a.4.4,0,0,0-.49.25L7.49,6.07A11.9,11.9,0,0,0,2.5,7.17,2.21,2.21,0,0,0,1,10.74c0,.08,0,.16,0,.24a4.91,4.91,0,0,0,2.15,3.9c-.06.27-.1.55-.1.83C3,18.06,6.15,20,10,20s7-1.94,7-4.29c0-.28,0-.56-.1-.83A4.91,4.91,0,0,0,19,11c0-.08,0-.16,0-.24A2.22,2.22,0,0,0,17.16,8.74ZM6.67,11.39A1.33,1.33,0,1,1,8,12.72,1.33,1.33,0,0,1,6.67,11.39Zm7.19,3.78c-1.12,1.12-3.23,1.21-3.86,1.21s-2.74-.09-3.86-1.21a.34.34,0,1,1,.48-.48c.91.91,2.69,1,3.38,1s2.47-.09,3.38-1a.34.34,0,1,1,.48.48Zm-.52-2.45A1.33,1.33,0,1,1,14.67,11.39,1.33,1.33,0,0,1,13.34,12.72Z" /></svg>;
}

/* ── Role config ─────────────────────────────────────────────── */
function getRoleConfig(role) {
  const map = {
    super_admin: { label: "Super Admin", bg: "rgba(208,2,27,0.1)", border: "rgba(208,2,27,0.35)", color: "#ff4455", accentColor: "#D0021B", icon: <ShieldAlert size={11} /> },
    moderator: { label: "Moderator", bg: "rgba(168,85,247,0.1)", border: "rgba(168,85,247,0.35)", color: "#c084fc", accentColor: "#a855f7", icon: <Shield size={11} /> },
    contributor: { label: "Contributor", bg: "rgba(245,158,11,0.1)", border: "rgba(245,158,11,0.35)", color: "#fbbf24", accentColor: "#f59e0b", icon: <Award size={11} /> },
  };
  return map[role] || { label: "BKP Member", bg: "rgba(100,100,100,0.08)", border: "rgba(100,100,100,0.2)", color: "#888", accentColor: "#555", icon: <User size={11} /> };
}

/* ── Social Button ───────────────────────────────────────────── */
function SocialButton({ href, icon: Icon, label, activeBg, activeColor, activeBorder }) {
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label}
        className="up-social-btn"
        style={{ background: activeBg, borderColor: activeBorder, color: activeColor }}
        onMouseEnter={e => { e.currentTarget.style.opacity = "0.8"; }}
        onMouseLeave={e => { e.currentTarget.style.opacity = "1"; }}
      >
        <Icon size={17} />
      </a>
    );
  }
  return (
    <div className="up-social-btn up-social-btn-inactive" aria-label={`${label} (not connected)`}>
      <Icon size={17} />
    </div>
  );
}

/* ── Main ────────────────────────────────────────────────────── */
export function UserProfile() {
  injectStyles();
  const { username } = useParams();

  const { data: profile, loading, error: fetchError } = useQuery(
    cacheKey("profile", username),
    async () => {
      const res = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [Query.equal("username", username.toLowerCase())]);
      if (!res.documents.length) throw new Error("User not found");
      return res.documents[0];
    },
    { ttl: 5 * 60 * 1000, enabled: !!username, deps: [username] }
  );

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

  if (loading) {
    return (
      <div className="up-wrap" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "70vh" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 700, fontSize: 11, letterSpacing: "0.25em", color: "#D0021B", textTransform: "uppercase", marginBottom: 12 }}>Loading Profile</div>
          <Loader2 size={22} color="#D0021B" className="up-spin" style={{ margin: "0 auto", display: "block" }} />
        </div>
      </div>
    );
  }

  if (fetchError || !profile) {
    return (
      <div className="up-wrap" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "70vh", padding: "24px", textAlign: "center" }}>
        <div className="up-error-icon" style={{ margin: "0 auto 20px" }}>
          <ShieldAlert size={24} color="#D0021B" />
        </div>
        <div style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 900, fontSize: 32, letterSpacing: "0.06em", textTransform: "uppercase", color: "#f0f0f0", marginBottom: 8 }}>
          User Not Found
        </div>
        <p style={{ fontFamily: "'DM Sans',sans-serif", fontSize: 13, color: "#888", marginBottom: 24, lineHeight: 1.6, maxWidth: 320 }}>
          The user <strong style={{ color: "#f0f0f0" }}>@{username}</strong> doesn't exist or hasn't set up their profile yet.
        </p>
        <Link to="/" className="up-back-btn">
          <ArrowLeft size={13} /> Back to Home
        </Link>
      </div>
    );
  }

  const roleConfig = getRoleConfig(profile.role);
  const formattedJoin = profile.join_date
    ? new Date(profile.join_date).toLocaleDateString(undefined, { year: "numeric", month: "long" })
    : null;
  const hasSocials = profile.instagram_link || profile.twitter_link || profile.discord_link || profile.reddit_link;

  return (
    <div className="up-wrap" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "40px 16px 80px", position: "relative" }}>
      {/* ambient glow */}
      <div style={{ position: "fixed", top: 0, left: "50%", transform: "translateX(-50%)", width: "600px", height: "300px", background: `radial-gradient(ellipse, ${roleConfig.accentColor}18 0%, transparent 70%)`, pointerEvents: "none", zIndex: 0 }} />

      {/* Back */}
      <div style={{ width: "100%", maxWidth: 480, marginBottom: 12, position: "relative", zIndex: 1 }}>
        <Link to="/" className="up-back-btn">
          <ArrowLeft size={13} /> Back
        </Link>
      </div>

      <motion.div
        className="up-card"
        style={{ position: "relative", zIndex: 1 }}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
      >
        {/* Accent bar */}
        <div className="up-accent-bar" style={{ background: `linear-gradient(90deg, ${roleConfig.accentColor}, ${roleConfig.accentColor}66, transparent)` }} />

        {/* Header */}
        <div style={{ padding: "28px 24px 20px", display: "flex", flexDirection: "column", alignItems: "center", gap: 14, textAlign: "center" }}>
          {/* Avatar */}
          <div className="up-avatar-ring" style={{ background: `${roleConfig.accentColor}30`, border: `2px solid ${roleConfig.accentColor}50` }}>
            {profile.avatar_url
              ? <img src={profile.avatar_url} alt={profile.username} className="up-avatar-img" />
              : <div className="up-avatar-placeholder"><User size={28} color="#444" /></div>}
          </div>

          {/* Name + role */}
          <div>
            <div style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 900, fontSize: "clamp(28px,6vw,38px)", letterSpacing: "0.06em", textTransform: "uppercase", color: "#f0f0f0", lineHeight: 1, marginBottom: 10 }}>
              @{profile.username}
            </div>
            <span className="up-role-badge" style={{ background: roleConfig.bg, borderColor: roleConfig.border, color: roleConfig.color }}>
              {roleConfig.icon} {roleConfig.label}
            </span>
          </div>

          {/* Join date */}
          {formattedJoin && (
            <p style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, color: "#555", fontFamily: "'DM Sans',sans-serif", margin: 0 }}>
              <Calendar size={12} color="#555" /> Joined {formattedJoin}
            </p>
          )}
        </div>

        <div className="up-divider" />

        {/* Stats */}
        <div style={{ padding: "16px 20px", display: "flex", gap: 10 }}>
          <div className="up-stat">
            <div className="up-stat-value" style={{ color: "#D0021B" }}>
              <Zap size={16} color="#D0021B" />
              {(profile.xp ?? 0).toLocaleString()}
            </div>
            <div className="up-stat-label">XP Points</div>
          </div>
          <div className="up-stat">
            <div className="up-stat-value" style={{ color: "#ff7b00" }}>
              <Flame size={16} color="#ff7b00" />
              {profile.streak_days ?? 0}
            </div>
            <div className="up-stat-label">Day Streak</div>
          </div>
        </div>

        {/* Bio */}
        {profile.bio && (
          <>
            <div className="up-divider" />
            <div style={{ padding: "16px 24px" }}>
              <blockquote className="up-bio">"{profile.bio}"</blockquote>
            </div>
          </>
        )}

        {/* Concert Badges */}
        {badges?.length > 0 && (
          <>
            <div className="up-divider" />
            <div style={{ padding: "16px 24px" }}>
              <div className="up-section-label" style={{ marginBottom: 12 }}>
                <Award size={12} color="#D0021B" /> Verified Concert Memories
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {badges.map(badge => (
                  <div key={badge.$id} className="up-concert-badge" title={`Verified: ${badge.show_name}`}>
                    <div className="up-concert-dot" />
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{badge.show_name}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Socials */}
        <div className="up-divider" />
        <div style={{ padding: "16px 24px 24px" }}>
          <div className="up-section-label" style={{ justifyContent: "center", marginBottom: 14 }}>Connect</div>
          <div style={{ display: "flex", justifyContent: "center", gap: 10 }}>
            <SocialButton href={profile.instagram_link} icon={InstagramIcon} label="Instagram" activeBg="rgba(225,48,108,0.1)" activeColor="#e1306c" activeBorder="rgba(225,48,108,0.3)" />
            <SocialButton href={profile.twitter_link} icon={TwitterIcon} label="Twitter" activeBg="rgba(29,161,242,0.1)" activeColor="#1da1f2" activeBorder="rgba(29,161,242,0.3)" />
            <SocialButton href={profile.discord_link} icon={DiscordIcon} label="Discord" activeBg="rgba(88,101,242,0.1)" activeColor="#5865f2" activeBorder="rgba(88,101,242,0.3)" />
            <SocialButton href={profile.reddit_link} icon={RedditIcon} label="Reddit" activeBg="rgba(255,69,0,0.1)" activeColor="#ff4500" activeBorder="rgba(255,69,0,0.3)" />
          </div>
          {!hasSocials && (
            <p style={{ textAlign: "center", fontSize: 11, color: "#444", marginTop: 10, fontFamily: "'DM Sans',sans-serif" }}>No socials connected yet.</p>
          )}
        </div>

        {/* Bottom gradient line */}
        <div style={{ height: 1, background: `linear-gradient(90deg, transparent, ${roleConfig.accentColor}30, transparent)` }} />
      </motion.div>
    </div>
  );
}