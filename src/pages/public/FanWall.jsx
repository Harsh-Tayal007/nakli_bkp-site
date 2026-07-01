// FanWall.jsx — Barlow Condensed + DM Sans | smooth hover-only reactions
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import { client, databases, ID } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey, clearCache, getOrFetch } from "@/lib/queryCache";
import { useAuthStore } from "@/store/useAuthStore";
import { useToast } from "@/context/ToastContext";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send, MessageSquare, Loader2, CheckCircle2, User,
  AlertCircle, Smile, Plus, X, ChevronLeft, Sparkles, Clock
} from "lucide-react";

const DB = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const POSTS = "fan_wall_posts";

/* ── Emoji helpers ───────────────────────────────────────────── */
const DEFAULT_QUICK_EMOJIS = ["❤️", "🔥", "😂", "😮", "💯"];

function getQuickEmojis() {
  try {
    const freq = JSON.parse(localStorage.getItem("bkp_emoji_freq") || "{}");
    const sorted = Object.entries(freq).sort((a, b) => b[1] - a[1]).map(e => e[0]);
    const list = [...sorted];
    for (const def of DEFAULT_QUICK_EMOJIS) { if (list.length >= 5) break; if (!list.includes(def)) list.push(def); }
    return list.slice(0, 5);
  } catch { return DEFAULT_QUICK_EMOJIS; }
}

function trackEmojiUsage(emoji) {
  try {
    const freq = JSON.parse(localStorage.getItem("bkp_emoji_freq") || "{}");
    freq[emoji] = (freq[emoji] || 0) + 1;
    localStorage.setItem("bkp_emoji_freq", JSON.stringify(freq));
  } catch { }
}

const EMOJI_KEYWORDS = {
  "❤️": "heart love red", "🧡": "heart orange", "💛": "heart yellow", "💚": "heart green", "💙": "heart blue", "💜": "heart purple",
  "👍": "thumbs up ok yes", "👎": "thumbs down no", "👏": "clap celebrate", "😂": "laugh lol fun",
  "🤣": "rofl laugh", "😀": "smile happy", "🔥": "fire hot lit flame", "✨": "sparkle shine", "🌟": "star gold",
  "💯": "100 perfect real", "💀": "dead skull lol", "😮": "wow shock", "😢": "sad cry", "😡": "angry mad",
  "🙏": "pray respect thank", "🎉": "party celebrate", "👀": "eyes look see",
};

const CATEGORIZED_EMOJIS = [
  { name: "Smileys", emojis: ["😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "😊", "😇", "🙂", "😉", "😌", "😍", "🥰", "😘", "😋", "😛", "😜", "🤪", "🤨", "🧐", "🤓", "😎", "🤩", "🥳", "😏", "😒", "😞", "😟", "😕", "😣", "😫", "😩", "🥺", "😢", "😭", "😤", "😠", "😡", "🤬", "🤯", "😳", "😱", "😨", "😰", "🤗", "🤔", "😶", "😐", "😑", "😬", "🙄", "😯", "😮", "😴", "🤤", "😵", "🥴", "🤢", "🤮", "🤧", "😷"] },
  { name: "Hearts & Hands", emojis: ["❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍", "💔", "❣️", "💕", "💞", "💓", "💗", "💖", "💘", "💝", "🤝", "👍", "👎", "👊", "✊", "🤞", "🤟", "🤘", "👌", "👈", "👉", "👆", "👇", "✋", "🖐️", "🖖", "👋", "✍️", "👏", "🙌", "🙏"] },
  { name: "Fire & Life", emojis: ["🔥", "✨", "🌟", "⚡", "💥", "💯", "🎉", "👑", "💀", "👻", "💩", "👀", "🧠", "❤️‍🔥"] },
  { name: "Animals", emojis: ["🐶", "🐱", "🐭", "🐰", "🦊", "🐻", "🐼", "🐨", "🐯", "🦁", "🐮", "🐷", "🐸", "🐵", "🐔", "🐧", "🐦", "🦆", "🦅", "🦉", "🐺", "🦄", "🐝", "🦋", "🐢", "🐍", "🐙", "🐠", "🐬", "🐳", "🦈"] },
  { name: "Activities", emojis: ["⚽", "🏀", "🏈", "⚾", "🎾", "🏐", "🎱", "🏓", "⛳", "🎣", "🥋", "🥊", "🧗", "🚴", "🏋️", "🏊", "🧘"] },
];

/* ── Styles ─────────────────────────────────────────────────── */
const STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;600;700;800;900&family=DM+Sans:wght@400;500;600&display=swap');

  :root {
    --fw-red: #D0021B;
    --fw-bg: #0c0c0c;
    --fw-surface: #151515;
    --fw-surface2: #1c1c1c;
    --fw-border: #272727;
    --fw-border-hover: #3a3a3a;
    --fw-text: #f0f0f0;
    --fw-muted: #777;
    --fw-dim: #3a3a3a;
    --fw-font-display: 'Barlow Condensed', sans-serif;
    --fw-font-body: 'DM Sans', sans-serif;
    --fw-radius: 8px;
  }

  .fw-wrap { font-family: var(--fw-font-body); background: var(--fw-bg); min-height: 100vh; }
  .fw-wrap * { box-sizing: border-box; }

  /* Header */
  .fw-page-title {
    font-family: var(--fw-font-display);
    font-weight: 900; font-size: clamp(30px,5vw,48px);
    letter-spacing: 0.06em; text-transform: uppercase;
    color: var(--fw-text); line-height: 1; margin: 0;
  }
  .fw-eyebrow {
    font-family: var(--fw-font-display);
    font-size: 10px; font-weight: 700;
    letter-spacing: 0.3em; text-transform: uppercase;
    color: var(--fw-red);
  }

  /* Post card */
  .fw-post {
    background: var(--fw-surface);
    border: 1px solid var(--fw-border);
    border-radius: var(--fw-radius);
    padding: 18px 18px 14px;
    display: flex; flex-direction: column; gap: 12px;
    transition: border-color 0.18s;
  }
  .fw-post:hover { border-color: var(--fw-border-hover); }
  .fw-post-pinned {
    border-color: rgba(245,158,11,0.3) !important;
    background: linear-gradient(160deg, #151515 0%, #1a1500 100%);
  }
  .fw-pin-label {
    display: inline-flex; align-items: center; gap: 5px;
    font-family: var(--fw-font-display);
    font-size: 9px; font-weight: 700;
    letter-spacing: 0.2em; text-transform: uppercase;
    color: #f59e0b;
    background: rgba(245,158,11,0.08);
    border: 1px solid rgba(245,158,11,0.2);
    border-radius: 30px; padding: 2px 8px;
  }

  /* Avatar */
  .fw-avatar {
    width: 36px; height: 36px; border-radius: 50%;
    overflow: hidden; border: 1px solid var(--fw-border);
    flex-shrink: 0; background: var(--fw-surface2);
    display: flex; align-items: center; justify-content: center;
  }

  /* Username */
  .fw-username {
    font-family: var(--fw-font-display);
    font-weight: 700; font-size: 14px;
    letter-spacing: 0.03em;
    color: var(--fw-text); text-decoration: none;
    transition: color 0.15s;
  }
  .fw-username:hover { color: var(--fw-red); }

  /* Message */
  .fw-message {
    font-family: var(--fw-font-body);
    font-size: 13.5px; font-weight: 500;
    line-height: 1.65; color: #ccc;
    word-break: break-word;
  }

  /* Reaction pill — NO permanent animations */
  .fw-reaction {
    display: inline-flex; align-items: center; gap: 5px;
    padding: 5px 11px;
    background: var(--fw-surface2);
    border: 1px solid var(--fw-border);
    border-radius: 30px;
    font-family: var(--fw-font-body);
    font-size: 12px; font-weight: 600;
    color: var(--fw-muted);
    cursor: pointer;
    transition: border-color 0.15s, background 0.15s, color 0.15s, transform 0.12s;
    user-select: none;
  }
  .fw-reaction:hover {
    border-color: rgba(208,2,27,0.4);
    background: rgba(208,2,27,0.06);
    color: var(--fw-text);
    transform: translateY(-1px);
  }
  .fw-reaction:active { transform: scale(0.95); }
  .fw-reaction-active {
    background: rgba(208,2,27,0.1) !important;
    border-color: rgba(208,2,27,0.4) !important;
    color: #ff4455 !important;
  }

  /* Smiley button */
  .fw-react-btn {
    width: 32px; height: 32px; border-radius: 50%;
    background: var(--fw-surface2);
    border: 1px solid var(--fw-border);
    display: flex; align-items: center; justify-content: center;
    cursor: pointer; color: var(--fw-muted);
    transition: border-color 0.15s, color 0.15s, background 0.15s, transform 0.12s;
  }
  .fw-react-btn:hover { border-color: rgba(208,2,27,0.4); color: var(--fw-text); transform: scale(1.1); }
  .fw-react-btn-active { border-color: rgba(208,2,27,0.4) !important; color: var(--fw-red) !important; background: rgba(208,2,27,0.08) !important; }

  /* Quick reaction bar */
  .fw-reaction-bar {
    display: flex; align-items: center; gap: 3px;
    background: #111;
    border: 1px solid #2a2a2a;
    border-radius: 30px;
    padding: 5px 8px;
    box-shadow: 0 8px 28px rgba(0,0,0,0.6);
  }

  /* Emoji button in bar */
  .fw-emoji-btn {
    width: 32px; height: 32px;
    border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    font-size: 17px;
    cursor: pointer; background: none; border: none;
    transition: background 0.12s, transform 0.12s;
    user-select: none;
  }
  .fw-emoji-btn:hover { background: rgba(255,255,255,0.08); transform: scale(1.25) translateY(-2px); }
  .fw-emoji-btn:active { transform: scale(0.95); }
  .fw-emoji-btn-reacted {
    background: rgba(208,2,27,0.2) !important;
    outline: 2px solid rgba(208,2,27,0.5);
    outline-offset: 1px;
  }

  /* Plus button in bar */
  .fw-plus-btn {
    width: 26px; height: 26px;
    border-radius: 50%;
    background: var(--fw-surface2);
    border: 1px solid var(--fw-border);
    display: flex; align-items: center; justify-content: center;
    cursor: pointer; color: var(--fw-muted);
    transition: border-color 0.15s, color 0.15s, background 0.15s;
    margin-left: 2px;
  }
  .fw-plus-btn:hover { background: var(--fw-dim); border-color: var(--fw-border-hover); color: var(--fw-text); }

  /* Emoji picker panel */
  .fw-picker {
    background: #111;
    border: 1px solid #2a2a2a;
    border-radius: 12px;
    box-shadow: 0 12px 40px rgba(0,0,0,0.7);
    width: 240px;
    display: flex; flex-direction: column;
    overflow: hidden;
  }
  .fw-picker-search {
    background: var(--fw-surface2);
    border: 1px solid var(--fw-border);
    border-radius: 5px;
    color: var(--fw-text);
    font-family: var(--fw-font-body);
    font-size: 12px;
    padding: 6px 10px;
    outline: none;
    flex: 1;
    transition: border-color 0.15s;
  }
  .fw-picker-search:focus { border-color: var(--fw-red); }
  .fw-picker-search::placeholder { color: var(--fw-dim); }
  .fw-cat-label {
    font-family: var(--fw-font-display);
    font-size: 8px; font-weight: 700;
    letter-spacing: 0.2em; text-transform: uppercase;
    color: var(--fw-dim);
    margin-bottom: 4px;
  }
  .fw-picker-emoji {
    width: 30px; height: 30px;
    border-radius: 6px;
    display: flex; align-items: center; justify-content: center;
    font-size: 15px; cursor: pointer;
    background: none; border: none;
    transition: background 0.12s, transform 0.12s;
    user-select: none;
  }
  .fw-picker-emoji:hover { background: rgba(255,255,255,0.07); transform: scale(1.18); }
  .fw-picker-emoji-reacted { background: rgba(208,2,27,0.18) !important; outline: 1px solid rgba(208,2,27,0.4); }

  /* Compose area (Premium iOS Glassmorphic Pill) */
  .fw-compose-bar {
    background: rgba(20, 20, 20, 0.82);
    backdrop-filter: blur(24px) saturate(200%);
    -webkit-backdrop-filter: blur(24px) saturate(200%);
    border: 1.5px solid rgba(208, 2, 27, 0.22);
    border-radius: 24px;
    padding: 12px 22px;
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.85), 
                inset 0 1px 0 rgba(255, 255, 255, 0.05),
                0 0 30px rgba(208, 2, 27, 0.06);
    transition: all 0.3s ease;
  }
  @media (max-width: 580px) {
    .fw-compose-bar {
      padding: 10px 14px;
      border-radius: 18px;
      border-width: 1px;
    }
  }
  .fw-compose-input {
    flex: 1;
    background: var(--fw-surface2);
    border: 1px solid var(--fw-border);
    border-radius: 6px;
    color: var(--fw-text);
    font-family: var(--fw-font-body);
    font-size: 13.5px;
    padding: 10px 14px;
    outline: none;
    min-width: 0;
    transition: border-color 0.15s, box-shadow 0.15s;
  }
  .fw-compose-input:focus { border-color: var(--fw-red); box-shadow: 0 0 0 3px rgba(208,2,27,0.08); }
  .fw-compose-input::placeholder { color: var(--fw-dim); }

  .fw-send-btn {
    width: 42px; height: 42px; border-radius: 6px;
    background: var(--fw-red); border: none;
    display: flex; align-items: center; justify-content: center;
    cursor: pointer; flex-shrink: 0;
    transition: background 0.15s, transform 0.1s;
  }
  .fw-send-btn:hover { background: #aa0015; }
  .fw-send-btn:active { transform: scale(0.95); }
  .fw-send-btn:disabled { opacity: 0.4; cursor: not-allowed; }

  /* Divider */
  .fw-divider { height: 1px; background: var(--fw-border); }

  @keyframes fw-spin { to { transform: rotate(360deg); } }
  .fw-spin { animation: fw-spin 0.9s linear infinite; }

  /* Scrollbar */
  .fw-scroll::-webkit-scrollbar { width: 3px; }
  .fw-scroll::-webkit-scrollbar-track { background: transparent; }
  .fw-scroll::-webkit-scrollbar-thumb { background: var(--fw-border); border-radius: 3px; }
`;

function injectStyles() {
  if (document.getElementById("fw-styles")) return;
  const el = document.createElement("style");
  el.id = "fw-styles";
  el.textContent = STYLES;
  document.head.appendChild(el);
}

function fmtCount(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K";
  return String(n);
}

/* ── Reaction Popover ────────────────────────────────────────── */
function ReactionPopover({ postId, postReactions, userId, onReact, onClose }) {
  const [view, setView] = useState("bar");
  const [query, setQuery] = useState("");
  const ref = useRef(null);

  const quickEmojis = getQuickEmojis();

  // Close on outside click
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  const myReacted = postReactions.find(r => r.user_id === userId)?.emoji;

  const handlePick = (emoji) => {
    trackEmojiUsage(emoji);
    onReact(postId, emoji);
    onClose();
  };

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, scale: 0.92, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.92, y: 6 }}
      transition={{ type: "spring", stiffness: 500, damping: 32 }}
      style={{ position: "absolute", bottom: "calc(100% + 8px)", left: 0, zIndex: 50 }}
    >
      {view === "bar" ? (
        <div className="fw-reaction-bar">
          {quickEmojis.map(emoji => (
            <button key={emoji} className={`fw-emoji-btn ${myReacted === emoji ? "fw-emoji-btn-reacted" : ""}`}
              onClick={() => handlePick(emoji)}>
              {emoji}
            </button>
          ))}
          <button className="fw-plus-btn" onClick={() => setView("picker")} title="More emojis">
            <Plus size={13} />
          </button>
        </div>
      ) : (
        <div className="fw-picker" style={{ maxHeight: 220 }}>
          {/* Search row */}
          <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 10px", borderBottom: "1px solid #222" }}>
            <button onClick={() => { setView("bar"); setQuery(""); }}
              style={{ width: 24, height: 24, borderRadius: 5, border: "1px solid #333", background: "none", color: "#888", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <ChevronLeft size={13} />
            </button>
            <input
              className="fw-picker-search"
              autoFocus
              placeholder="Search emojis..."
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
            {query && (
              <button onClick={() => setQuery("")} style={{ background: "none", border: "none", color: "#555", cursor: "pointer", padding: 0 }}>
                <X size={12} />
              </button>
            )}
          </div>
          {/* Grid */}
          <div className="fw-scroll" style={{ flex: 1, overflowY: "auto", padding: "8px 10px", display: "flex", flexDirection: "column", gap: 8 }}>
            {(() => {
              const q = query.trim().toLowerCase();
              let total = 0;
              const rows = CATEGORIZED_EMOJIS.map(cat => {
                const filtered = cat.emojis.filter(e => !q || e.includes(q) || (EMOJI_KEYWORDS[e] || "").includes(q));
                if (!filtered.length) return null;
                total += filtered.length;
                return (
                  <div key={cat.name}>
                    <div className="fw-cat-label">{cat.name}</div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(6,1fr)", gap: 2 }}>
                      {filtered.map(emoji => (
                        <button key={emoji} className={`fw-picker-emoji ${myReacted === emoji ? "fw-picker-emoji-reacted" : ""}`}
                          onClick={() => handlePick(emoji)}>{emoji}</button>
                      ))}
                    </div>
                  </div>
                );
              });
              return total === 0
                ? <p style={{ textAlign: "center", fontSize: 11, color: "#555", padding: "16px 0" }}>No results.</p>
                : rows;
            })()}
          </div>
        </div>
      )}
    </motion.div>
  );
}

/* ── Main ────────────────────────────────────────────────────── */
export function FanWall() {
  // Inject styles once on mount
  useEffect(() => { injectStyles(); }, []);

  const { user, profile } = useAuthStore();
  const navigate = useNavigate();
  const { showSuccess, showError } = useToast();

  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [reactionsMap, setReactionsMap] = useState({});
  const [activeReactPostId, setActiveReactPostId] = useState(null);

  const { data: postsRaw, loading } = useQuery(
    cacheKey("fanwall", "posts"),
    async () => {
      const res = await databases.listDocuments(DB, POSTS, [
        Query.equal("is_approved", true),
        Query.orderDesc("created_at"),
        Query.limit(100),
      ]);
      return res.documents;
    },
    { ttl: 2 * 60 * 1000 }
  );

  // Fetch reactions once on mount; realtime subscription handles live updates
  useEffect(() => {
    (async () => {
      try {
        const res = await getOrFetch(
          cacheKey("fanwall", "reactions"),
          () => databases.listDocuments(DB, "fan_wall_reactions", [Query.limit(1000)]),
          2 * 60 * 1000
        );
        const map = {};
        res.documents.forEach(doc => {
          if (!map[doc.post_id]) map[doc.post_id] = [];
          map[doc.post_id].push(doc);
        });
        setReactionsMap(map);
      } catch (err) { console.error(err); }
    })();
  }, []); // ← mount only; realtime keeps it fresh

  // Realtime reactions
  useEffect(() => {
    const unsub = client.subscribe(
      `databases.${DB}.collections.fan_wall_reactions.documents`,
      ({ events, payload }) => {
        if (!events?.length) return;
        clearCache("fanwall::reactions");
        if (events.some(e => e.endsWith(".create"))) {
          setReactionsMap(prev => {
            const existing = prev[payload.post_id] || [];
            if (existing.some(r => r.$id === payload.$id)) return prev;
            return { ...prev, [payload.post_id]: [...existing, payload] };
          });
        } else if (events.some(e => e.endsWith(".delete"))) {
          setReactionsMap(prev => ({
            ...prev,
            [payload.post_id]: (prev[payload.post_id] || []).filter(r => r.$id !== payload.$id),
          }));
        } else if (events.some(e => e.endsWith(".update"))) {
          setReactionsMap(prev => ({
            ...prev,
            [payload.post_id]: (prev[payload.post_id] || []).map(r => r.$id === payload.$id ? payload : r),
          }));
        }
      }
    );
    return () => unsub();
  }, []);

  // Memoize sorted posts — avoids spread+sort on every render
  const posts = useMemo(() => {
    const arr = [...(postsRaw ?? [])].sort((a, b) => {
      if (a.is_pinned && !b.is_pinned) return -1;
      if (!a.is_pinned && b.is_pinned) return 1;
      return new Date(b.created_at) - new Date(a.created_at);
    });
    return arr;
  }, [postsRaw]);

  const handlePostSubmit = useCallback(async (e) => {
    e.preventDefault();
    if (!user) { navigate("/login"); return; }
    const trimmed = message.trim();
    if (!trimmed || trimmed.length > 150) { showError("Message exceeds 150 characters."); return; }
    setSubmitting(true);
    try {
      await databases.createDocument(DB, POSTS, ID.unique(), {
        user_id: user.$id,
        username: profile?.username || user.name,
        avatar_url: profile?.avatar_url || "",
        message: trimmed,
        is_pinned: false,
        reaction_fire: 0,
        reaction_heart: 0,
        is_approved: false,
        created_at: new Date().toISOString(),
      });
      setMessage("");
      showSuccess("Your message is under review by moderators! 🔥");
      clearCache("fanwall");
    } catch (err) { showError("Could not post: " + err.message); }
    finally { setSubmitting(false); }
  }, [user, profile, message, navigate, showSuccess, showError]);

  const handleToggleReaction = useCallback(async (postId, emoji) => {
    if (!user) { navigate("/login"); return; }
    clearCache("fanwall::reactions");
    const postReactions = reactionsMap[postId] || [];
    const myReaction = postReactions.find(r => r.user_id === user.$id);
    try {
      if (!myReaction) {
        await databases.createDocument(DB, "fan_wall_reactions", ID.unique(), {
          post_id: postId, user_id: user.$id,
          username: profile?.username || user.name,
          avatar_url: profile?.avatar_url || "",
          emoji, reacted_at: new Date().toISOString(),
        });
      } else if (myReaction.emoji === emoji) {
        await databases.deleteDocument(DB, "fan_wall_reactions", myReaction.$id);
      } else {
        await databases.updateDocument(DB, "fan_wall_reactions", myReaction.$id, { emoji, reacted_at: new Date().toISOString() });
      }
    } catch (err) { showError("Reaction failed: " + err.message); }
  }, [user, profile, reactionsMap, navigate, showError]);

  return (
    <div className="fw-wrap">
      <div style={{ maxWidth: 860, margin: "0 auto", padding: "40px 16px 100px" }}>

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
          style={{ textAlign: "center", marginBottom: 44, position: "relative" }}>
          <div style={{ position: "absolute", left: "50%", transform: "translateX(-50%)", bottom: -20, width: 40, height: 2, background: "var(--fw-red)" }} />
          <div className="fw-eyebrow" style={{ marginBottom: 10 }}>Community</div>
          <h1 className="fw-page-title">BKP Fan <span style={{ color: "var(--fw-red)" }}>Wall</span></h1>
          <p style={{ fontFamily: "'DM Sans',sans-serif", fontSize: 14, color: "var(--fw-muted)", marginTop: 12, lineHeight: 1.6, maxWidth: 440, margin: "10px auto 0" }}>
            Share your message, support Emiway Bantai, and react to fellow organic fans.
          </p>
        </motion.div>

        {/* Posts */}
        {loading && posts.length === 0 ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "80px 24px" }}>
            <Loader2 size={24} color="#D0021B" className="fw-spin" style={{ marginBottom: 12 }} />
            <span style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 700, fontSize: 12, letterSpacing: "0.2em", textTransform: "uppercase", color: "var(--fw-muted)" }}>Reading the wall...</span>
          </div>
        ) : posts.length === 0 ? (
          <div style={{ textAlign: "center", border: "1.5px dashed var(--fw-border)", borderRadius: "var(--fw-radius)", padding: "56px 24px" }}>
            <MessageSquare size={28} color="var(--fw-dim)" style={{ margin: "0 auto 12px", display: "block" }} />
            <div style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 800, fontSize: 20, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--fw-text)", marginBottom: 6 }}>The wall is clean!</div>
            <p style={{ fontFamily: "'DM Sans',sans-serif", fontSize: 13, color: "var(--fw-muted)" }}>Be the very first fan to write a message!</p>
          </div>
        ) : (
          <motion.div
            initial="hidden" animate="show"
            variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.04 } } }}
            style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 12 }}
          >
            {posts.map(post => {
              const postReactions = reactionsMap[post.$id] || [];
              // Group by emoji
              const groups = {};
              postReactions.forEach(r => {
                if (!groups[r.emoji]) groups[r.emoji] = { emoji: r.emoji, count: 0, users: [] };
                groups[r.emoji].count++;
                groups[r.emoji].users.push(r.user_id);
              });
              const sorted = Object.values(groups).sort((a, b) => b.count - a.count);
              const top3 = sorted.slice(0, 3);
              const rest = sorted.slice(3);
              const restCount = rest.reduce((s, g) => s + g.count, 0);
              const myEmoji = postReactions.find(r => r.user_id === user?.$id)?.emoji;

              const formattedDate = new Date(post.created_at).toLocaleDateString(undefined, {
                month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
              });

              return (
                <motion.div
                  key={post.$id}
                  variants={{ hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 120 } } }}
                  className={`fw-post ${post.is_pinned ? "fw-post-pinned" : ""}`}
                >
                  {/* Pin label */}
                  {post.is_pinned && (
                    <div><span className="fw-pin-label"><Sparkles size={9} /> Pinned</span></div>
                  )}

                  {/* Author */}
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div className="fw-avatar">
                      {post.avatar_url
                        ? <img src={post.avatar_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        : <User size={16} color="var(--fw-dim)" />}
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                        <Link to={`/profile/${post.username}`} className="fw-username">{post.username}</Link>
                        <CheckCircle2 size={12} color="var(--fw-red)" />
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 1 }}>
                        <Clock size={10} color="var(--fw-dim)" />
                        <span style={{ fontSize: 10, color: "var(--fw-dim)", fontFamily: "'DM Sans',sans-serif" }}>{formattedDate}</span>
                      </div>
                    </div>
                  </div>

                  {/* Message */}
                  <p className="fw-message">"{post.message}"</p>

                  {/* Reactions footer */}
                  <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6, paddingTop: 10, borderTop: "1px solid var(--fw-border)" }}>
                    {/* Top 3 emoji pills */}
                    {top3.map(g => (
                      <button key={g.emoji}
                        className={`fw-reaction ${myEmoji === g.emoji ? "fw-reaction-active" : ""}`}
                        onClick={() => handleToggleReaction(post.$id, g.emoji)}>
                        <span style={{ fontSize: 14, lineHeight: 1 }}>{g.emoji}</span>
                        <span>{fmtCount(g.count)}</span>
                      </button>
                    ))}
                    {/* Overflow count */}
                    {restCount > 0 && (
                      <button className={`fw-reaction ${rest.some(g => g.emoji === myEmoji) ? "fw-reaction-active" : ""}`}
                        onClick={() => setActiveReactPostId(activeReactPostId === post.$id ? null : post.$id)}>
                        +{fmtCount(restCount)}
                      </button>
                    )}

                    {/* Smiley trigger */}
                    <div style={{ position: "relative" }}>
                      <button
                        className={`fw-react-btn ${activeReactPostId === post.$id ? "fw-react-btn-active" : ""}`}
                        onClick={() => setActiveReactPostId(activeReactPostId === post.$id ? null : post.$id)}
                        title="React"
                      >
                        <Smile size={14} />
                      </button>

                      <AnimatePresence>
                        {activeReactPostId === post.$id && (
                          <ReactionPopover
                            postId={post.$id}
                            postReactions={postReactions}
                            userId={user?.$id}
                            onReact={handleToggleReaction}
                            onClose={() => setActiveReactPostId(null)}
                          />
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        )}

        {/* Compose bar */}
        <div style={{ position: "sticky", bottom: 24, marginTop: 40, zIndex: 20 }}>
          <div className="fw-compose-bar" style={{ maxWidth: 640, margin: "0 auto" }}>
            {user ? (
              <form onSubmit={handlePostSubmit}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                    <MessageSquare size={13} color="var(--fw-red)" />
                    <span style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 700, fontSize: 13, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--fw-text)" }}>
                      Write on the Fan Wall
                    </span>
                  </div>
                  <span style={{ fontFamily: "'DM Sans',sans-serif", fontSize: 11, color: message.length > 150 ? "#ff4455" : "var(--fw-dim)" }}>
                    {message.length}/150
                  </span>
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <input
                    className="fw-compose-input"
                    value={message}
                    onChange={e => setMessage(e.target.value.slice(0, 150))}
                    placeholder="Emiway has changed Indian hip-hop forever! Organic flows only..."
                    required
                  />
                  <button type="submit" className="fw-send-btn" disabled={submitting || !message.trim()}>
                    {submitting ? <Loader2 size={16} color="#fff" className="fw-spin" /> : <Send size={16} color="#fff" />}
                  </button>
                </div>
                <div style={{ display: "flex", alignItems: "flex-start", gap: 5, marginTop: 8 }}>
                  <AlertCircle size={11} color="#f59e0b" style={{ flexShrink: 0, marginTop: 1 }} />
                  <span style={{ fontFamily: "'DM Sans',sans-serif", fontSize: 10, color: "var(--fw-muted)", lineHeight: 1.5 }}>
                    All posts are moderated before going public to keep the wall clean and organic.
                  </span>
                </div>
              </form>
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <div>
                  <div style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 700, fontSize: 15, letterSpacing: "0.04em", textTransform: "uppercase", color: "var(--fw-text)", marginBottom: 2 }}>
                    Join the Organic Movement
                  </div>
                  <p style={{ fontFamily: "'DM Sans',sans-serif", fontSize: 12, color: "var(--fw-muted)", margin: 0 }}>Login to write messages and react on the Fan Wall.</p>
                </div>
                <button
                  onClick={() => navigate("/login")}
                  style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 700, fontSize: 14, letterSpacing: "0.08em", textTransform: "uppercase", background: "var(--fw-red)", color: "#fff", border: "none", borderRadius: 6, padding: "11px 20px", cursor: "pointer", transition: "background 0.15s", flexShrink: 0 }}
                  onMouseEnter={e => e.currentTarget.style.background = "#aa0015"}
                  onMouseLeave={e => e.currentTarget.style.background = "var(--fw-red)"}
                >
                  Login / Register
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}