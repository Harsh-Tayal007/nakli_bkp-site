import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Query } from "appwrite";
import { databases } from "@/lib/appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey } from "@/lib/queryCache";
import { PageSpinner } from "@/components/ui/PageSpinner";
import { getRank } from "@/lib/xp";
import { motion } from "framer-motion";
import { Trophy, Flame, Users } from "lucide-react";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLLECTION_USERS = import.meta.env.VITE_APPWRITE_COLLECTION_USERS || "users";

/* ─────────────────────────────────────────
   Styles injected once
───────────────────────────────────────── */
const STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;600;700;800;900&family=DM+Sans:wght@400;500;600&display=swap');

  :root {
    --lb-red: #D0021B;
    --lb-red-dim: rgba(208,2,27,0.12);
    --lb-gold: #F5C518;
    --lb-silver: #C0C0C0;
    --lb-bronze: #CD7F32;
    --lb-bg: #0c0c0c;
    --lb-surface: #161616;
    --lb-surface2: #1e1e1e;
    --lb-border: #2a2a2a;
    --lb-text: #f0f0f0;
    --lb-muted: #888;
    --lb-dim: #444;
  }

  .lb-wrap { font-family: 'DM Sans', sans-serif; background: var(--lb-bg); min-height: 100vh; }
  .lb-wrap * { box-sizing: border-box; }

  /* ── Header ── */
  .lb-header {
    text-align: center;
    padding: 48px 24px 36px;
    position: relative;
  }
  .lb-header::after {
    content: '';
    position: absolute;
    bottom: 0; left: 50%; transform: translateX(-50%);
    width: 60px; height: 3px;
    background: var(--lb-red);
    border-radius: 2px;
  }
  .lb-eyebrow {
    font-family: 'Barlow Condensed', sans-serif;
    font-size: 11px; font-weight: 700;
    letter-spacing: 0.3em;
    text-transform: uppercase;
    color: var(--lb-red);
    margin-bottom: 10px;
  }
  .lb-title {
    font-family: 'Barlow Condensed', sans-serif;
    font-size: clamp(32px, 6vw, 52px);
    font-weight: 900;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--lb-text);
    line-height: 1;
    margin: 0 0 12px;
  }
  .lb-title span { color: var(--lb-red); }
  .lb-subtitle {
    font-size: 14px;
    color: var(--lb-muted);
    max-width: 480px;
    margin: 0 auto;
    line-height: 1.6;
  }

  /* ── Podium section ── */
  .lb-podium-section {
    padding: 48px 24px 32px;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    gap: 12px;
    position: relative;
  }

  /* each podium column */
  .lb-podium-col {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0;
    flex: 1;
    max-width: 200px;
    min-width: 0; /* Crucial fix for text truncation & flex shrink */
  }

  .lb-podium-container {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    gap: 10px;
  }

  /* avatar floats above the block */
  .lb-podium-avatar-wrap {
    position: relative;
    margin-bottom: 14px;
    z-index: 2;
  }
  .lb-podium-avatar {
    border-radius: 50%;
    overflow: hidden;
    border-width: 3px;
    border-style: solid;
    display: flex; align-items: center; justify-content: center;
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 900;
    font-size: 22px;
    color: #fff;
    transition: transform 0.2s;
    flex-shrink: 0;
  }
  .lb-podium-avatar:hover { transform: scale(1.06); }
  .lb-podium-avatar.gold { border-color: var(--lb-gold); box-shadow: 0 0 0 3px rgba(245,197,24,0.2), 0 8px 32px rgba(245,197,24,0.25); }
  .lb-podium-avatar.silver { border-color: var(--lb-silver); box-shadow: 0 0 0 3px rgba(192,192,192,0.15), 0 6px 24px rgba(192,192,192,0.15); }
  .lb-podium-avatar.bronze { border-color: var(--lb-bronze); box-shadow: 0 0 0 3px rgba(205,127,50,0.15), 0 6px 20px rgba(205,127,50,0.15); }

  .lb-crown {
    position: absolute;
    top: -18px; left: 50%;
    transform: translateX(-50%);
    font-size: 22px;
    filter: drop-shadow(0 2px 6px rgba(245,197,24,0.5));
    animation: lb-float 2.5s ease-in-out infinite;
  }
  @keyframes lb-float {
    0%, 100% { transform: translateX(-50%) translateY(0); }
    50% { transform: translateX(-50%) translateY(-5px); }
  }

  /* the podium block itself */
  .lb-podium-block {
    width: 100%;
    border-radius: 10px 10px 0 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 16px 12px 20px;
    position: relative;
    overflow: hidden;
  }
  .lb-podium-block::before {
    content: '';
    position: absolute; inset: 0;
    background: linear-gradient(180deg, rgba(255,255,255,0.04) 0%, transparent 100%);
    pointer-events: none;
  }
  .lb-podium-block.gold {
    background: linear-gradient(160deg, #2a2200 0%, #1a1500 100%);
    border: 1px solid rgba(245,197,24,0.3);
    border-bottom: none;
  }
  .lb-podium-block.silver {
    background: linear-gradient(160deg, #222222 0%, #181818 100%);
    border: 1px solid rgba(192,192,192,0.2);
    border-bottom: none;
  }
  .lb-podium-block.bronze {
    background: linear-gradient(160deg, #221808 0%, #171005 100%);
    border: 1px solid rgba(205,127,50,0.2);
    border-bottom: none;
  }

  .lb-podium-rank {
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 900;
    line-height: 1;
    margin-bottom: 12px;
    opacity: 0.18;
  }
  .lb-podium-rank.gold { font-size: 64px; color: var(--lb-gold); }
  .lb-podium-rank.silver { font-size: 52px; color: var(--lb-silver); }
  .lb-podium-rank.bronze { font-size: 44px; color: var(--lb-bronze); }

  .lb-podium-username {
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 700;
    font-size: 15px;
    letter-spacing: 0.04em;
    color: var(--lb-text);
    text-decoration: none;
    transition: color 0.15s;
    text-align: center;
    display: block;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
  }
  .lb-podium-username:hover { color: var(--lb-red); }

  .lb-podium-xp {
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 700;
    font-size: 13px;
    letter-spacing: 0.08em;
    margin-top: 4px;
  }
  .lb-podium-xp.gold { color: var(--lb-gold); }
  .lb-podium-xp.silver { color: var(--lb-silver); }
  .lb-podium-xp.bronze { color: var(--lb-bronze); }

  .lb-podium-rank-label {
    font-size: 10px;
    color: var(--lb-muted);
    margin-top: 2px;
    font-family: 'DM Sans', sans-serif;
  }

  /* medal icons */
  .lb-medal {
    position: absolute;
    top: -12px; left: 50%;
    transform: translateX(-50%);
    width: 24px; height: 24px;
    border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    font-size: 13px;
    font-weight: 900;
    font-family: 'Barlow Condensed', sans-serif;
  }
  .lb-medal.gold { background: var(--lb-gold); color: #000; }
  .lb-medal.silver { background: var(--lb-silver); color: #000; }
  .lb-medal.bronze { background: var(--lb-bronze); color: #fff; }

  /* ── Divider ── */
  .lb-divider {
    height: 1px;
    background: linear-gradient(90deg, transparent, var(--lb-border), transparent);
    margin: 0 24px;
  }

  /* ── List ── */
  .lb-list {
    padding: 24px 16px 60px;
    max-width: 760px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .lb-list-header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 16px;
    margin-bottom: 12px;
  }
  .lb-list-header-title {
    font-family: 'Barlow Condensed', sans-serif;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    color: var(--lb-muted);
  }

  .lb-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 13px 16px;
    background: var(--lb-surface);
    border: 1px solid var(--lb-border);
    border-radius: 8px;
    text-decoration: none;
    transition: border-color 0.15s, background 0.15s, transform 0.12s;
    gap: 12px;
  }
  .lb-row:hover {
    border-color: rgba(208,2,27,0.4);
    background: var(--lb-surface2);
    transform: translateX(2px);
  }

  .lb-row-left { display: flex; align-items: center; gap: 14px; flex: 1; min-width: 0; }

  .lb-row-pos {
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 700;
    font-size: 16px;
    color: var(--lb-dim);
    width: 32px;
    text-align: center;
    flex-shrink: 0;
    letter-spacing: 0.02em;
  }

  .lb-row-avatar {
    width: 42px; height: 42px;
    border-radius: 50%;
    overflow: hidden;
    border: 1.5px solid var(--lb-border);
    flex-shrink: 0;
    display: flex; align-items: center; justify-content: center;
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 800;
    font-size: 16px;
    color: #fff;
    transition: border-color 0.15s;
  }
  .lb-row:hover .lb-row-avatar { border-color: rgba(208,2,27,0.4); }

  .lb-row-info { min-width: 0; flex: 1; }
  .lb-row-name {
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 700;
    font-size: 16px;
    letter-spacing: 0.02em;
    color: var(--lb-text);
    text-decoration: none;
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    transition: color 0.15s;
  }
  .lb-row:hover .lb-row-name { color: var(--lb-red); }
  .lb-row-rank-label { font-size: 11px; color: var(--lb-muted); margin-top: 1px; font-family: 'DM Sans', sans-serif; }

  .lb-row-right { text-align: right; flex-shrink: 0; }
  .lb-row-xp {
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 800;
    font-size: 20px;
    color: var(--lb-text);
    letter-spacing: 0.02em;
    line-height: 1;
  }
  .lb-row-xp span {
    font-size: 10px;
    font-weight: 600;
    color: var(--lb-dim);
    letter-spacing: 0.15em;
    text-transform: uppercase;
    font-family: 'DM Sans', sans-serif;
    margin-left: 3px;
  }
  .lb-row-streak {
    font-size: 11px;
    color: #ff7b00;
    margin-top: 3px;
    font-family: 'DM Sans', sans-serif;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 3px;
  }

  /* empty */
  .lb-empty {
    text-align: center;
    padding: 64px 24px;
    color: var(--lb-muted);
    font-family: 'DM Sans', sans-serif;
    font-size: 14px;
  }

  /* error */
  .lb-error {
    min-height: 60vh;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--lb-red);
    font-family: 'DM Sans', sans-serif;
    font-size: 14px;
  }

  @keyframes lb-spin { to { transform: rotate(360deg); } }

  @media (max-width: 480px) {
    .lb-podium-container {
      gap: 6px;
    }
    .lb-podium-col {
      max-width: 110px;
    }
    .lb-podium-avatar.gold {
      width: 60px !important;
      height: 60px !important;
      font-size: 18px !important;
    }
    .lb-podium-avatar.silver {
      width: 50px !important;
      height: 50px !important;
      font-size: 15px !important;
    }
    .lb-podium-avatar.bronze {
      width: 44px !important;
      height: 44px !important;
      font-size: 13px !important;
    }
    .lb-podium-avatar img,
    .lb-podium-avatar div {
      width: 100% !important;
      height: 100% !important;
      font-size: inherit !important;
    }
    .lb-podium-block {
      padding: 12px 6px 14px;
    }
    .lb-podium-block.gold {
      min-height: 120px !important;
    }
    .lb-podium-block.silver {
      min-height: 90px !important;
    }
    .lb-podium-block.bronze {
      min-height: 70px !important;
    }
    .lb-podium-rank.gold { font-size: 40px; margin-bottom: 4px; }
    .lb-podium-rank.silver { font-size: 32px; margin-bottom: 4px; }
    .lb-podium-rank.bronze { font-size: 28px; margin-bottom: 4px; }
    .lb-podium-username {
      font-size: 12px;
    }
    .lb-podium-xp {
      font-size: 11px;
    }
    .lb-podium-rank-label {
      font-size: 9px;
    }
  }
`;

function injectStyles() {
  if (document.getElementById("lb-styles")) return;
  const el = document.createElement("style");
  el.id = "lb-styles";
  el.textContent = STYLES;
  document.head.appendChild(el);
}

/* ─────────────────────────────────────────
   Rank color helper (high contrast)
───────────────────────────────────────── */
function getRankColor(color) {
  const map = {
    gray: "#888888",
    blue: "#38bdf8", // Vibrant sky-blue for clear legibility on black theme
    purple: "#c084fc",
    amber: "#fbbf24",
    red: "#f87171",
  };
  return map[color] || color;
}

/* ─────────────────────────────────────────
   Avatar helper (podium + row)
───────────────────────────────────────── */
function Avatar({ user, size, className, style }) {
  const letter = (user.username || user.name || "?").charAt(0).toUpperCase();
  const colors = ["#D0021B", "#8B0000", "#5c0011"];
  const bg = colors[letter.charCodeAt(0) % colors.length];
  if (user.avatar_url) {
    return <img src={user.avatar_url} alt={user.username} style={{ width: size, height: size, objectFit: "cover", display: "block", ...style }} className={className} />;
  }
  return (
    <div style={{ width: size, height: size, background: bg, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 900, fontSize: size * 0.38, color: "#fff", flexShrink: 0, ...style }} className={className}>
      {letter}
    </div>
  );
}

/* ─────────────────────────────────────────
   Podium entry
───────────────────────────────────────── */
function PodiumEntry({ user, place, heightPx }) {
  if (!user) return <div style={{ flex: 1, maxWidth: 200 }} />;
  const rank = getRank(user.xp || 0);
  const meta = {
    1: { cls: "gold", avatarSize: 76, medal: "👑", float: true },
    2: { cls: "silver", avatarSize: 64, medal: "🥈", float: false },
    3: { cls: "bronze", avatarSize: 56, medal: "🥉", float: false },
  }[place];

  return (
    <motion.div
      className="lb-podium-col"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: place === 1 ? 0 : place * 0.12, duration: 0.5, type: "spring", stiffness: 120 }}
      style={{ alignSelf: "flex-end" }}
    >
      {/* Floating avatar */}
      <div className="lb-podium-avatar-wrap">
        {place === 1 && <div className="lb-crown">👑</div>}
        <Link to={`/profile/${user.username}`}>
          <div className={`lb-podium-avatar ${meta.cls}`} style={{ width: meta.avatarSize, height: meta.avatarSize }}>
            <Avatar user={user} size={meta.avatarSize} />
          </div>
        </Link>
      </div>

      {/* Podium block */}
      <div className={`lb-podium-block ${meta.cls}`} style={{ minHeight: heightPx, width: "100%" }}>
        <div className={`lb-podium-rank ${meta.cls}`}>{place}</div>
        <Link to={`/profile/${user.username}`} className="lb-podium-username" title={user.username || user.name}>
          {user.username || user.name}
        </Link>
        <div className={`lb-podium-xp ${meta.cls}`}>{(user.xp || 0).toLocaleString()} XP</div>
        <div className="lb-podium-rank-label" style={{ color: getRankColor(rank.color) }}>{rank.label}</div>
        {user.streak_days > 1 && (
          <div style={{ fontSize: 10, color: "#ff7b00", marginTop: 4, fontFamily: "'DM Sans',sans-serif" }}>🔥 {user.streak_days}d streak</div>
        )}
      </div>
    </motion.div>
  );
}

/* ─────────────────────────────────────────
   Main Leaderboard
───────────────────────────────────────── */
export function Leaderboard() {
  useEffect(() => { injectStyles(); }, []);

  const { data, loading, error } = useQuery(
    cacheKey("leaderboard", "users"),
    async () => {
      const response = await databases.listDocuments(DATABASE_ID, COLLECTION_USERS, [Query.orderDesc("xp"), Query.limit(100)]);
      return response.documents;
    },
    { ttl: 2 * 60 * 1000 }
  );

  const users = data ?? [];

  if (loading) return <PageSpinner />;

  if (error) return (
    <div className="lb-error lb-wrap">
      <p>Failed to load leaderboard. Please try again.</p>
    </div>
  );

  const top3 = users.slice(0, 3);
  const rest = users.slice(3);

  return (
    <div className="lb-wrap">
      {/* Header */}
      <motion.div className="lb-header" initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <div className="lb-eyebrow">Community Rankings</div>
        <h1 className="lb-title">BKP <span>Leaderboard</span></h1>
        <p className="lb-subtitle">The most active and dedicated members of the BKP community. Earn XP by logging in daily, playing quizzes, and contributing!</p>
      </motion.div>

      {/* ── Podium ── */}
      {top3.length > 0 && (
        <div style={{ padding: "40px 16px 0", maxWidth: 700, margin: "0 auto" }}>
          <div style={{
            fontFamily: "'Barlow Condensed', sans-serif",
            fontSize: 11, fontWeight: 700, letterSpacing: "0.25em",
            textTransform: "uppercase", color: "var(--lb-muted)",
            textAlign: "center", marginBottom: 32,
            display: "flex", alignItems: "center", justifyContent: "center", gap: 10
          }}>
            <Trophy size={13} color="var(--lb-gold)" />
            Top Performers
            <Trophy size={13} color="var(--lb-gold)" />
          </div>

          {/* Podium: 2 — 1 — 3, with 1st tallest */}
          <div className="lb-podium-container">
            <PodiumEntry user={top3[1]} place={2} heightPx={110} />
            <PodiumEntry user={top3[0]} place={1} heightPx={160} />
            <PodiumEntry user={top3[2]} place={3} heightPx={80} />
          </div>

          {/* Podium base */}
          <div style={{
            height: 6,
            background: "linear-gradient(90deg, var(--lb-surface), var(--lb-surface2), var(--lb-surface))",
            borderRadius: "0 0 4px 4px",
            border: "1px solid var(--lb-border)",
            borderTop: "none",
            maxWidth: 640,
            margin: "0 auto",
          }} />
        </div>
      )}

      {/* Divider */}
      <div style={{ height: 1, background: "linear-gradient(90deg, transparent, var(--lb-border), transparent)", margin: "40px 24px 0" }} />

      {/* ── Rest of the list ── */}
      <div className="lb-list">
        {rest.length > 0 && (
          <div className="lb-list-header">
            <Users size={13} color="var(--lb-muted)" />
            <span className="lb-list-header-title">All Rankings</span>
          </div>
        )}

        {rest.map((user, idx) => {
          const rank = getRank(user.xp || 0);
          const pos = idx + 4;
          return (
            <motion.div
              key={user.$id}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 + idx * 0.03, duration: 0.3 }}
            >
              <Link to={`/profile/${user.username}`} className="lb-row" style={{ display: "flex" }}>
                <div className="lb-row-left">
                  <div className="lb-row-pos">#{pos}</div>
                  <div className="lb-row-avatar">
                    <Avatar user={user} size={42} />
                  </div>
                  <div className="lb-row-info">
                    <span className="lb-row-name">{user.username || user.name}</span>
                    <div className="lb-row-rank-label" style={{ color: getRankColor(rank.color) }}>{rank.label}</div>
                  </div>
                </div>
                <div className="lb-row-right">
                  <div className="lb-row-xp">{(user.xp || 0).toLocaleString()}<span>XP</span></div>
                  {user.streak_days > 1 && (
                    <div className="lb-row-streak">
                      <Flame size={10} />
                      {user.streak_days} day streak
                    </div>
                  )}
                </div>
              </Link>
            </motion.div>
          );
        })}

        {users.length === 0 && (
          <div className="lb-empty">
            <Trophy size={32} color="var(--lb-dim)" style={{ margin: "0 auto 12px", display: "block" }} />
            No users on the leaderboard yet.
          </div>
        )}
      </div>
    </div>
  );
}