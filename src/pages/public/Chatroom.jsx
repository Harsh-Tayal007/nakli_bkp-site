import { useState, useEffect, useRef, useCallback, memo, useMemo } from "react";
import { flushSync, createPortal } from "react-dom";
import { useNavigate, Link } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import { client, databases, ID } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useAuthStore } from "@/store/useAuthStore";
import { useToast } from "@/context/ToastContext";
import { createNotification, getUserIdByUsername } from "@/services/notification/notificationService";
import { motion, AnimatePresence, useMotionValue, useTransform, animate, useDragControls } from "framer-motion";
import {
  Loader2, Send, Sparkles, AlertCircle, ImageIcon,
  Search, X, Trash2, CornerUpLeft, MessageSquare, Camera,
  Download, ZoomIn, ChevronLeft, Eye, Edit3, Smile, MoreHorizontal,
  ArrowDown
} from "lucide-react";
import { saveImageToDevice } from "@/lib/saveMedia";

const DB = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const CHAT = "chatroom_messages";
const TYPING = "chatroom_typing";   // optional – gracefully skipped if missing
const SEEN = "chatroom_seen";     // optional – gracefully skipped if missing
const GIPHY_KEY = import.meta.env.VITE_GIPHY_API_KEY || "dc6zaTOxFJmzC";

/* ─── helpers ─────────────────────────────────────────────────── */
const sortMessages = (list) => {
  return [...list].sort((a, b) => {
    const timeA = new Date(a.created_at || a.$createdAt).getTime();
    const timeB = new Date(b.created_at || b.$createdAt).getTime();
    if (timeA !== timeB) return timeA - timeB;
    return (a.$id || "").localeCompare(b.$id || "");
  });
};

function stripHtml(html) {
  if (!html) return "";
  return html.replace(/<[^>]*>/g, "").trim();
}

/* Matches a string that is entirely Unicode emoji (and whitespace) with no plain text */
const EMOJI_ONLY_REGEX = /^(\p{Emoji_Presentation}|\p{Extended_Pictographic}|[\u200d\ufe0f\u20e3\u{1f3fb}-\u{1f3ff}]|\s)+$/u;
function isEmojiOnlyText(text) {
  const clean = text.trim();
  return clean.length > 0 && clean.length <= 12 && EMOJI_ONLY_REGEX.test(clean);
}

function getDaySeparatorText(dateInput) {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return "";

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday.getTime() - 24 * 60 * 60 * 1000);
  const startOfWeek = new Date(startOfToday.getTime() - 6 * 24 * 60 * 60 * 1000);

  const checkDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());

  if (checkDate.getTime() === startOfToday.getTime()) {
    return "TODAY";
  } else if (checkDate.getTime() === startOfYesterday.getTime()) {
    return "YESTERDAY";
  } else if (checkDate.getTime() >= startOfWeek.getTime()) {
    return d.toLocaleDateString(undefined, { weekday: "long" }).toUpperCase();
  } else {
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }).toUpperCase();
  }
}

/** Silently try an Appwrite call; on 404 / collection-missing return null */
async function tryAppwrite(fn) {
  try { return await fn(); }
  catch (e) {
    const msg = e?.message || "";
    if (msg.includes("404") || msg.includes("not found") || msg.includes("Collection")) return null;
    throw e;
  }
}

/* ─── Emoji Frequency Helpers ───────────────────────────────── */
const DEFAULT_QUICK_EMOJIS = ["❤️", "😂", "😮", "😢", "😡"];

function getQuickEmojis() {
  try {
    const freq = JSON.parse(localStorage.getItem("bkp_emoji_freq") || "{}");
    const sorted = Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .map(entry => entry[0]);
    // Fill up to 5 with default emojis
    const list = [...sorted];
    for (const def of DEFAULT_QUICK_EMOJIS) {
      if (list.length >= 5) break;
      if (!list.includes(def)) list.push(def);
    }
    return list.slice(0, 5);
  } catch {
    return DEFAULT_QUICK_EMOJIS;
  }
}

function trackEmojiUsage(emoji) {
  try {
    const freq = JSON.parse(localStorage.getItem("bkp_emoji_freq") || "{}");
    freq[emoji] = (freq[emoji] || 0) + 1;
    localStorage.setItem("bkp_emoji_freq", JSON.stringify(freq));
  } catch { }
}

/* ─── Typing dots ─────────────────────────────────────────────── */
function TypingDots() {
  return (
    <div className="flex items-center gap-[4.5px] py-0.5">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-[7px] h-[7px] rounded-full bg-white/50"
          style={{
            animation: "typingPop 1.2s ease-in-out infinite",
            animationDelay: `${i * 0.18}s`,
          }}
        />
      ))}
    </div>
  );
}

/* ─── Seen avatars ────────────────────────────────────────────── */
function SeenAvatars({ seenBy, currentUserId }) {
  const [expanded, setExpanded] = useState(false);
  const viewers = seenBy.filter((s) => s.user_id !== currentUserId);
  if (!viewers.length) return null;
  const visible = viewers.slice(0, 5);
  const overflow = viewers.length - 5;

  return (
    <div className="relative flex items-center gap-1 mt-0.5 justify-end select-none">
      <Eye className="h-2.5 w-2.5 text-white/20 shrink-0" />
      <div className="flex items-center -space-x-1.5">
        {visible.map((s) => (
          <Link
            key={s.user_id}
            to={`/profile/${s.username}`}
            title={`@${s.username}`}
            className="w-4 h-4 rounded-full overflow-hidden border border-black/60 bg-white/10 flex items-center justify-center shrink-0 hover:scale-110 transition-transform z-0 hover:z-10"
          >
            {s.avatar_url
              ? <img
                  src={s.avatar_url}
                  alt=""
                  className="w-full h-full object-cover select-none pointer-events-none"
                  draggable={false}
                  style={{ WebkitUserDrag: "none", WebkitTouchCallout: "none", userSelect: "none" }}
                />
              : <span className="text-[6px] font-bold text-primary">{s.username?.charAt(0).toUpperCase()}</span>
            }
          </Link>
        ))}
      </div>
      {overflow > 0 && (
        <button
          onClick={() => setExpanded(v => !v)}
          className="text-[9px] text-white/30 hover:text-white/60 transition-colors font-medium"
        >
          +{overflow}
        </button>
      )}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 bottom-6 z-50 bg-[#1a1a1d] border border-white/[0.08] rounded-xl p-2 min-w-[140px] shadow-2xl"
          >
            <p className="text-[9px] uppercase text-white/30 font-bold tracking-widest mb-1.5 px-1">Seen by</p>
            <div className="space-y-1 max-h-40 overflow-y-auto no-scrollbar">
              {viewers.map((s) => (
                <Link
                  key={s.user_id}
                  to={`/profile/${s.username}`}
                  onClick={() => setExpanded(false)}
                  className="flex items-center gap-2 px-1 py-0.5 rounded-lg hover:bg-white/5 transition-colors"
                >
                  <div className="w-5 h-5 rounded-full overflow-hidden bg-white/10 flex items-center justify-center shrink-0">
                    {s.avatar_url
                      ? <img
                          src={s.avatar_url}
                          alt=""
                          className="w-full h-full object-cover select-none pointer-events-none"
                          draggable={false}
                          style={{ WebkitUserDrag: "none", WebkitTouchCallout: "none", userSelect: "none" }}
                        />
                      : <span className="text-[7px] font-bold text-primary">{s.username?.charAt(0).toUpperCase()}</span>
                    }
                  </div>
                  <span className="text-[10px] text-white/60">@{s.username}</span>
                </Link>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─── Image lightbox ──────────────────────────────────────────── */
function ImageLightbox({ src, onClose }) {
  const { showSuccess, showError } = useToast();
  const [saving, setSaving] = useState(false);

  const handleSave = useCallback(async () => {
    if (saving) return;
    setSaving(true);
    try {
      const result = await saveImageToDevice(src, `chat-${Date.now()}.jpg`);
      if (result.success) showSuccess(result.message || "Saved to gallery");
      else showError(result.message || "Save failed.");
    } finally {
      setSaving(false);
    }
  }, [src, saving, showSuccess, showError]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={onClose}
      className="fixed inset-0 z-[9999] bg-black/95 backdrop-blur-md flex flex-col items-center justify-center"
    >
      <div
        className="absolute top-0 left-0 right-0 flex items-center justify-between px-4 pt-[calc(max(env(safe-area-inset-top),_36px)_+_12px)] pb-8 z-10 bg-gradient-to-b from-black/90 via-black/50 to-transparent"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} className="flex items-center gap-1.5 text-white/70 hover:text-white text-xs font-medium transition-colors">
          <ChevronLeft className="h-4 w-4" /> Close
        </button>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold px-3.5 py-2 rounded-full transition-all active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {saving ? (
            <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving...</>
          ) : (
            <><Download className="h-3.5 w-3.5" /> Save to device</>
          )}
        </button>
      </div>
      <motion.img
        src={src} alt="Full size"
        initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.92, opacity: 0 }}
        transition={{ duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94] }}
        onClick={(e) => e.stopPropagation()}
        className="max-w-[92vw] max-h-[82vh] object-contain rounded-xl shadow-2xl"
        draggable={false}
      />
    </motion.div>
  );
}

/* ─── Mention Text Parser ────────────────────────────────────── */
function renderMessageText(text) {
  if (!text) return "";
  const regex = /\B@([a-zA-Z0-9_]+)\b/g;
  const parts = [];
  let lastIndex = 0;
  let match;

  regex.lastIndex = 0;

  while ((match = regex.exec(text)) !== null) {
    const matchIndex = match.index;
    const username = match[1];

    if (matchIndex > lastIndex) {
      parts.push(text.substring(lastIndex, matchIndex));
    }

    parts.push(
      <Link
        key={`${username}-${matchIndex}`}
        to={`/profile/${username}`}
        className="font-bold text-white hover:underline transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        @{username}
      </Link>
    );

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex));
  }

  return parts.length > 0 ? parts : text;
}

/* ─── Draggable message bubble ───────────────────────────────── */
const MessageBubble = memo(function MessageBubble({
  msg, isMe, isAdmin, userId,
  isHighlighted, isThisDragged, dragViewMode = "both",
  onEnterDrag, onExitDrag,
  onReply, onEdit, onDeleteConfirm, onScrollToQuote,
  onImageClick, seenByList, seenByListKey,
  onStartHold, onCancelHold,
  reactions, reactionsKey, onToggleReaction, onSeeReactions,
  isGrouped, isLastInGroup,
  onLockDrag,
  dragLockRef,
  programmaticScrollRef,
}) {
  const startX = useRef(0);
  const startY = useRef(0);
  const axisLockedRef = useRef(null);
  const bubbleRef = useRef(null);

  // Swipe gesture motion values
  const dragX = useMotionValue(0);
  const arrowOpacity = useTransform(dragX, isMe ? [0, -30] : [0, 30], [0, 1]);
  const arrowScale = useTransform(dragX, isMe ? [0, -20, -30] : [0, 20, 30], [0.6, 0.8, 1.1]);

  // "bar" = quick emoji strip | "picker" = full searchable picker (mutually exclusive)
  const [reactionView, setReactionView] = useState("bar");
  const [searchQuery, setSearchQuery] = useState("");
  // "up" = reaction bar above bubble + menu above bubble | "down" = below
  const [menuDir, setMenuDir] = useState("up");
  const [menuAlign, setMenuAlign] = useState(isMe ? "right" : "left");
  const [showLocalTime, setShowLocalTime] = useState(false);
  const [isPressing, setIsPressing] = useState(false);

  const pressingTimerRef = useRef(null);
  const lastDraggedTimeRef = useRef(0);

  const [emojiBarHeight, setEmojiBarHeight] = useState(52);
  // Portal anchor: viewport-relative coords captured when drag activates
  const [popupAnchor, setPopupAnchor] = useState(null);
  const observerRef = useRef(null);
  const emojiBarRef = useCallback((node) => {
    if (observerRef.current) {
      observerRef.current.disconnect();
      observerRef.current = null;
    }
    if (node) {
      const observer = new ResizeObserver((entries) => {
        for (let entry of entries) {
          setEmojiBarHeight(entry.target.offsetHeight + 6);
        }
      });
      observer.observe(node);
      observerRef.current = observer;
    }
  }, []);

  const time = new Date(msg.created_at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  const hasReply = !!msg.reply_to_id;
  const imgMatch = msg.message.match(/<img[^>]+src="([^">]+)"/);
  const imgSrc = imgMatch ? imgMatch[1] : null;
  const isImgOnly = imgSrc && stripHtml(msg.message).length === 0;
  const isEdited = msg.edited === true || msg.is_edited === true;
  // Emoji-only: no image, no html tags, pure emoji characters — render big & bare like Instagram
  const rawText = !imgSrc ? stripHtml(msg.message) : "";
  const isEmojiOnly = !imgSrc && !hasReply && isEmojiOnlyText(rawText);

  // Track isThisDragged changes to record exact timestamps
  useEffect(() => {
    lastDraggedTimeRef.current = Date.now();
  }, [isThisDragged]);

  // When drag activates: measure direction and capture portal anchor; when it ends: reset
  useEffect(() => {
    if (isThisDragged && bubbleRef.current) {
      const rect = bubbleRef.current.getBoundingClientRect();
      const inputBarHeight = 80;
      const activeWidth = reactionView === "picker" ? 256 : 176;
      const menuHeight = reactionView === "picker" ? 228 + 12 : 176 + 52 + 12;
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;

      let dir = rect.bottom > viewportHeight * 0.55 ? "up" : "down";

      // Vertical boundary check: flip direction if it prevents overflow
      if (dir === "down") {
        if (rect.bottom + menuHeight > viewportHeight - inputBarHeight) {
          if (rect.top - menuHeight >= 0) dir = "up";
        }
      } else {
        if (rect.top - menuHeight < 0) {
          if (rect.bottom + menuHeight <= viewportHeight - inputBarHeight) dir = "down";
        }
      }
      setMenuDir(dir);

      // Horizontal clipping guard:
      let align = isMe ? "right" : "left";
      const margin = 12;
      if (align === "left") {
        if (rect.left + activeWidth > window.innerWidth - margin) {
          if (rect.right - activeWidth >= margin) align = "right";
        }
      } else {
        if (rect.right - activeWidth < margin) {
          if (rect.left + activeWidth <= window.innerWidth - margin) align = "left";
        }
      }
      setMenuAlign(align);

      // Capture viewport-relative anchor for portal positioning
      setPopupAnchor({
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left,
        right: rect.right,
        bubbleWidth: rect.width,
        dir,
        align,
      });

      const initialTop = rect.top;

      // Scroll parent container just enough so menu/bar fits
      const scrollTimer = setTimeout(() => {
        if (!bubbleRef.current) return;
        const freshRect = bubbleRef.current.getBoundingClientRect();

        // B5: check if bubble has shifted vertically by more than 1px
        if (Math.abs(freshRect.top - initialTop) > 1) return;

        const container = bubbleRef.current.closest(".chat-messages");
        if (!container) return;

        if (dir === "down") {
          const bottomBoundary = viewportHeight - inputBarHeight;
          const estimatedBottom = freshRect.bottom + menuHeight;
          if (estimatedBottom > bottomBoundary) {
            if (programmaticScrollRef) programmaticScrollRef.current = true;
            container.scrollTop += (estimatedBottom - bottomBoundary + 16);
            requestAnimationFrame(() => {
              if (programmaticScrollRef) programmaticScrollRef.current = false;
            });
          }
        } else {
          const estimatedTop = freshRect.top - menuHeight;
          if (estimatedTop < 16) {
            if (programmaticScrollRef) programmaticScrollRef.current = true;
            container.scrollTop -= (16 - estimatedTop);
            requestAnimationFrame(() => {
              if (programmaticScrollRef) programmaticScrollRef.current = false;
            });
          }
        }
      }, 50);

      return () => clearTimeout(scrollTimer);
    }
    if (!isThisDragged) {
      setReactionView("bar");
      setSearchQuery("");
      setPopupAnchor(null);
    }
  }, [isThisDragged, reactionView, isMe, programmaticScrollRef]);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (pressingTimerRef.current) clearTimeout(pressingTimerRef.current);
    };
  }, []);

  /* ── Touch / Mouse handlers ── */
  const handleTouchStart = (e) => {
    const t = e.touches[0];
    startX.current = t.clientX;
    startY.current = t.clientY;
    axisLockedRef.current = null;
    onStartHold(msg.$id);
    if (pressingTimerRef.current) clearTimeout(pressingTimerRef.current);
    pressingTimerRef.current = setTimeout(() => {
      setIsPressing(true);
    }, 150);
  };
  const handleTouchMove = (e) => {
    const t = e.touches[0];
    const dx = t.clientX - startX.current;
    const dy = t.clientY - startY.current;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (!axisLockedRef.current) {
      if (absX > 5 || absY > 5) {
        axisLockedRef.current = absX > absY ? "x" : "y";
      }
    }

    if ((axisLockedRef.current === "x" && absX > 14) || (axisLockedRef.current === "y" && absY > 8)) {
      onCancelHold();
      if (pressingTimerRef.current) {
        clearTimeout(pressingTimerRef.current);
        pressingTimerRef.current = null;
      }
      setIsPressing(false);
    }
  };
  const handleTouchEnd = () => {
    onCancelHold();
    if (pressingTimerRef.current) {
      clearTimeout(pressingTimerRef.current);
      pressingTimerRef.current = null;
    }
    setIsPressing(false);
    axisLockedRef.current = null;
  };
  const handleMouseDown = (e) => {
    if (e.button !== 0) return;
    startX.current = e.clientX; startY.current = e.clientY;
    onStartHold(msg.$id);
    if (pressingTimerRef.current) clearTimeout(pressingTimerRef.current);
    pressingTimerRef.current = setTimeout(() => {
      setIsPressing(true);
    }, 150);
  };
  const handleMouseMove = (e) => {
    if (Math.abs(e.clientX - startX.current) > 8 || Math.abs(e.clientY - startY.current) > 8) {
      onCancelHold();
      if (pressingTimerRef.current) {
        clearTimeout(pressingTimerRef.current);
        pressingTimerRef.current = null;
      }
      setIsPressing(false);
    }
  };
  const handleMouseUp = () => {
    onCancelHold();
    if (pressingTimerRef.current) {
      clearTimeout(pressingTimerRef.current);
      pressingTimerRef.current = null;
    }
    setIsPressing(false);
  };
  const handleClick = (e) => {
    e.stopPropagation();

    // 1. Swipe gesture snap-back active check
    if (Math.abs(dragX.get()) > 2) {
      return;
    }

    // 2. Drag/hold exited click guard
    if (Date.now() - lastDraggedTimeRef.current < 600 || dragLockRef?.current) {
      return;
    }

    const isDragActive = document.querySelector(".chat-messages")?.classList.contains("drag-active");
    if (isDragActive || isThisDragged) {
      onExitDrag();
    } else {
      setShowLocalTime(prev => !prev);
    }
  };

  const lifted = isThisDragged;
  const quickEmojis = getQuickEmojis();

  const EMOJI_KEYWORDS = {
    "❤️": "heart love like red favorite", "🧡": "heart orange", "💛": "heart yellow",
    "💚": "heart green", "💙": "heart blue", "💜": "heart purple",
    "👍": "thumbs up ok yes cool like agree", "👎": "thumbs down no dislike disagree",
    "👏": "clap hand celebrate congrats", "😂": "laugh cry fun smile happy lol lmfao",
    "🤣": "laugh lol smile rofl", "😀": "smile happy joy",
    "🔥": "fire hot lit clean trend warm flame", "✨": "sparkle shine clean star gold",
    "🌟": "star shine gold celebrity", "💯": "100 percent perfect real true",
    "💀": "dead skull rip lmfao lol bone", "💩": "poop dump brown crap",
    "😮": "wow shock surprise oh stunned", "😢": "sad cry teardrop weep",
    "😡": "angry mad rage furious", "🙏": "pray hand respect thank please namaste",
    "🎉": "party celebrate pop balloon", "👀": "eyes look see spy alert",
  };

  const CATEGORIZED_EMOJIS = [
    { name: "Smileys", emojis: ["😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "😊", "😇", "🙂", "🙃", "😉", "😌", "😍", "🥰", "😘", "😋", "😛", "😝", "😜", "🤪", "🤨", "🧐", "🤓", "😎", "🤩", "🥳", "😏", "😒", "😞", "😔", "😟", "😕", "🙁", "☹️", "😣", "😖", "😫", "😩", "🥺", "😢", "😭", "😤", "😠", "😡", "🤬", "🤯", "😳", "🥵", "🥶", "😱", "😨", "😰", "😥", "😓", "🤗", "🤔", "🤭", "🤫", "🤥", "😶", "😐", "😑", "😬", "🙄", "😯", "😦", "😧", "😮", "😲", "😴", "🤤", "😪", "😵", "🤐", "🥴", "🤢", "🤮", "🤧", "😷", "🤒", "🤕"] },
    { name: "Hearts & Hands", emojis: ["❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍", "🤎", "💔", "❣️", "💕", "💞", "💓", "💗", "💖", "💘", "💝", "💟", "🤝", "👍", "👎", "👊", "✊", "🤛", "🤜", "🤞", "🤟", "🤘", "👌", "🤌", "🤏", "👈", "👉", "👆", "👇", "☝️", "✋", "🤚", "🖐️", "🖖", "👋", "✍️", "👏", "🙌", "👐", "🤲", "🙏"] },
    { name: "Fire & Life", emojis: ["🔥", "✨", "🌟", "⚡", "💥", "💯", "🎉", "👑", "💀", "👻", "👽", "🤖", "💩", "👀", "🧠", "❤️‍🔥", "❤️‍🩹"] },
    { name: "Animals", emojis: ["🐶", "🐱", "🐭", "🐹", "🐰", "🦊", "🐻", "🐼", "🐨", "🐯", "🦁", "🐮", "🐷", "🐸", "🐵", "🐔", "🐧", "🐦", "🦆", "🦅", "🦉", "🐺", "🦄", "🐝", "🦋", "🐢", "🐍", "🐙", "🦑", "🐠", "🐟", "🐬", "🐳", "🦈", "🐆", "🦓", "🦍", "🦒"] },
    { name: "Activities", emojis: ["⚽", "🏀", "🏈", "⚾", "🎾", "🏐", "🏉", "🎱", "🏓", "🏸", "⛳", "🎣", "🥋", "🥊", "🎿", "🏂", "🛹", "🧗", "🚴", "🏋️", "🏊", "🧘"] },
  ];

  // menuAlignClass/barPosClass removed — popups now use createPortal with fixed pixel coords

  return (
    <div
      id={`msg-${msg.$id}`}
      style={{ transition: "opacity 0.22s, transform 0.22s" }}
      className={`group flex gap-2 max-w-full
        ${isMe ? "ml-auto flex-row-reverse" : "mr-auto"}
        ${lifted ? "z-50 relative lifted-msg" : ""}
        ${isHighlighted ? "scale-[1.01]" : ""}
        ${reactions.length > 0 ? "pb-3" : ""}
      `}
    >
      {/* Avatar (Other people only - matching Instagram layout) */}
      {!isMe && (
        <div className="w-7 h-7 shrink-0 select-none mb-0.5 flex items-center justify-center">
          {!isGrouped ? (
            <Link
              to={`/profile/${msg.username}`}
              className="w-full h-full rounded-full overflow-hidden border border-white/[0.08] bg-white/5 flex items-center justify-center font-bold text-[10px] hover:border-primary/50 transition-colors"
            >
              {msg.avatar_url ? (
                <img
                  src={msg.avatar_url}
                  alt=""
                  className="w-full h-full object-cover select-none pointer-events-none"
                  draggable={false}
                  style={{ WebkitUserDrag: "none", WebkitTouchCallout: "none", userSelect: "none" }}
                />
              ) : (
                <span className="text-primary">{msg.username?.charAt(0).toUpperCase()}</span>
              )}
            </Link>
          ) : (
            <div className="w-7 h-7" />
          )}
        </div>
      )}

      <div className="space-y-0.5 max-w-[78%] md:max-w-[68%]">
        {/* Name (others only, no time) */}
        {!isMe && !isGrouped && (
          <div className="flex items-center gap-1.5 text-[9px] text-white/30 px-1 justify-start">
            <Link to={`/profile/${msg.username}`} className="font-semibold text-white/50 hover:text-primary transition-colors truncate max-w-[100px]" onClick={(e) => e.stopPropagation()}>
              @{msg.username}
            </Link>
          </div>
        )}

        <div className={`flex items-center gap-1.5 max-w-full ${isMe ? "flex-row-reverse" : "flex-row"}`}>

            {/* ── Bubble wrapper ── */}
            <div className="relative max-w-full" ref={bubbleRef}>

              {/* ══ PORTAL POPUPS — rendered inside .chatroom-root so they stack correctly on mobile WebViews ══ */}
              {isThisDragged && popupAnchor && createPortal(
                <div
                  style={{
                    position: "fixed",
                    inset: 0,
                    zIndex: 99999,
                    pointerEvents: "none",
                    transform: "translate3d(0, 0, 0)",
                    WebkitTransform: "translate3d(0, 0, 0)"
                  }}
                  onClick={(e) => { e.stopPropagation(); if (!dragLockRef?.current) onExitDrag(); }}
                >
                  {/* ── LAYER 1: Reaction bar OR full picker ── */}
                  <AnimatePresence mode="wait">

                    {/* Quick emoji strip */}
                    {(dragViewMode === "both" || dragViewMode === "reactions") && reactionView === "bar" && (
                      <motion.div
                        ref={emojiBarRef}
                        key="bar"
                        initial={{ opacity: 0, scale: 0.85, y: popupAnchor.dir === "up" ? 8 : -8 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.85, y: popupAnchor.dir === "up" ? 8 : -8 }}
                        transition={{ type: "spring", stiffness: 550, damping: 32, exit: { type: "tween", ease: "easeIn", duration: 0.12 } }}
                        style={{
                          position: "fixed",
                          pointerEvents: "auto",
                          ...(popupAnchor.dir === "up"
                            ? { bottom: window.innerHeight - popupAnchor.top + 6 }
                            : { top: popupAnchor.bottom + 6 }
                          ),
                          ...(popupAnchor.align === "right"
                            ? { right: window.innerWidth - popupAnchor.right }
                            : { left: popupAnchor.left }
                          ),
                          backgroundColor: "#28282a",
                        }}
                        className="flex items-center gap-0.5 border border-white/[0.14] px-1.5 py-1 rounded-full shadow-[0_8px_32px_rgba(0,0,0,0.6)]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {quickEmojis.map((emoji) => {
                          const hasReacted = reactions.some(r => r.user_id === userId && r.emoji === emoji);
                          return (
                            <motion.button
                              key={emoji}
                              type="button"
                              whileHover={{ scale: 1.28, y: -3 }}
                              whileTap={{ scale: 0.88 }}
                              onClick={() => { if (onLockDrag) onLockDrag(); trackEmojiUsage(emoji); onToggleReaction(msg.$id, emoji); onExitDrag(true); }}
                              className={`text-xl w-10 h-10 rounded-full flex items-center justify-center select-none transition-colors duration-150
                              ${hasReacted
                                  ? "bg-primary/30 ring-2 ring-primary ring-offset-1 ring-offset-[#28282a] scale-110"
                                  : "hover:bg-white/[0.12]"
                                }`}
                            >
                              {emoji}
                            </motion.button>
                          );
                        })}

                        {/* + button */}
                        <motion.button
                          type="button"
                          whileHover={{ scale: 1.15 }}
                          whileTap={{ scale: 0.9 }}
                          onClick={(e) => { e.stopPropagation(); if (onLockDrag) onLockDrag(); setReactionView("picker"); }}
                          className="w-9 h-9 rounded-full flex items-center justify-center select-none ml-0.5
                          bg-white/[0.12] hover:bg-white/[0.22] border border-white/25 hover:border-white/50
                          text-white/80 hover:text-white transition-colors duration-150"
                          title="More emojis"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none"
                            viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                          </svg>
                        </motion.button>
                      </motion.div>
                    )}

                    {/* Full emoji picker */}
                    {(dragViewMode === "both" || dragViewMode === "reactions") && reactionView === "picker" && (
                      <motion.div
                        key="picker"
                        initial={{ opacity: 0, scale: 0.92 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.92 }}
                        transition={{ type: "spring", stiffness: 500, damping: 34, exit: { type: "tween", ease: "easeIn", duration: 0.12 } }}
                        style={{
                          position: "fixed",
                          pointerEvents: "auto",
                          width: 256,
                          height: 228,
                          backgroundColor: "#1e1e20",
                          ...(popupAnchor.dir === "up"
                            ? { bottom: window.innerHeight - popupAnchor.top + 6 }
                            : { top: popupAnchor.bottom + 6 }
                          ),
                          ...(popupAnchor.align === "right"
                            ? { right: window.innerWidth - popupAnchor.right }
                            : { left: popupAnchor.left }
                          ),
                        }}
                        className="border border-white/[0.12] rounded-2xl shadow-[0_12px_48px_rgba(0,0,0,0.65)] flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {/* Back + search */}
                        <div className="flex items-center gap-2 px-2.5 pt-2.5 pb-2 shrink-0">
                          <button
                            onClick={() => { if (onLockDrag) onLockDrag(); setReactionView("bar"); setSearchQuery(""); }}
                            className="w-7 h-7 rounded-lg flex items-center justify-center
                            text-white/40 hover:text-white hover:bg-white/[0.08] transition-all shrink-0"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <input
                            type="text"
                            placeholder="Search emojis…"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="flex-1 min-w-0 bg-white/[0.06] border border-white/[0.09] rounded-lg px-2.5 py-1
                            text-xs text-white placeholder:text-white/25 outline-none
                            focus:border-primary/50 transition-colors"
                          />
                        </div>

                        {/* Scrollable emoji grid */}
                        <div className="flex-1 overflow-y-auto no-scrollbar px-2.5 pb-2.5 space-y-2">
                          {(() => {
                            let totalMatch = 0;
                            const q = searchQuery.trim().toLowerCase();
                            const rows = CATEGORIZED_EMOJIS.map((cat) => {
                              const filtered = cat.emojis.filter(emoji => {
                                if (!q) return true;
                                return emoji.includes(q) || (EMOJI_KEYWORDS[emoji] || "").toLowerCase().includes(q);
                              });
                              if (!filtered.length) return null;
                              totalMatch += filtered.length;
                              return (
                                <div key={cat.name}>
                                  <p className="text-[9px] font-bold text-white/25 uppercase tracking-widest mb-1">{cat.name}</p>
                                  <div className="grid grid-cols-7 gap-[2px] justify-items-center">
                                    {filtered.map((emoji) => {
                                      const hasReacted = reactions.some(r => r.user_id === userId && r.emoji === emoji);
                                      return (
                                        <motion.button
                                          key={emoji} type="button"
                                          whileHover={{ scale: 1.22 }} whileTap={{ scale: 0.9 }}
                                          onClick={() => { if (onLockDrag) onLockDrag(); trackEmojiUsage(emoji); onToggleReaction(msg.$id, emoji); onExitDrag(true); }}
                                          className={`text-lg w-9 h-9 rounded-lg flex items-center justify-center select-none transition-colors duration-150
                                          ${hasReacted
                                              ? "bg-primary/30 ring-2 ring-primary ring-offset-1 ring-offset-[#1e1e20] scale-105"
                                              : "hover:bg-white/[0.10]"
                                            }`}
                                        >
                                          {emoji}
                                        </motion.button>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            });
                            return totalMatch === 0
                              ? <p className="text-center text-xs text-white/20 py-8">No results.</p>
                              : rows;
                          })()}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* ── LAYER 2: Context menu ── */}
                  <AnimatePresence>
                    {(dragViewMode === "both" || dragViewMode === "options") && reactionView !== "picker" && (() => {
                      // Menu sits below the emoji bar (or directly below/above bubble if options-only)
                      const barGap = dragViewMode !== "options" ? emojiBarHeight : 6;
                      return (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.9 }}
                          transition={{ type: "spring", stiffness: 480, damping: 34, exit: { type: "tween", ease: "easeIn", duration: 0.12 } }}
                          style={{
                            position: "fixed",
                            pointerEvents: "auto",
                            width: 176,
                            backgroundColor: "#242426",
                            ...(popupAnchor.dir === "up"
                              ? { bottom: window.innerHeight - popupAnchor.top + barGap }
                              : { top: popupAnchor.bottom + barGap }
                            ),
                            ...(popupAnchor.align === "right"
                              ? { right: window.innerWidth - popupAnchor.right }
                              : { left: popupAnchor.left }
                            ),
                          }}
                          className="border border-white/[0.10] rounded-2xl overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,0.55)]"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {/* Reply */}
                          <button
                            onClick={() => { if (onLockDrag) onLockDrag(); onReply({ id: msg.$id, username: msg.username, text: msg.message }); onExitDrag(true); }}
                            className="flex items-center justify-between w-full px-3.5 py-2.5
                            text-[13px] font-medium text-white/85 hover:bg-white/[0.08]
                            active:bg-white/[0.13] transition-colors"
                          >
                            <span>Reply</span>
                            <CornerUpLeft className="w-3.5 h-3.5 text-white/40" />
                          </button>

                          {/* Edit (own messages only, hide for media/images) */}
                          {isMe && !imgSrc && (
                            <button
                              onClick={() => { if (onLockDrag) onLockDrag(); onEdit({ id: msg.$id, text: msg.message }); onExitDrag(true); }}
                              className="flex items-center justify-between w-full px-3.5 py-2.5
                              text-[13px] font-medium text-white/85 hover:bg-white/[0.08]
                              active:bg-white/[0.13] transition-colors"
                            >
                              <span>Edit</span>
                              <Edit3 className="w-3.5 h-3.5 text-white/40" />
                            </button>
                          )}

                          {/* Copy */}
                          <button
                            onClick={() => { if (onLockDrag) onLockDrag(); navigator.clipboard.writeText(stripHtml(msg.message)); onExitDrag(true); }}
                            className="flex items-center justify-between w-full px-3.5 py-2.5
                            text-[13px] font-medium text-white/85 hover:bg-white/[0.08]
                            active:bg-white/[0.13] transition-colors"
                          >
                            <span>Copy</span>
                            <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5 text-white/40"
                              viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                              strokeLinecap="round" strokeLinejoin="round">
                              <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                              <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                            </svg>
                          </button>

                          {/* See Reactions */}
                          {reactions.length > 0 && (
                            <button
                              onClick={() => { if (onLockDrag) onLockDrag(); onSeeReactions(msg.$id); onExitDrag(true); }}
                              className="flex items-center justify-between w-full px-3.5 py-2.5
                              text-[13px] font-medium text-white/85 hover:bg-white/[0.08]
                              active:bg-white/[0.13] transition-colors"
                            >
                              <span>Reactions</span>
                              <Eye className="w-3.5 h-3.5 text-white/40" />
                            </button>
                          )}

                          {/* Divider + Delete */}
                          {(isMe || isAdmin) && (
                            <>
                              <div className="h-px bg-white/[0.07] mx-2" />
                              <button
                                onClick={() => { if (onLockDrag) onLockDrag(); onDeleteConfirm(msg.$id); onExitDrag(); }}
                                className="flex items-center justify-between w-full px-3.5 py-2.5
                                text-[13px] font-semibold text-red-500
                                hover:bg-red-500/[0.10] active:bg-red-500/[0.16] transition-colors"
                              >
                                <span>Delete</span>
                                <Trash2 className="w-3.5 h-3.5 text-red-500/70" />
                              </button>
                            </>
                          )}
                        </motion.div>
                      );
                    })()}
                  </AnimatePresence>
                </div>,
                document.querySelector(".chatroom-root") || document.body
              )}

              {/* ══ LAYER 3: Draggable Container ══ */}
              <motion.div
                drag="x"
                dragDirectionLock
                dragConstraints={isMe ? { left: -45, right: 0 } : { left: 0, right: 45 }}
                dragElastic={0.15}
                style={{ x: dragX, touchAction: "pan-y" }}
                onDragEnd={(event, info) => {
                  const threshold = isMe ? -30 : 30;
                  const triggered = isMe ? info.offset.x < threshold : info.offset.x > threshold;

                  if (triggered) {
                    onReply({ id: msg.$id, username: msg.username, text: msg.message });
                    if (navigator.vibrate) {
                      navigator.vibrate(10);
                    }
                  }
                  // Explicitly animate dragX back to 0 smoothly with standard spring snaps
                  animate(dragX, 0, { type: "spring", stiffness: 600, damping: 30 });
                }}
                className="relative max-w-full"
              >
                {/* Swipe Curved Reply Arrow Indicator (Inside draggable container, adjacent to bubble) */}
                <motion.div
                  style={{
                    opacity: arrowOpacity,
                    scale: arrowScale,
                  }}
                  className={`absolute top-1/2 -translate-y-1/2 pointer-events-none z-10
                    flex items-center justify-center w-5.5 h-5.5 rounded-full
                    bg-white/5 border border-white/10 text-primary
                    ${isMe ? "-right-7" : "-left-7"}`}
                >
                  {isMe ? (
                    <CornerUpLeft className="w-3 h-3 scale-x-[-1]" />
                  ) : (
                    <CornerUpLeft className="w-3 h-3" />
                  )}
                </motion.div>
                {/* ══ LAYER 3.1: The actual bubble ══ */}
                <motion.div
                  onTouchStart={handleTouchStart}
                  onTouchMove={handleTouchMove}
                  onTouchEnd={handleTouchEnd}
                  onTouchCancel={handleTouchEnd}
                  onMouseDown={handleMouseDown}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                  onMouseLeave={handleMouseUp}
                  onClick={handleClick}
                  animate={{
                    scale: lifted ? 1.04 : (isPressing ? 1.04 : 1),
                    y: lifted ? -4 : (isPressing ? -2 : 0),
                  }}
                  transition={{ type: "spring", stiffness: 450, damping: 28 }}
                  style={{
                    touchAction: "pan-y",
                    boxShadow: lifted
                      ? isMe ? "0 8px 32px rgba(220,38,38,0.25)" : "0 8px 32px rgba(0,0,0,0.4)"
                      : "none",
                  }}
                  className={`relative cursor-pointer text-sm max-w-full
                  flex flex-col gap-1 select-none touch-pan-y
                  ${isImgOnly
                      ? "p-0.5 bg-transparent border-0 rounded-2xl overflow-hidden"
                      : isEmojiOnly
                        ? "p-1 bg-transparent border-0"
                        : isMe
                          ? `px-3 pt-2 ${reactions.length > 0 ? "pb-4" : "pb-2"} bg-primary border border-primary/30 text-primary-foreground rounded-2xl rounded-br-sm overflow-hidden`
                          : `px-3 pt-2 ${reactions.length > 0 ? "pb-4" : "pb-2"} bg-white/[0.07] border border-white/[0.06] text-white rounded-2xl rounded-bl-sm overflow-hidden`
                    }
                  ${isHighlighted ? "ring-2 ring-primary/60 ring-offset-1 ring-offset-black rounded-2xl" : ""}
                `}
                >
                  {/* Reply preview */}
                  {hasReply && (
                    <div
                      onClick={(e) => { e.stopPropagation(); onScrollToQuote(msg.reply_to_id); }}
                      className={`border-l-2 pl-2 py-1 rounded-r-md text-[10px] space-y-0.5 cursor-pointer transition-colors
                      ${isMe
                          ? "border-white/40 bg-black/15 hover:bg-black/25 text-white/70"
                          : "border-primary/50 bg-primary/[0.08] hover:bg-primary/[0.14] text-white/50"
                        }`}
                    >
                      <p className={`font-bold text-[9px] ${isMe ? "text-white/80" : "text-primary"}`}>@{msg.reply_to_user}</p>
                      <p className="truncate max-w-[180px] italic">{msg.reply_to_msg}</p>
                    </div>
                  )}

                  {/* Image */}
                  {imgSrc && (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); if (!isThisDragged) onImageClick(imgSrc); }}
                      className="relative group/img block rounded-xl overflow-hidden"
                    >
                      <img
                        src={imgSrc}
                        alt="Shared"
                        className="max-w-[220px] max-h-[280px] w-auto h-auto object-cover rounded-xl block select-none pointer-events-none"
                        loading="lazy"
                        draggable={false}
                        style={{
                          WebkitUserDrag: "none",
                          WebkitTouchCallout: "none",
                          userSelect: "none"
                        }}
                      />
                      <div className="absolute inset-0 bg-black/0 group-hover/img:bg-black/30 transition-all rounded-xl hidden md:flex items-center justify-center">
                        <ZoomIn className="h-6 w-6 text-white opacity-0 group-hover/img:opacity-100 transition-opacity drop-shadow-lg" />
                      </div>
                    </button>
                  )}

                  {/* Text — emoji-only messages render large & bare */}
                  {!isImgOnly && !imgSrc && (
                    isEmojiOnly
                      ? <p className="leading-none whitespace-pre-wrap" style={{ fontSize: "2.6rem", lineHeight: 1.15 }}>{rawText}</p>
                      : <p className="text-xs leading-relaxed whitespace-pre-wrap break-words">{renderMessageText(msg.message)}</p>
                  )}
                  {imgSrc && !isImgOnly && (
                    <p className="text-xs leading-relaxed whitespace-pre-wrap break-words mt-1">
                      {renderMessageText(stripHtml(msg.message.replace(/<p><img[^>]*><\/p>/g, "")).trim())}
                    </p>
                  )}
                </motion.div>

                {/* ══ Reaction count pill (overlaps bottom of bubble) ══ */}
                {reactions.length > 0 && (
                  <div
                    onClick={(e) => { e.stopPropagation(); onSeeReactions(msg.$id); }}
                    className={`absolute z-20 -bottom-2.5
                    flex items-center gap-1
                    bg-[#1e1e20] border border-white/[0.10] hover:border-white/25
                    px-1.5 py-0.5 rounded-full shadow-lg
                    cursor-pointer hover:scale-105 active:scale-95 transition-all
                    text-xs select-none text-white/90
                    ${isMe ? "left-3" : "right-3"}`}
                  >
                    <span className="drop-shadow-sm select-none text-sm leading-none">{reactions[0]?.emoji}</span>
                    {reactions.length > 1 && (
                      <span className="text-[10px] font-semibold text-white/55 pl-0.5 select-none">+{reactions.length - 1}</span>
                    )}
                  </div>
                )}
              </motion.div>
            </div>{/* end bubble wrapper */}

          {/* ── Desktop hover action buttons ── */}
          <div className={`hidden md:flex opacity-0 group-hover:opacity-100 items-center gap-0.5
            transition-all duration-150 shrink-0 self-center
            ${isMe ? "flex-row-reverse" : "flex-row"}`}>
            <button
              onClick={(e) => { e.stopPropagation(); onReply({ id: msg.$id, username: msg.username, text: msg.message }); }}
              className="p-1.5 rounded-lg text-white/30 hover:text-white hover:bg-white/[0.08] transition-all"
            >
              <CornerUpLeft className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onEnterDrag(msg.$id, "reactions"); }}
              className="p-1.5 rounded-lg text-white/30 hover:text-white hover:bg-white/[0.08] transition-all"
              title="React to message"
            >
              <Smile className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onEnterDrag(msg.$id, "options"); }}
              className="p-1.5 rounded-lg text-white/30 hover:text-white hover:bg-white/[0.08] transition-all"
              title="Message options"
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Tapped Timestamp (Instagram-style smooth slide out) */}
        <AnimatePresence>
          {showLocalTime && (
            <motion.div
              initial={{ opacity: 0, height: 0, marginTop: 0 }}
              animate={{ opacity: 1, height: "auto", marginTop: 3 }}
              exit={{ opacity: 0, height: 0, marginTop: 0 }}
              style={{ overflow: "hidden" }}
              className={`text-[8.5px] font-bold text-white/25 px-1 select-none ${isMe ? "text-right" : "text-left"}`}
            >
              {time}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Edited label */}
        {isEdited && (
          <div className={`text-[10px] text-white/40 font-medium italic mt-1 px-1 select-none ${isMe ? "text-right" : "text-left"}`}>
            (edited)
          </div>
        )}

        {/* Seen avatars */}
        {isMe && seenByList?.length > 0 && (
          <div className="relative pr-1">
            <SeenAvatars seenBy={seenByList} currentUserId={userId} />
          </div>
        )}
      </div>
    </div>
  );
});

// Custom comparator for custom React.memo wrapper
const compareMessageBubble = (prev, next) => {
  // Primitives
  if (prev.isMe !== next.isMe) return false;
  if (prev.isAdmin !== next.isAdmin) return false;
  if (prev.userId !== next.userId) return false;
  if (prev.isHighlighted !== next.isHighlighted) return false;
  if (prev.isThisDragged !== next.isThisDragged) return false;
  if (prev.dragViewMode !== next.dragViewMode) return false;
  if (prev.isGrouped !== next.isGrouped) return false;
  if (prev.isLastInGroup !== next.isLastInGroup) return false;

  // Msg details
  if (prev.msg.$id !== next.msg.$id) return false;
  if (prev.msg.$updatedAt !== next.msg.$updatedAt) return false;
  if (prev.msg.message !== next.msg.message) return false;
  if (prev.msg.edited !== next.msg.edited) return false;
  if (prev.msg.is_edited !== next.msg.is_edited) return false;

  // Key-based comparisons (avoid looping arrays on render)
  if (prev.reactionsKey !== next.reactionsKey) return false;
  if (prev.seenByListKey !== next.seenByListKey) return false;

  return true;
};

const MessageBubbleMemo = memo(MessageBubble, compareMessageBubble);

/* ─── Typing indicator row ───────────────────────────────────── */
function TypingIndicator({ typers }) {
  if (!typers.length) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }}
      transition={{ duration: 0.2 }}
      className="flex items-center gap-2 px-1 mr-auto"
    >
      {/* tiny avatar stack */}
      <div className="flex -space-x-1.5">
        {typers.slice(0, 3).map((t) => (
          <div key={t.user_id} className="w-8 h-8 rounded-full overflow-hidden border-2 border-[#0d0d0e] bg-white/10 flex items-center justify-center shrink-0">
            {t.avatar_url
              ? <img src={t.avatar_url} alt="" className="w-full h-full object-cover" />
              : <span className="text-[9px] font-bold text-primary">{t.username?.charAt(0).toUpperCase()}</span>
            }
          </div>
        ))}
      </div>
      {/* bubble */}
      <div className="bg-white/[0.07] border border-white/[0.06] rounded-full px-3.5 py-2 flex items-center justify-center">
        <TypingDots />
      </div>
    </motion.div>
  );
}

/* ─── Main Chatroom ──────────────────────────────────────────── */
export function Chatroom() {
  const { user, profile } = useAuthStore();
  const navigate = useNavigate();
  const { showSuccess, showError } = useToast();

  const triggerAuthModal = useCallback(() => {
    window.dispatchEvent(new CustomEvent("trigger-auth-modal", { detail: { title: "Sign in to use Chatroom" } }));
  }, []);

  const scrollContainerRef = useRef(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const textareaRef = useRef(null);
  const giphyContainerRef = useRef(null);
  const imageInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const typingTimerRef = useRef(null);
  const typingDocIdRef = useRef(null);
  const typingEnabled = useRef(true);   // default true for native app resilience
  const seenEnabled = useRef(true);   // default true for native app resilience
  const reactionsEnabled = useRef(true); // default true for native app resilience

  const [messages, setMessages] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [messageText, setMessageText] = useState("");
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [newMessagesCount, setNewMessagesCount] = useState(0);
  const [latestNewMessage, setLatestNewMessage] = useState(null);

  // Mention States
  const [mentionSearch, setMentionSearch] = useState("");
  const [mentionSuggestions, setMentionSuggestions] = useState([]);
  const [showMentions, setShowMentions] = useState(false);
  const [mentionIndex, setMentionIndex] = useState(-1);

  // Pagination States
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const [showGiphy, setShowGiphy] = useState(false);
  const [giphySearch, setGiphySearch] = useState("");
  const [giphyGifs, setGiphyGifs] = useState([]);
  const [loadingGiphy, setLoadingGiphy] = useState(false);
  const [giphyError, setGiphyError] = useState("");
  const [activeGiphyCategory, setActiveGiphyCategory] = useState("trending");
  const giphyDragControls = useDragControls();

  const [replyingTo, setReplyingTo] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);
  const [editingImageSrc, setEditingImageSrc] = useState(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState(null);
  const [deleteConfirmMsgId, setDeleteConfirmMsgId] = useState(null);

  // Drag mode
  const [draggedMsgId, setDraggedMsgId] = useState(null); // id or null
  const [dragViewMode, setDragViewMode] = useState("both"); // "both" | "reactions" | "options"
  const globalHoldTimerRef = useRef(null);

  const [pendingImageFile, setPendingImageFile] = useState(null);
  const [pendingImageUrl, setPendingImageUrl] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);

  const [lightboxSrc, setLightboxSrc] = useState(null);

  // Typing, seen & emoji reactions
  const [typers, setTypers] = useState([]);
  const [seenMap, setSeenMap] = useState({}); // msgId → [{user_id, username, avatar_url}]
  const [reactionsMap, setReactionsMap] = useState({}); // msgId → [{ $id, message_id, user_id, username, emoji, avatar_url }]
  const [reactionsModalMsgId, setReactionsModalMsgId] = useState(null);
  const [activeReactionsTab, setActiveReactionsTab] = useState("All");
  const [isTyping, setIsTyping] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  const EMPTY_ARRAY = useMemo(() => [], []);
  const messagesRef = useRef(messages);
  useEffect(() => { messagesRef.current = messages; }, [messages]);
  const pendingImageUrlRef = useRef("");

  useEffect(() => {
    pendingImageUrlRef.current = pendingImageUrl;
  }, [pendingImageUrl]);

  const lastMyMsgId = useMemo(() => {
    return [...messages].reverse().find(m => m.user_id === user?.$id)?.$id;
  }, [messages, user?.$id]);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Auto-grow textarea height dynamically based on content text
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [messageText]);

  const DRAFT_KEY = "nakli_bkp_chat_draft";

  // Restore draft on mount (works on web + Android WebView via localStorage)
  useEffect(() => {
    try {
      const savedDraft = localStorage.getItem(DRAFT_KEY);
      if (savedDraft) setMessageText(savedDraft);
    } catch { /* storage unavailable */ }
  }, []);

  // Persist draft on every keystroke (only when not in edit mode)
  // Cleared explicitly on send — no appStateChange needed (avoids crash loop in Capacitor)
  useEffect(() => {
    if (!editingMessage) {
      try {
        if (messageText) {
          localStorage.setItem(DRAFT_KEY, messageText);
        } else {
          localStorage.removeItem(DRAFT_KEY);
        }
      } catch { /* storage unavailable */ }
    }
  }, [messageText, editingMessage]);

  const isManualCloseRef = useRef(false);
  const showGiphyRef = useRef(showGiphy);
  const lightboxSrcRef = useRef(lightboxSrc);
  const dragLockRef = useRef(false);
  const programmaticScrollRef = useRef(false);
  const lockDragBriefly = useCallback(() => {
    dragLockRef.current = true;
    const release = () => { dragLockRef.current = false; };
    requestAnimationFrame(() => requestAnimationFrame(release));
  }, []);

  // Track active page + broadcast to SW (Gate 4)
  useEffect(() => {
    const notifySW = (active) => {
      if (Capacitor.isNativePlatform()) return;
      navigator.serviceWorker?.ready.then(reg => {
        reg.active?.postMessage({ type: "CHATROOM_ACTIVE", active });
      }).catch(() => {});
    };
    notifySW(true);

    const handleVisibility = () => notifySW(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      notifySW(false);
      document.removeEventListener("visibilitychange", handleVisibility);
      if (globalHoldTimerRef.current) clearTimeout(globalHoldTimerRef.current);
      clearTimeout(typingTimerRef.current);
      if (typingDocIdRef.current) {
        tryAppwrite(() => databases.deleteDocument(DB, TYPING, typingDocIdRef.current));
      }
      if (pendingImageUrlRef.current?.startsWith("blob:")) {
        URL.revokeObjectURL(pendingImageUrlRef.current);
      }
    };
  }, []);

  // Keep the ref in sync
  useEffect(() => {
    showGiphyRef.current = showGiphy;
  }, [showGiphy]);

  useEffect(() => {
    lightboxSrcRef.current = lightboxSrc;
  }, [lightboxSrc]);

  // Capturing back gesture handler to cleanly close GIPHY bottom sheet or Image Lightbox
  useEffect(() => {
    if (!isMobile) return;

    const handlePopState = (e) => {
      if (isManualCloseRef.current) {
        isManualCloseRef.current = false;
        e.stopImmediatePropagation();
        return;
      }

      if (lightboxSrcRef.current) {
        e.stopImmediatePropagation();
        setLightboxSrc(null);
        return;
      }

      if (showGiphyRef.current) {
        e.stopImmediatePropagation();
        setShowGiphy(false);
      }
    };

    window.addEventListener("popstate", handlePopState, true);
    return () => {
      window.removeEventListener("popstate", handlePopState, true);
    };
  }, [isMobile]);

  // Push dummy state to window history when GIPHY bottom sheet is shown
  useEffect(() => {
    if (!isMobile) return;

    if (showGiphy) {
      if (!window.history.state?.giphyOpen) {
        window.history.pushState({ giphyOpen: true }, "");
      }
    } else {
      if (window.history.state?.giphyOpen) {
        isManualCloseRef.current = true;
        window.history.back();
      }
    }
  }, [showGiphy, isMobile]);

  // Push dummy state to window history when Image Lightbox is shown
  useEffect(() => {
    if (!isMobile) return;

    if (lightboxSrc) {
      if (!window.history.state?.lightboxOpen) {
        window.history.pushState({ lightboxOpen: true }, "");
      }
    } else {
      if (window.history.state?.lightboxOpen) {
        isManualCloseRef.current = true;
        window.history.back();
      }
    }
  }, [lightboxSrc, isMobile]);

  // Fetch mention suggestions
  useEffect(() => {
    if (!showMentions) {
      setMentionSuggestions([]);
      return;
    }
    const delayDebounce = setTimeout(async () => {
      try {
        const q = mentionSearch.trim().toLowerCase();
        const response = await databases.listDocuments(DB, "users", [
          ...(q ? [Query.contains("username", q)] : []),
          Query.limit(5)
        ]);
        const filtered = response.documents.filter(u => u.username);
        setMentionSuggestions(filtered);
        setMentionIndex(prev => Math.min(prev, filtered.length - 1));
      } catch (err) {
        console.error("Mention search failed:", err);
      }
    }, 150);
    return () => clearTimeout(delayDebounce);
  }, [mentionSearch, showMentions]);

  // Insert mention into message text
  const handleSelectMention = useCallback((username) => {
    if (!inputRef.current) return;
    const value = messageText;
    const selectionStart = inputRef.current.selectionStart || 0;
    const prefix = value.substring(0, selectionStart);
    const suffix = value.substring(selectionStart);

    const match = prefix.match(/\B@([a-zA-Z0-9_]*)$/);
    if (match) {
      const matchIndex = match.index;
      const newPrefix = prefix.substring(0, matchIndex) + `@${username} `;
      const newValue = newPrefix + suffix;
      setMessageText(newValue);
      setShowMentions(false);
      setMentionSuggestions([]);
      setMentionIndex(-1);

      const newCursorPos = newPrefix.length;
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.setSelectionRange(newCursorPos, newCursorPos);
        }
      }, 50);
    }
  }, [messageText]);

  // Global Hold Handlers to guarantee mobile scrolling and prevent overlapping timers
  const cancelGlobalHold = useCallback(() => {
    if (globalHoldTimerRef.current) {
      clearTimeout(globalHoldTimerRef.current);
      globalHoldTimerRef.current = null;
    }
  }, []);

  const handleStartHold = useCallback((msgId) => {
    if (!user) {
      triggerAuthModal();
      return;
    }
    cancelGlobalHold();
    globalHoldTimerRef.current = setTimeout(() => {
      setDragViewMode("both");
      lockDragBriefly();
      setDraggedMsgId(msgId);
      if (navigator.vibrate) {
        navigator.vibrate([10]); // Native iOS/Android long press feedback
      }
    }, 350);
  }, [cancelGlobalHold, lockDragBriefly]);

  const handleEnterDrag = useCallback((id, mode = "both") => {
    if (!user) {
      triggerAuthModal();
      return;
    }
    lockDragBriefly();
    setDragViewMode(mode);
    setDraggedMsgId(id);
  }, [lockDragBriefly]);

  const handleExitDrag = useCallback((force = false) => {
    if (dragLockRef.current && force !== true) return;
    setDraggedMsgId(null);
  }, []);

  const handleReply = useCallback((r) => {
    if (!user) {
      triggerAuthModal();
      return;
    }
    setReplyingTo(r);
    setEditingMessage(null);
    setDraggedMsgId(null);
  }, []);

  const handleEditInit = useCallback((msgInfo) => {
    if (!user) {
      triggerAuthModal();
      return;
    }
    setEditingMessage(msgInfo);

    const imgMatch = msgInfo.text.match(/<img[^>]+src="([^">]+)"/);
    if (imgMatch) {
      setEditingImageSrc(imgMatch[1]);
      const cleanedText = msgInfo.text.replace(/<p><img[^>]+><\/p>/g, "").replace(/<img[^>]+>/g, "").trim();
      setMessageText(stripHtml(cleanedText));
    } else {
      setEditingImageSrc(null);
      setMessageText(stripHtml(msgInfo.text));
    }

    setReplyingTo(null);
  }, []);

  const handleEdit = useCallback((e) => {
    handleEditInit(e);
    setDraggedMsgId(null);
  }, [handleEditInit]);

  const handleImageClick = useCallback((src) => {
    setLightboxSrc(src);
  }, []);

  const handleOpenReactionsModal = useCallback((msgId) => {
    setActiveReactionsTab("All");
    setReactionsModalMsgId(msgId);
  }, []);

  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin" || profile?.role === "moderator";

  // Pagination loading
  const loadOlderMessages = useCallback(async () => {
    if (loadingMore || !hasMore || messagesRef.current.length === 0) return;
    if (document.querySelector(".chat-messages")?.classList.contains("drag-active")) return;
    setLoadingMore(true);

    const el = scrollContainerRef.current;
    const oldScrollHeight = el ? el.scrollHeight : 0;
    const oldScrollTop = el ? el.scrollTop : 0;

    try {
      const oldestMsg = messagesRef.current[0];
      const limit = 40;
      const res = await databases.listDocuments(DB, CHAT, [
        Query.orderDesc("created_at"),
        Query.cursorAfter(oldestMsg.$id),
        Query.limit(limit),
      ]);

      if (res.documents.length === 0) {
        setHasMore(false);
        setLoadingMore(false);
        return;
      }

      const olderMessages = [...res.documents].reverse();

      flushSync(() => {
        setMessages(prev => {
          const existingIds = new Set(prev.map(m => m.$id));
          const filteredOlder = olderMessages.filter(m => !existingIds.has(m.$id));
          return sortMessages([...filteredOlder, ...prev]);
        });
      });

      if (res.documents.length < limit) {
        setHasMore(false);
      }

      if (scrollContainerRef.current) {
        const newScrollHeight = scrollContainerRef.current.scrollHeight;
        const diff = newScrollHeight - oldScrollHeight;
        programmaticScrollRef.current = true;
        scrollContainerRef.current.scrollTop = oldScrollTop + diff;
        requestAnimationFrame(() => { programmaticScrollRef.current = false; });
      }

    } catch (e) {
      console.error("Failed to load older messages:", e);
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, hasMore]);

  const handleScroll = useCallback((e) => {
    cancelGlobalHold();
    if (draggedMsgId && !dragLockRef.current && !programmaticScrollRef.current) {
      setDraggedMsgId(null);
    }
    const el = e.currentTarget;
    if (el.scrollTop <= 40 && hasMore && !loadingMore && !loadingHistory && messagesRef.current.length > 0) {
      loadOlderMessages();
    }

    const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const isScrolledUp = distanceToBottom > 300;
    setShowScrollBottom(isScrolledUp);

    if (distanceToBottom < 50) {
      setNewMessagesCount(0);
      setLatestNewMessage(null);
    }
  }, [cancelGlobalHold, hasMore, loadingMore, loadingHistory, loadOlderMessages, draggedMsgId]);

  const scrollToBottom = useCallback(() => {
    if (scrollContainerRef.current) {
      programmaticScrollRef.current = true;
      scrollContainerRef.current.scrollTo({
        top: scrollContainerRef.current.scrollHeight,
        behavior: "smooth"
      });
      setShowScrollBottom(false);
      setNewMessagesCount(0);
      setLatestNewMessage(null);
      setTimeout(() => { programmaticScrollRef.current = false; }, 600);
    }
  }, []);

  /* ── Keyboard resizing & scroll synchronization (Instagram behavior) ── */
  useEffect(() => {
    const isMobile = window.innerWidth < 768;
    if (!isMobile) return;

    const vv = window.visualViewport;
    if (!vv) return;

    const rootEl = document.querySelector(".chatroom-root");

    const onViewportChange = () => {
      if (!rootEl) return;
      
      // Determine if the user was near the bottom before the height change
      let wasNearBottom = false;
      if (scrollContainerRef.current) {
        const el = scrollContainerRef.current;
        const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
        wasNearBottom = distanceToBottom < 150;
      }
      
      const height = vv.height;
      const offsetTop = vv.offsetTop;
      
      // Set height and top position to match the visual viewport exactly (forces override of CSS !important rules)
      rootEl.style.setProperty("height", `${height}px`, "important");
      rootEl.style.setProperty("top", `${offsetTop}px`, "important");
      
      // Force scroll to bottom when keyboard opens to keep conversation history in view only if the user was already near the bottom
      if (wasNearBottom) {
        requestAnimationFrame(() => {
          if (scrollContainerRef.current) {
            programmaticScrollRef.current = true;
            scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
            requestAnimationFrame(() => { programmaticScrollRef.current = false; });
          }
        });
      }
    };

    // Listen to both resize and scroll on visualViewport to ensure instantaneous feedback
    vv.addEventListener("resize", onViewportChange);
    vv.addEventListener("scroll", onViewportChange);
    
    // Initial call
    onViewportChange();

    return () => {
      vv.removeEventListener("resize", onViewportChange);
      vv.removeEventListener("scroll", onViewportChange);
      
      if (rootEl) {
        rootEl.style.removeProperty("height");
        rootEl.style.removeProperty("top");
      }
    };
  }, []);

  /* ── Fetch history ── */
  useEffect(() => {
    const run = async () => {
      try {
        const limit = 40;
        const res = await databases.listDocuments(DB, CHAT, [
          Query.orderDesc("created_at"), Query.limit(limit),
        ]);
        setMessages(sortMessages(res.documents));
        if (res.documents.length < limit) {
          setHasMore(false);
        }
      } catch (e) { console.error("chat history:", e); }
      finally { setLoadingHistory(false); }
    };
    run();
  }, []);

  /* ── Fetch seen (graceful) ── */
  useEffect(() => {
    if (loadingHistory) return;
    const run = async () => {
      const res = await tryAppwrite(() =>
        databases.listDocuments(DB, SEEN, [Query.limit(200)])
      );
      if (!res) return; // collection doesn't exist yet
      seenEnabled.current = true;
      const map = {};
      res.documents.forEach((doc) => {
        if (!map[doc.message_id]) map[doc.message_id] = [];
        map[doc.message_id].push({ user_id: doc.user_id, username: doc.username, avatar_url: doc.avatar_url || "" });
      });
      setSeenMap(map);
    };
    run();
  }, [loadingHistory]);

  /* ── Fetch reactions (graceful) ── */
  useEffect(() => {
    if (loadingHistory) return;
    const run = async () => {
      const res = await tryAppwrite(() =>
        databases.listDocuments(DB, "chatroom_reactions", [Query.limit(1000)])
      );
      if (!res) return; // collection doesn't exist yet
      reactionsEnabled.current = true;
      const map = {};
      res.documents.forEach((doc) => {
        if (!map[doc.message_id]) map[doc.message_id] = [];
        map[doc.message_id].push(doc);
      });
      setReactionsMap(map);
    };
    run();
  }, [loadingHistory]);

  /* ── Check if typing collection exists ── */
  useEffect(() => {
    const run = async () => {
      const res = await tryAppwrite(() =>
        databases.listDocuments(DB, TYPING, [Query.limit(1)])
      );
      if (res !== null) typingEnabled.current = true;
    };
    run();
  }, []);

  /* ── Mark last message seen ── */
  useEffect(() => {
    if (!user || loadingHistory || !messages.length || !seenEnabled.current) return;
    const lastMsg = messages[messages.length - 1];
    if (!lastMsg || lastMsg.user_id === user.$id) return;
    const run = async () => {
      const existing = await tryAppwrite(() =>
        databases.listDocuments(DB, SEEN, [
          Query.equal("message_id", lastMsg.$id),
          Query.equal("user_id", user.$id),
          Query.limit(1),
        ])
      );
      if (!existing || existing.documents.length) return;
      await tryAppwrite(() =>
        databases.createDocument(DB, SEEN, ID.unique(), {
          message_id: lastMsg.$id,
          user_id: user.$id,
          username: profile?.username || user.name,
          avatar_url: profile?.avatar_url || "",
          seen_at: new Date().toISOString(),
        })
      );
    };
    run();
  }, [messages, loadingHistory, user, profile]);

  /* ── Scroll to bottom after initial load ── */
  useEffect(() => {
    if (!loadingHistory && scrollContainerRef.current) {
      setTimeout(() => {
        if (scrollContainerRef.current) {
          programmaticScrollRef.current = true;
          scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
          requestAnimationFrame(() => { programmaticScrollRef.current = false; });
        }
      }, 80);
    }
  }, [loadingHistory]);

  /* ── Realtime subscriptions ── */
  useEffect(() => {
    // Messages
    const unsubMsg = client.subscribe(
      `databases.${DB}.collections.${CHAT}.documents`,
      ({ events, payload }) => {
        if (!events?.length) return;
        if (events.some(e => e.endsWith(".create"))) {
          setMessages(prev => {
            if (prev.some(m => m.$id === payload.$id)) return prev;
            return sortMessages([...prev, payload]);
          });
          setTimeout(() => {
            if (!scrollContainerRef.current) return;
            const el = scrollContainerRef.current;
            const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
            const isNearBottom = distanceToBottom < 140;
            const isMyMessage = payload.user_id === user?.$id;

            if (isMyMessage) {
              // Always smooth scroll for own messages
              programmaticScrollRef.current = true;
              el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
              setTimeout(() => { programmaticScrollRef.current = false; }, 800);
            } else if (isNearBottom) {
              // Other people's messages when near bottom — smooth so it feels native
              programmaticScrollRef.current = true;
              el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
              setTimeout(() => { programmaticScrollRef.current = false; }, 800);
            } else {
              // Scrolled far up — just increment badge, don't scroll at all
              setNewMessagesCount(c => c + 1);
              setLatestNewMessage(payload);
            }
          }, 60);
        } else if (events.some(e => e.endsWith(".delete"))) {
          setMessages(prev => prev.filter(m => m.$id !== payload.$id));
        } else if (events.some(e => e.endsWith(".update"))) {
          setMessages(prev => prev.map(m => m.$id === payload.$id ? payload : m));
        }
      }
    );

    // Typing (graceful – subscribe won't throw even if collection missing, but we skip updates if not enabled)
    let unsubTyping = () => { };
    try {
      unsubTyping = client.subscribe(
        `databases.${DB}.collections.${TYPING}.documents`,
        ({ events, payload }) => {
          if (!typingEnabled.current || !events?.length) return;
          if (payload.user_id === user?.$id) return;
          if (events.some(e => e.endsWith(".create") || e.endsWith(".update"))) {
            setTypers(prev => {
              const filtered = prev.filter(t => t.user_id !== payload.user_id && (Date.now() - new Date(t.updated_at).getTime() < 8000));
              return payload.is_typing
                ? [...filtered, { user_id: payload.user_id, username: payload.username, avatar_url: payload.avatar_url || "", updated_at: payload.updated_at }]
                : filtered;
            });
          } else if (events.some(e => e.endsWith(".delete"))) {
            setTypers(prev => prev.filter(t => t.user_id !== payload.user_id && (Date.now() - new Date(t.updated_at).getTime() < 8000)));
          }
        }
      );
    } catch { /* subscription may fail silently */ }

    // Seen (graceful)
    let unsubSeen = () => { };
    try {
      unsubSeen = client.subscribe(
        `databases.${DB}.collections.${SEEN}.documents`,
        ({ events, payload }) => {
          if (!seenEnabled.current || !events?.length) return;
          if (events.some(e => e.endsWith(".create"))) {
            setSeenMap(prev => {
              const existing = prev[payload.message_id] || [];
              if (existing.some(s => s.user_id === payload.user_id)) return prev;
              return {
                ...prev,
                [payload.message_id]: [...existing, {
                  user_id: payload.user_id,
                  username: payload.username,
                  avatar_url: payload.avatar_url || "",
                }],
              };
            });
          }
        }
      );
    } catch { /* silent */ }

    // Reactions (graceful)
    let unsubReactions = () => { };
    try {
      unsubReactions = client.subscribe(
        `databases.${DB}.collections.chatroom_reactions.documents`,
        ({ events, payload }) => {
          if (!reactionsEnabled.current || !events?.length) return;
          if (events.some(e => e.endsWith(".create"))) {
            setReactionsMap(prev => {
              const existing = prev[payload.message_id] || [];
              if (existing.some(r => r.$id === payload.$id)) return prev;
              return {
                ...prev,
                [payload.message_id]: [...existing, payload],
              };
            });
          } else if (events.some(e => e.endsWith(".delete"))) {
            setReactionsMap(prev => {
              const existing = prev[payload.message_id] || [];
              return {
                ...prev,
                [payload.message_id]: existing.filter(r => r.$id !== payload.$id),
              };
            });
          } else if (events.some(e => e.endsWith(".update"))) {
            setReactionsMap(prev => {
              const existing = prev[payload.message_id] || [];
              return {
                ...prev,
                [payload.message_id]: existing.map(r => r.$id === payload.$id ? payload : r),
              };
            });
          }
        }
      );
    } catch { /* silent */ }

    return () => { unsubMsg(); unsubTyping(); unsubSeen(); unsubReactions(); };
  }, [user]);

  // Client-side self-healing: remove any typers whose updated_at is older than 8s, checked every 2s (B3)
  useEffect(() => {
    if (!typers.length) return;
    const interval = setInterval(() => {
      setTypers(prev => prev.filter(t => {
        if (!t.updated_at) return false;
        const age = Date.now() - new Date(t.updated_at).getTime();
        return age < 8000;
      }));
    }, 2000);
    return () => clearInterval(interval);
  }, [typers.length]);

  /* ── Typing management ── */
  const setTypingStatus = useCallback(async (typing) => {
    if (!user || !typingEnabled.current) return;
    const payload = {
      user_id: user.$id,
      username: profile?.username || user.name,
      avatar_url: profile?.avatar_url || "",
      is_typing: typing,
      updated_at: new Date().toISOString(),
    };
    if (typingDocIdRef.current) {
      const res = await tryAppwrite(() => databases.updateDocument(DB, TYPING, typingDocIdRef.current, payload));
      if (!res) typingDocIdRef.current = null; // doc disappeared
    } else if (typing) {
      const doc = await tryAppwrite(() => databases.createDocument(DB, TYPING, ID.unique(), payload));
      if (doc) typingDocIdRef.current = doc.$id;
    }
  }, [user, profile]);

  const handleInputChange = (e) => {
    if (!user) {
      triggerAuthModal();
      return;
    }
    const value = e.target.value;
    setMessageText(value);
    if (!isTyping) { setIsTyping(true); setTypingStatus(true); }
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => { setIsTyping(false); setTypingStatus(false); }, 2500);

    // Mention detection
    const selectionStart = e.target.selectionStart || 0;
    const prefix = value.substring(0, selectionStart);
    const match = prefix.match(/\B@([a-zA-Z0-9_]*)$/);
    if (match) {
      const q = match[1];
      setMentionSearch(q);
      setShowMentions(true);
    } else {
      setShowMentions(false);
      setMentionSuggestions([]);
    }
  };

  const handleInputKeyDown = (e) => {
    if (!user) {
      e.preventDefault();
      triggerAuthModal();
      return;
    }
    const isMobileOrTablet = isMobile || /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    if (showMentions && mentionSuggestions.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setMentionIndex(prev => (prev + 1) % mentionSuggestions.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setMentionIndex(prev => (prev - 1 + mentionSuggestions.length) % mentionSuggestions.length);
      } else if (e.key === "Enter") {
        if (mentionIndex >= 0 && mentionIndex < mentionSuggestions.length) {
          e.preventDefault();
          handleSelectMention(mentionSuggestions[mentionIndex].username);
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        setShowMentions(false);
      }
    }

    if (e.key === "Enter" && !e.shiftKey && !isMobileOrTablet && !e.defaultPrevented) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  /* ── Giphy ── */
  useEffect(() => {
    if (!showGiphy) return;

    if (activeGiphyCategory === "recent" && !giphySearch.trim()) {
      try {
        const list = JSON.parse(localStorage.getItem("bkp_recent_gifs") || "[]");
        setGiphyGifs(list);
        setLoadingGiphy(false);
        setGiphyError("");
      } catch (e) {
        setGiphyGifs([]);
      }
      return;
    }

    const run = async () => {
      setLoadingGiphy(true); setGiphyError("");
      try {
        let url = "";
        if (giphySearch.trim()) {
          url = `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_KEY}&q=${encodeURIComponent(giphySearch)}&limit=20&rating=pg-13`;
        } else if (activeGiphyCategory === "trending") {
          url = `https://api.giphy.com/v1/gifs/trending?api_key=${GIPHY_KEY}&limit=20&rating=pg-13`;
        } else {
          url = `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_KEY}&q=${encodeURIComponent(activeGiphyCategory)}&limit=20&rating=pg-13`;
        }
        const res = await fetch(url);
        if (!res.ok) throw new Error(`${res.status}`);
        const data = await res.json();
        setGiphyGifs(data.data || []);
      } catch (e) { setGiphyError("Could not load GIFs."); }
      finally { setLoadingGiphy(false); }
    };
    const t = setTimeout(run, 380);
    return () => clearTimeout(t);
  }, [giphySearch, activeGiphyCategory, showGiphy]);

  /* ── Image handling ── */
  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (pendingImageUrl?.startsWith("blob:")) URL.revokeObjectURL(pendingImageUrl);
    setPendingImageFile(file);
    const url = URL.createObjectURL(file);
    setPendingImageUrl(url);
    pendingImageUrlRef.current = url;
    if (imageInputRef.current) imageInputRef.current.value = "";
    if (cameraInputRef.current) cameraInputRef.current.value = "";
  };
  const handleCancelImage = () => {
    if (pendingImageUrl?.startsWith("blob:")) URL.revokeObjectURL(pendingImageUrl);
    setPendingImageFile(null);
    setPendingImageUrl("");
    pendingImageUrlRef.current = "";
  };
  const getPublicIdFromUrl = (url) => {
    if (!url?.includes("cloudinary.com")) return null;
    try {
      const parts = url.split("/");
      const idx = parts.indexOf("upload");
      return idx === -1 ? null : parts.slice(idx + 2).join("/").replace(/\.[^/.]+$/, "");
    } catch { return null; }
  };
  const deleteFromCloudinary = async (publicId) => {
    const { VITE_CLOUDINARY_CLOUD_NAME: cn, VITE_CLOUDINARY_API_KEY: ak, VITE_CLOUDINARY_API_SECRET: as } = import.meta.env;
    if (!cn || !ak || !as) return;
    const ts = Math.round(Date.now() / 1000);
    const msg = `public_id=${publicId}&timestamp=${ts}${as}`;
    try {
      const buf = await window.crypto.subtle.digest("SHA-1", new TextEncoder().encode(msg));
      const sig = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
      const fd = new FormData();
      fd.append("public_id", publicId); fd.append("api_key", ak);
      fd.append("timestamp", ts); fd.append("signature", sig);
      await fetch(`https://api.cloudinary.com/v1_1/${cn}/image/destroy`, { method: "POST", body: fd });
    } catch { /* silent */ }
  };

  /* ── Send message ── */
  const handleSendMessage = async (e) => {
    e?.preventDefault();
    if (!user) {
      triggerAuthModal();
      return;
    }
    if (uploadingImage) return; // early upload guard
    const trimmed = messageText.trim();
    if (!trimmed && !pendingImageFile) return;

    clearTimeout(typingTimerRef.current);
    setIsTyping(false); setTypingStatus(false);

    if (editingMessage) {
      try {
        let body = trimmed;
        if (editingImageSrc) {
          const tag = `<p><img src="${editingImageSrc}" alt="img" /></p>`;
          body = trimmed ? `${trimmed}\n${tag}` : tag;
        }

        try {
          await databases.updateDocument(DB, CHAT, editingMessage.id, {
            message: body,
            edited: true
          });
        } catch (updateErr) {
          // If Appwrite collection doesn't support the 'edited' attribute, retry with 'is_edited' or just updating the message text
          if (updateErr.message?.includes("Unknown attribute") || updateErr.message?.includes("structure")) {
            try {
              await databases.updateDocument(DB, CHAT, editingMessage.id, {
                message: body,
                is_edited: true
              });
            } catch (err2) {
              await databases.updateDocument(DB, CHAT, editingMessage.id, {
                message: body
              });
            }
          } else {
            throw updateErr;
          }
        }
        const draft = (() => { try { return localStorage.getItem(DRAFT_KEY) || ""; } catch { return ""; } })();
        setMessageText(draft);
        setEditingMessage(null);
        setEditingImageSrc(null);
        showSuccess("Message updated.");
      } catch (err) {
        showError("Failed to edit: " + err.message);
      }
      return;
    }

    let uploadedUrl = "", uploadedPublicId = "";
    setUploadingImage(true);
    try {
      if (pendingImageFile) {
        const workerUrl = import.meta.env.VITE_WORKER_UPLOAD_URL;
        if (!workerUrl) throw new Error("Image upload not configured.");
        const fd = new FormData(); fd.append("file", pendingImageFile);
        const res = await fetch(workerUrl, { method: "POST", body: fd });
        if (!res.ok) throw new Error(`Upload failed: ${res.status}`);
        const data = await res.json();
        if (!data.secure_url) throw new Error("Missing secure_url");
        uploadedUrl = data.secure_url;
        uploadedPublicId = data.public_id || getPublicIdFromUrl(data.secure_url);
      }

      let body = trimmed;
      if (uploadedUrl) {
        const tag = `<p><img src="${uploadedUrl}" alt="img" /></p>`;
        body = trimmed ? `${trimmed}\n${tag}` : tag;
      }

      const chatDoc = await databases.createDocument(DB, CHAT, ID.unique(), {
        user_id: user.$id,
        username: profile?.username || user.name,
        avatar_url: profile?.avatar_url || "",
        message: body,
        created_at: new Date().toISOString(),
        ...(replyingTo && {
          reply_to_id: replyingTo.id,
          reply_to_user: replyingTo.username,
          reply_to_msg: stripHtml(replyingTo.text),
        }),
      });

      // Post-create background notification trigger
      (async () => {
        try {
          const notifiedUserIds = new Set();
          notifiedUserIds.add(user.$id);

          // 1. Reply notification
          if (replyingTo && replyingTo.username) {
            try {
              const resolved = await getUserIdByUsername(replyingTo.username.toLowerCase());
              if (resolved && !notifiedUserIds.has(resolved.userId)) {
                notifiedUserIds.add(resolved.userId);
                await createNotification({
                  recipientId: resolved.userId,
                  type: "reply",
                  actorId: user.$id,
                  actorName: profile?.username || user.name,
                  actorAvatar: profile?.avatar_url || null,
                  actorUsername: profile?.username || null,
                  message: `replied to your message in the chatroom`,
                  replyContent: body,
                  threadId: "chat",
                });
              }
            } catch (rErr) {
              console.warn("[Chatroom] Reply notification failed:", rErr.message);
            }
          }

          // 2. Mention notifications
          const mentionRegex = /@([a-zA-Z0-9_]{3,15})/g;
          const matches = [...trimmed.matchAll(mentionRegex)];
          const mentionedUsernames = [...new Set(matches.map(m => m[1].toLowerCase()))];

          if (mentionedUsernames.length > 0) {
            await Promise.all(
              mentionedUsernames.map(async (uname) => {
                try {
                  const resolved = await getUserIdByUsername(uname);
                  if (resolved && !notifiedUserIds.has(resolved.userId)) {
                    notifiedUserIds.add(resolved.userId);
                    await createNotification({
                      recipientId: resolved.userId,
                      type: "mention",
                      actorId: user.$id,
                      actorName: profile?.username || user.name,
                      actorAvatar: profile?.avatar_url || null,
                      actorUsername: profile?.username || null,
                      message: `mentioned you in the chatroom`,
                      replyContent: body,
                      threadId: "chat",
                    });
                  }
                } catch (mErr) {
                  console.warn(`[Chatroom] Mention fail for @${uname}:`, mErr.message);
                }
              })
            );
          }
        } catch (notifErr) {
          console.warn("[Chatroom] Background notifications failed:", notifErr.message);
        }
      })();

      if (pendingImageUrl?.startsWith("blob:")) URL.revokeObjectURL(pendingImageUrl);
      setPendingImageFile(null);
      setPendingImageUrl("");
      pendingImageUrlRef.current = "";
      try { localStorage.removeItem(DRAFT_KEY); } catch { }
      setMessageText(""); setReplyingTo(null);
    } catch (err) {
      showError("Could not send: " + err.message);
      if (uploadedPublicId) await deleteFromCloudinary(uploadedPublicId);
    } finally { setUploadingImage(false); }
  };

  /* ── Send GIF ── */
  const handlePostGif = async (gifUrl) => {
    if (!user) {
      triggerAuthModal();
      return;
    }
    clearTimeout(typingTimerRef.current);
    setIsTyping(false); setTypingStatus(false);

    // Save to recent GIFs in localStorage
    try {
      const recent = JSON.parse(localStorage.getItem("bkp_recent_gifs") || "[]");
      const newGif = {
        id: "recent_" + Date.now() + "_" + Math.random().toString(36).substr(2, 5),
        images: {
          fixed_height: { url: gifUrl },
          fixed_height_small: { url: gifUrl }
        }
      };
      const filtered = recent.filter(g => g.images?.fixed_height?.url !== gifUrl);
      const nextRecent = [newGif, ...filtered].slice(0, 20);
      localStorage.setItem("bkp_recent_gifs", JSON.stringify(nextRecent));
    } catch (e) {
      console.warn("Failed to cache recent GIF:", e);
    }

    try {
      const chatDoc = await databases.createDocument(DB, CHAT, ID.unique(), {
        user_id: user.$id, username: profile?.username || user.name,
        avatar_url: profile?.avatar_url || "",
        message: `<p><img src="${gifUrl}" alt="gif" /></p>`,
        created_at: new Date().toISOString(),
        ...(replyingTo && {
          reply_to_id: replyingTo.id, reply_to_user: replyingTo.username,
          reply_to_msg: stripHtml(replyingTo.text),
        }),
      });

      // Post-create background notification trigger for GIF reply
      (async () => {
        try {
          const notifiedUserIds = new Set();
          notifiedUserIds.add(user.$id);

          if (replyingTo && replyingTo.username) {
            try {
              const resolved = await getUserIdByUsername(replyingTo.username.toLowerCase());
              if (resolved && !notifiedUserIds.has(resolved.userId)) {
                notifiedUserIds.add(resolved.userId);
                await createNotification({
                  recipientId: resolved.userId,
                  type: "reply",
                  actorId: user.$id,
                  actorName: profile?.username || user.name,
                  actorAvatar: profile?.avatar_url || null,
                  actorUsername: profile?.username || null,
                  message: `replied to your message in the chatroom with a GIF`,
                  replyContent: "GIF message",
                  threadId: "chat",
                });
              }
            } catch (rErr) {
              console.warn("[Chatroom] Reply GIF notification failed:", rErr.message);
            }
          }
        } catch (notifErr) {
          console.warn("[Chatroom] Background GIF notifications failed:", notifErr.message);
        }
      })();

      setShowGiphy(false); setReplyingTo(null);
    } catch (err) { showError("Could not send GIF: " + err.message); }
  };

  /* ── Delete (Cascading) ── */
  const handleDeleteMessage = useCallback(async (id) => {
    // Optimistic local state update
    setMessages(prev => prev.filter(m => m.$id !== id));

    try {
      const m = messagesRef.current.find(m => m.$id === id);
      if (m) {
        const match = m.message.match(/<img[^>]+src="([^">]+)"/);
        if (match) { const pid = getPublicIdFromUrl(match[1]); if (pid) await deleteFromCloudinary(pid); }
      }

      // Delete message itself
      await databases.deleteDocument(DB, CHAT, id);

      // Clean up reactions manually on delete (optimised sequential)
      if (reactionsEnabled.current) {
        const list = reactionsMap[id] || [];
        for (const react of list) {
          await tryAppwrite(() => databases.deleteDocument(DB, "chatroom_reactions", react.$id));
        }
      }

      // Clean up seen statuses manually on delete
      if (seenEnabled.current && seenMap[id]) {
        try {
          const list = await tryAppwrite(() =>
            databases.listDocuments(DB, SEEN, [Query.equal("message_id", id), Query.limit(100)])
          );
          if (list) {
            for (const doc of list.documents) {
              await tryAppwrite(() => databases.deleteDocument(DB, SEEN, doc.$id));
            }
          }
        } catch { }
      }

      showSuccess("Message deleted.");
    } catch (err) {
      // Re-fetch on deletion failure to restore correct messages list
      const limit = 40;
      const res = await databases.listDocuments(DB, CHAT, [
        Query.orderDesc("created_at"), Query.limit(limit),
      ]);
      setMessages(sortMessages(res.documents));
      showError("Failed to delete: " + err.message);
    }
  }, [reactionsMap, seenMap]);

  const handleDeleteConfirmOpen = useCallback((id) => {
    if (!user) {
      triggerAuthModal();
      return;
    }
    handleDeleteMessage(id);
    setDraggedMsgId(null);
  }, [user, handleDeleteMessage]);

  /* ── Toggle reaction (Optimized Instagram style) ── */
  const handleToggleReaction = useCallback(async (messageId, emoji) => {
    if (!user) {
      triggerAuthModal();
      return;
    }
    if (!reactionsEnabled.current) return;
    const messageReactions = reactionsMap[messageId] || [];
    const myReaction = messageReactions.find(r => r.user_id === user.$id);

    try {
      if (!myReaction) {
        // Case A: No reaction yet. Create one!
        const payload = {
          message_id: messageId,
          user_id: user.$id,
          username: profile?.username || user.name,
          avatar_url: profile?.avatar_url || "",
          emoji,
          reacted_at: new Date().toISOString(),
        };
        await databases.createDocument(DB, "chatroom_reactions", ID.unique(), payload);
      } else if (myReaction.emoji === emoji) {
        // Case B: Same emoji. Toggle off! Delete it!
        await databases.deleteDocument(DB, "chatroom_reactions", myReaction.$id);
      } else {
        // Case C: Different emoji. Update to the new one (Super optimized, single call!)
        await databases.updateDocument(DB, "chatroom_reactions", myReaction.$id, {
          emoji,
          reacted_at: new Date().toISOString(),
        });
      }
    } catch (err) {
      showError("Reaction update failed: " + err.message);
    }
  }, [user, profile, reactionsMap]);

  const handleScrollToQuote = useCallback((replyId) => {
    const el = document.getElementById(`msg-${replyId}`);
    if (el) {
      programmaticScrollRef.current = true;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => { programmaticScrollRef.current = false; }, 800);
      setHighlightedMsgId(replyId);
      setTimeout(() => setHighlightedMsgId(null), 1500);
    } else { showError("Original message no longer in view."); }
  }, []);

  useEffect(() => {
    if (replyingTo) {
      inputRef.current?.focus();
      const scroll = () => {
        if (scrollContainerRef.current) {
          const el = scrollContainerRef.current;
          const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
          if (distanceToBottom < 220) {
            programmaticScrollRef.current = true;
            el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
            setTimeout(() => { programmaticScrollRef.current = false; }, 800);
          }
        }
      };
      setTimeout(scroll, 50);
      setTimeout(scroll, 320); // Syncs with visual viewport change after keyboard slides open
    }
  }, [replyingTo]);

  useEffect(() => {
    if (editingMessage) {
      inputRef.current?.focus();
      const scroll = () => {
        if (scrollContainerRef.current) {
          const el = scrollContainerRef.current;
          const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
          if (distanceToBottom < 220) {
            programmaticScrollRef.current = true;
            el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
            setTimeout(() => { programmaticScrollRef.current = false; }, 800);
          }
        }
      };
      setTimeout(scroll, 50);
      setTimeout(scroll, 320);
    }
  }, [editingMessage]);
  useEffect(() => {
    if (showGiphy)
      setTimeout(() => giphyContainerRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 150);
  }, [showGiphy]);

  const isDragMode = !!draggedMsgId;

  return (
    <>
      {/* ── Global styles ── */}
      <style>{`
        @keyframes typingPop {
          0%, 60%, 100% { opacity: 0.2; transform: translateY(0px); }
          30%            { opacity: 1;   transform: translateY(-3px); }
        }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }

        /* Remove default browser clear search button */
        input[type="search"]::-webkit-search-decoration,
        input[type="search"]::-webkit-search-cancel-button,
        input[type="search"]::-webkit-search-results-button,
        input[type="search"]::-webkit-search-results-decoration {
          display: none;
        }

        /* ── Mobile: true full-screen, keyboard-aware ── */
        @media (max-width: 767px) {
          .chatroom-root {
            position: fixed !important;
            top: 0; left: 0; right: 0;
            /* Use dvh so it reflows on keyboard open/close */
            height: 100dvh !important;
            width: 100% !important;
            max-width: 100% !important;
            padding: 0 !important; margin: 0 !important;
            /* Safe-area top only — never pad bottom here */
            padding-top: env(safe-area-inset-top, 0px) !important;
            z-index: 50;
            border-radius: 0 !important;
            display: flex; flex-direction: column;
            overflow: hidden;
            /* Match the root bg so no white shows through */
            background: #0d0d0e !important;
          }
          .chatroom-root .chat-header {
            border-radius: 0 !important;
            border-left: 0 !important; border-right: 0 !important;
            flex-shrink: 0;
            border-top: 0 !important;
            background: #0d0d0e !important;
            z-index: 10 !important;
          }
          .chatroom-root .chat-messages {
            border-radius: 0 !important; border: 0 !important;
            flex: 1 1 0%; min-height: 0;
            overflow-y: auto; overscroll-behavior: contain;
            /* iOS momentum scrolling */
            -webkit-overflow-scrolling: touch;
            padding-bottom: calc(90px + env(safe-area-inset-bottom, 0px)) !important;
          }
          .chatroom-root .chat-messages.has-extra-bar {
            padding-bottom: calc(138px + env(safe-area-inset-bottom, 0px)) !important;
          }
          .chatroom-root .chat-input-bar {
            position: absolute !important;
            bottom: 0 !important;
            left: 0 !important;
            right: 0 !important;
            z-index: 30 !important;
            border: 0 !important;
            padding-bottom: calc(14px + env(safe-area-inset-bottom, 0px)) !important;
            background: linear-gradient(to top, #0d0d0e 60%, rgba(13, 13, 14, 0)) !important;
          }
          .chatroom-root .chat-input-bar::after {
            display: none !important;
          }
        }

        /* ── Desktop: fixed height, scrolls inside ── */
        @media (min-width: 768px) {
          .chatroom-root {
            /* Subtract navbar height + 2×margin (adjust --navbar-h if yours differs) */
            --navbar-h: 64px;
            height: calc(100vh - var(--navbar-h) - 2rem);
            max-height: calc(100vh - var(--navbar-h) - 2rem);
            display: flex; flex-direction: column;
            overflow: hidden;
            position: relative !important;
          }
          .chatroom-root .chat-messages {
            flex: 1 1 0%; min-height: 0;
            overflow-y: auto;
            padding-bottom: 90px !important;
          }
          .chatroom-root .chat-messages.has-extra-bar {
            padding-bottom: 138px !important;
          }
          .chatroom-root .chat-input-bar {
            position: absolute !important;
            bottom: 0 !important;
            left: 0 !important;
            right: 0 !important;
            z-index: 30 !important;
            border: 0 !important;
            padding-bottom: 16px !important;
            background: linear-gradient(to top, #0d0d0e 60%, rgba(13, 13, 14, 0)) !important;
          }
        }

        /* Prevent iOS font-size zoom on focus & hide textarea scrollbars & remove outlines/tap highlight & ensure absolutely no focus glow */
        .chatroom-root input[type="text"],
        .chatroom-root textarea {
          font-size: 16px !important;
          scrollbar-width: none !important;
          -ms-overflow-style: none !important;
        }
        .chatroom-root textarea::-webkit-scrollbar {
          display: none !important;
        }
        .chatroom-root textarea:focus,
        .chatroom-root button:focus,
        .chatroom-root button:active,
        .chatroom-root button:focus-visible,
        .chatroom-root input:focus,
        .chatroom-root input:active,
        .chatroom-root input:focus-visible,
        .chatroom-root div:focus,
        .chatroom-root div:focus-within {
          outline: none !important;
          box-shadow: none !important;
        }
        .chatroom-root * {
          -webkit-tap-highlight-color: transparent !important;
          outline: none !important;
          box-shadow: none !important;
        }
        .chatroom-root button.no-active-glow:not(.bg-primary\/10) {
          background: transparent !important;
          background-color: transparent !important;
          box-shadow: none !important;
          outline: none !important;
          color: rgba(255, 255, 255, 0.4) !important;
          -webkit-tap-highlight-color: transparent !important;
        }

        .chatroom-root button.no-active-glow:not(.bg-primary\/10):hover,
        .chatroom-root button.no-active-glow:not(.bg-primary\/10):active,
        .chatroom-root button.no-active-glow:not(.bg-primary\/10):focus,
        .chatroom-root button.no-active-glow:not(.bg-primary\/10):focus-visible,
        .chatroom-root button.no-active-glow:not(.bg-primary\/10):focus-within {
          background: transparent !important;
          background-color: transparent !important;
          box-shadow: none !important;
          outline: none !important;
          color: rgba(255, 255, 255, 0.4) !important;
          -webkit-tap-highlight-color: transparent !important;
        }

        /* Only allow color change on true pointer hover (not touch) */
        @media (hover: hover) and (pointer: fine) {
          .chatroom-root button.no-active-glow:not(.bg-primary\/10):hover {
            color: rgba(255, 255, 255, 0.85) !important;
          }
        }

        /* GPU hardware acceleration and render-layer optimizations */
        .chatroom-root .chat-messages:not(.drag-active) {
          will-change: scroll-position;
          transform: translate3d(0, 0, 0);
          -webkit-transform: translate3d(0, 0, 0);
        }

        /* When drag active, dim all messages except the active one */
        .chat-messages.drag-active [id^="msg-"]:not(.lifted-msg) {
          opacity: 0.32 !important;
          pointer-events: none !important;
        }

        /* Disable scroll when drag is active to prevent unmounts/freezes mid-gesture */
        .chatroom-root .chat-messages.drag-active {
          overflow-y: hidden !important;
        }

        .chatroom-root [id^="msg-"].lifted-msg {
          will-change: transform, opacity;
          backface-visibility: hidden;
          -webkit-backface-visibility: hidden;
        }
      `}</style>

      {/* Lightbox */}
      <AnimatePresence>
        {lightboxSrc && <ImageLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />}
      </AnimatePresence>

      {/* ── Root container ── */}
      <div
        className="chatroom-root relative container mx-auto px-0 md:px-0 max-w-3xl md:my-4 bg-[#0d0d0e] md:rounded-2xl md:border md:border-white/[0.05] overflow-hidden"
        style={{ isolation: "isolate" }}
        /* clicking backdrop in drag mode exits it */
        onClick={() => { if (isDragMode) setDraggedMsgId(null); }}
      >
        {/* Global Backdrop inside root stacking context to dim background and prevent overlay shade */}
        <AnimatePresence>
          {isDragMode && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/75 z-[45] cursor-pointer"
              onPointerDown={() => setDraggedMsgId(null)}
              onTouchStart={() => setDraggedMsgId(null)}
            />
          )}
        </AnimatePresence>

        {/* ── Header ── */}
        <div className="chat-header flex items-center justify-between border-b border-white/[0.06] px-4 py-3 bg-[#0d0d0e]/95 backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate(-1)}
              className="mr-1 p-1 rounded-lg text-white/50 hover:text-white hover:bg-white/[0.08] active:scale-95 transition-all flex items-center justify-center shrink-0"
              title="Go back"
              aria-label="Go back"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-primary" />
              <h1 className="text-sm font-bold tracking-tight">Live Chat Room</h1>
            </div>
            <span className="text-white/20 text-xs">·</span>
            <div className="flex items-center gap-1 text-[10px] text-primary font-semibold">
              <span className="w-1.5 h-1.5 bg-primary rounded-full animate-pulse" />
              Live
            </div>
          </div>
          <p className="text-[9px] text-white/25 hidden sm:block">Be respectful · Keep it organic</p>
        </div>

        {/* ── Messages ── */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          style={{ position: "relative", zIndex: isDragMode ? 48 : "auto" }}
          className={`chat-messages no-scrollbar px-4 py-3 bg-[#0d0d0e] ${isDragMode ? "drag-active" : ""} ${replyingTo || editingMessage ? "has-extra-bar" : ""}`}
        >
          {hasMore && (
            <div className="flex justify-center py-2 shrink-0">
              {loadingMore ? (
                <Loader2 className="h-4 w-4 animate-spin text-primary/60" />
              ) : (
                <span className="text-[10px] text-white/20 uppercase tracking-widest font-bold">Scroll up to load older messages</span>
              )}
            </div>
          )}
          {loadingHistory ? (
            <div className="flex flex-col items-center justify-center h-full py-16 gap-3">
              <Loader2 className="h-6 w-6 animate-spin text-primary/60" />
              <p className="text-xs text-white/25">Loading messages…</p>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full py-16 gap-3 text-center">
              <MessageSquare className="h-8 w-8 text-white/10" />
              <p className="text-xs text-white/30 font-medium">No messages here yet. Say hello to start the chat!</p>
            </div>
          ) : (
            messages.map((msg, index) => {
              const prevMsg = messages[index - 1];
              const nextMsg = messages[index + 1];

              const showSeparator = !prevMsg || (() => {
                const currentDate = new Date(msg.created_at).toDateString();
                const prevDate = new Date(prevMsg.created_at).toDateString();
                return currentDate !== prevDate;
              })();

              const isGrouped = !!(
                prevMsg &&
                !showSeparator &&
                prevMsg.user_id === msg.user_id &&
                (new Date(msg.created_at).getTime() - new Date(prevMsg.created_at).getTime()) < 5 * 60 * 1000
              );

              const nextMsgHasSeparator = nextMsg && (() => {
                const nextDate = new Date(nextMsg.created_at).toDateString();
                const currentDate = new Date(msg.created_at).toDateString();
                return nextDate !== currentDate;
              })();

              const isLastInGroup = !!(
                !nextMsg ||
                nextMsgHasSeparator ||
                nextMsg.user_id !== msg.user_id ||
                (new Date(nextMsg.created_at).getTime() - new Date(msg.created_at).getTime()) >= 5 * 60 * 1000
              );

              const msgReactions = reactionsMap[msg.$id] ?? EMPTY_ARRAY;
              const msgSeenBy = msg.$id === lastMyMsgId ? (seenMap[msg.$id] ?? EMPTY_ARRAY) : EMPTY_ARRAY;
              const reactionsKey = msgReactions.map(r => `${r.$id}_${r.emoji}`).join(',');
              const seenByListKey = msgSeenBy.map(s => s.user_id).join(',');

              return (
                <div
                  key={msg.$id}
                  className={isGrouped ? "mt-1 space-y-1" : "mt-3.5 space-y-3"}
                >
                  {showSeparator && (
                    <div className="flex items-center justify-center my-6 relative select-none">
                      <div className="absolute inset-x-0 h-px bg-white/[0.05]" />
                      <span className="relative z-10 px-3 py-1 bg-[#0d0d0e] border border-white/[0.06] rounded-full text-[9px] font-bold text-white/35 uppercase tracking-widest shadow-md">
                        {getDaySeparatorText(msg.created_at)}
                      </span>
                    </div>
                  )}
                  <MessageBubbleMemo
                    msg={msg}
                    isMe={msg.user_id === user?.$id}
                    isAdmin={isAdmin}
                    userId={user?.$id}
                    isHighlighted={highlightedMsgId === msg.$id}
                    isThisDragged={draggedMsgId === msg.$id}
                    dragViewMode={draggedMsgId === msg.$id ? dragViewMode : "both"}
                    onEnterDrag={handleEnterDrag}
                    onExitDrag={handleExitDrag}
                    onReply={handleReply}
                    onEdit={handleEdit}
                    onDeleteConfirm={handleDeleteConfirmOpen}
                    onScrollToQuote={handleScrollToQuote}
                    onImageClick={handleImageClick}
                    seenByList={msgSeenBy}
                    seenByListKey={seenByListKey}
                    onStartHold={handleStartHold}
                    onCancelHold={cancelGlobalHold}
                    reactions={msgReactions}
                    reactionsKey={reactionsKey}
                    onToggleReaction={handleToggleReaction}
                    onSeeReactions={handleOpenReactionsModal}
                    isGrouped={isGrouped}
                    isLastInGroup={isLastInGroup}
                    onLockDrag={lockDragBriefly}
                    dragLockRef={dragLockRef}
                    programmaticScrollRef={programmaticScrollRef}
                  />
                </div>
              );
            })
          )}

          {/* Typing indicator */}
          <AnimatePresence>
            {typers.length > 0 && <TypingIndicator typers={typers} />}
          </AnimatePresence>

          <div ref={messagesEndRef} />
        </div>

        {/* ── Input bar ── */}
        <div className="chat-input-bar border-t-0 bg-transparent px-4 py-2 space-y-2 relative">

          {/* Mentions Dropdown */}
          <AnimatePresence>
            {showMentions && mentionSuggestions.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98 }}
                className="absolute bottom-full left-4 right-4 mb-2 bg-[#18181b]/95 border border-white/[0.08] backdrop-blur-xl rounded-2xl overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,0.6)] z-[110] p-1.5 space-y-0.5"
              >
                <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-white/30 border-b border-white/[0.04]">
                  Mention User
                </div>
                <div className="max-h-48 overflow-y-auto no-scrollbar space-y-0.5">
                  {mentionSuggestions.map((s, idx) => (
                    <button
                      key={s.$id}
                      type="button"
                      onClick={() => handleSelectMention(s.username)}
                      className={`flex items-center gap-2.5 w-full px-2.5 py-2 rounded-xl text-left transition-all duration-150
                        ${mentionIndex === idx
                          ? "bg-white/[0.08] text-white"
                          : "text-white/70 hover:bg-white/5 hover:text-white"
                        }`}
                    >
                      <div className="w-6 h-6 rounded-full overflow-hidden border border-white/[0.08] shrink-0 bg-white/5 flex items-center justify-center font-bold text-[9px]">
                        {s.avatar_url ? (
                          <img src={s.avatar_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-primary">{s.username?.charAt(0).toUpperCase()}</span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-xs font-semibold block truncate">@{s.username}</span>
                      </div>
                      {s.role && s.role !== "user" && (
                        <span className="text-[8px] uppercase tracking-wider font-extrabold px-1.5 py-0.5 rounded bg-primary/10 border border-primary/20 text-primary shrink-0">
                          {s.role}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Reply bar */}
          <AnimatePresence>
            {replyingTo && (
              <motion.div
                initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.15 }}
                className="flex items-center justify-between bg-[#1c1c1e] border border-white/[0.06] px-3 py-1.5 rounded-xl mb-1.5 shadow-md"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <CornerUpLeft className="h-3 w-3 text-primary shrink-0" />
                  <div className="truncate">
                    <span className="text-[10px] font-semibold text-white/70">@{replyingTo.username}</span>
                    <p className="text-[9px] text-white/35 italic truncate max-w-[280px]">{stripHtml(replyingTo.text)}</p>
                  </div>
                </div>
                <button onClick={() => setReplyingTo(null)} className="text-white/25 hover:text-white/60 transition-colors ml-2 shrink-0">
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Editing bar - Instagram-Style Strip */}
          <AnimatePresence>
            {editingMessage && (
              <motion.div
                initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.15 }}
                className="flex items-center justify-between bg-[#1c1c1e] border border-white/[0.06] px-3 py-1.5 rounded-xl mb-1.5 shadow-md select-none"
              >
                <span className="text-xs font-semibold text-zinc-300">Editing message</span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingMessage(null);
                    setEditingImageSrc(null);
                    const draft = (() => { try { return localStorage.getItem(DRAFT_KEY) || ""; } catch { return ""; } })();
                    setMessageText(draft);
                  }}
                  className="text-zinc-500 hover:text-zinc-300 transition-colors shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Image preview */}
          <AnimatePresence>
            {(pendingImageUrl || editingImageSrc) && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                className="relative inline-block rounded-xl overflow-hidden border border-white/10 max-w-[140px] mb-1.5"
              >
                <img src={pendingImageUrl || editingImageSrc} alt="Preview" className="w-full h-auto max-h-24 object-cover" />
                <button 
                  type="button" 
                  onClick={() => {
                    if (pendingImageUrl) {
                      handleCancelImage();
                    } else {
                      setEditingImageSrc(null);
                    }
                  }} 
                  className="absolute top-1 right-1 p-0.5 bg-black/70 rounded-full text-white hover:bg-black/90 transition-colors"
                >
                  <X className="h-3 w-3" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Input row - Instagram-Style Capsule layout */}
          <form onSubmit={(e) => e.preventDefault()} autoComplete="off" action="javascript:void(0);">
            <div className="flex items-center w-full">
              {/* Center/Right: Capsule Container */}
              <div className="flex-1 flex items-center gap-2 bg-[#1c1c1e] border border-white/[0.07] rounded-3xl pl-1.5 md:pl-3.5 pr-3.5 py-1.5 transition-all min-w-0">
                {/* Left: Camera Button (Solid circular reddish-pinkish gradient button like Instagram, inside capsule, hidden on desktop) */}
                <button
                  type="button"
                  onClick={() => { if (!user) { triggerAuthModal(); } else { cameraInputRef.current?.click(); } }}
                  disabled={uploadingImage}
                  className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#E11D48] to-[#EC4899] hover:brightness-110 flex md:hidden items-center justify-center text-white transition-all active:scale-95 shrink-0 shadow-md shadow-rose-500/10 mr-0.5"
                  title="Camera"
                >
                  <Camera className="h-4.5 w-4.5" />
                </button>
                <textarea
                  ref={(el) => {
                    inputRef.current = el;
                    textareaRef.current = el;
                  }}
                  rows={1}
                  name="chat-msg"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="sentences"
                  spellCheck="true"
                  data-1password-ignore="true"
                  data-lpignore="true"
                  data-bitwarden-ignore="true"
                  value={messageText}
                  onChange={handleInputChange}
                  onKeyDown={handleInputKeyDown}
                  onFocus={(e) => {
                    if (!user) {
                      e.target.blur();
                      triggerAuthModal();
                    }
                  }}
                  placeholder={editingMessage ? "Edit message…" : "Message…"}
                  maxLength={450}
                  className="flex-1 bg-transparent border-none outline-none text-white placeholder:text-white/25 min-w-0 resize-none max-h-32 text-xs sm:text-sm py-1 font-sans leading-relaxed"
                  style={{ height: "auto" }}
                />

                <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageSelect} />
                <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleImageSelect} />

                {/* Icons Area - media/gif options smoothly slide to send button when user starts typing */}
                <div className="flex items-center gap-1 shrink-0">
                  <AnimatePresence mode="wait">
                    {!messageText.trim() && !pendingImageUrl ? (
                      <motion.div
                        key="media-options"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        transition={{ duration: 0.15 }}
                        className="flex items-center gap-1"
                      >
                        {/* Media Attachment - exact w-9 h-9 button consistency */}
                        <button
                          type="button"
                          onClick={() => { if (!user) { triggerAuthModal(); } else { imageInputRef.current?.click(); } }}
                          disabled={uploadingImage}
                          className="no-active-glow w-9 h-9 rounded-full text-white/40 hover:text-white flex items-center justify-center transition-all shrink-0"
                          title="Attach image"
                        >
                          {uploadingImage ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <ImageIcon className="h-4.5 w-4.5" />}
                        </button>
                        
                        {/* GIF Picker - exact w-9 h-9 circular bold label consistency */}
                        <button
                          type="button"
                          onClick={() => { if (!user) { triggerAuthModal(); } else { setShowGiphy(!showGiphy); } }}
                          className={`no-active-glow w-9 h-9 rounded-full flex items-center justify-center text-[10px] font-extrabold tracking-wider transition-all shrink-0 ${
                            showGiphy ? "text-primary bg-primary/10" : "text-white/40 hover:text-white"
                          }`}
                          title="Search GIFs"
                        >
                          GIF
                        </button>
                      </motion.div>
                    ) : (
                      /* Send Button - exact w-9 h-9 circular reddish-pink gradient button consistency */
                      <motion.button
                        key="send-btn"
                        type="button"
                        onClick={handleSendMessage}
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        transition={{ duration: 0.15 }}
                        className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#E11D48] to-[#EC4899] hover:brightness-110 flex items-center justify-center text-white transition-all active:scale-95 shrink-0 shadow-md shadow-rose-500/10"
                      >
                        <Send className="h-4 w-4 text-white" />
                      </motion.button>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </form>

          {/* Floating Scroll to Bottom Arrow Button - Instagram style */}
          <AnimatePresence>
            {showScrollBottom && (
              <div className="absolute bottom-full mb-3 left-1/2 -translate-x-1/2 z-30">
                {newMessagesCount > 0 && latestNewMessage ? (
                  <motion.button
                    initial={{ opacity: 0, scale: 0.8, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.8, y: 10 }}
                    transition={{ duration: 0.2 }}
                    onClick={scrollToBottom}
                    className="flex items-center gap-2 pl-2 pr-3.5 py-1.5 rounded-full bg-[#1c1c1e]/95 border border-primary/35 backdrop-blur-md text-white hover:border-primary/50 shadow-[0_8px_32px_rgba(0,0,0,0.6)] transition-all active:scale-95 cursor-pointer shrink-0"
                    title="Scroll to bottom"
                  >
                    <div className="w-6 h-6 rounded-full overflow-hidden bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                      {latestNewMessage.avatar_url ? (
                        <img src={latestNewMessage.avatar_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-[10px] font-bold text-primary">
                          {latestNewMessage.username?.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[10px] font-bold text-white/90 truncate max-w-[90px]">
                        @{latestNewMessage.username}
                      </span>
                      <span className="flex h-4.5 min-w-4.5 px-1 items-center justify-center rounded-full bg-primary text-[9px] font-extrabold text-primary-foreground shadow-[0_0_8px_rgba(220,38,38,0.4)]">
                        {newMessagesCount}
                      </span>
                    </div>
                    <ArrowDown className="h-3.5 w-3.5 text-primary shrink-0 animate-bounce" />
                  </motion.button>
                ) : (
                  <motion.button
                    initial={{ opacity: 0, scale: 0.8, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.8, y: 10 }}
                    transition={{ duration: 0.2 }}
                    onClick={scrollToBottom}
                    className="flex items-center justify-center w-10 h-10 rounded-full bg-[#1c1c1e]/90 border border-white/[0.08] backdrop-blur-md text-white hover:text-primary hover:border-primary/30 shadow-[0_8px_24px_rgba(0,0,0,0.5)] transition-all active:scale-95 cursor-pointer"
                    title="Scroll to bottom"
                  >
                    <ArrowDown className="h-5 w-5" />
                  </motion.button>
                )}
              </div>
            )}
          </AnimatePresence>

          {/* Original Desktop inline GIF picker */}
          <AnimatePresence>
            {showGiphy && !isMobile && (
              <motion.div
                ref={giphyContainerRef}
                initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }}
                transition={{ duration: 0.15 }}
                className="bg-white/[0.04] border border-white/[0.06] rounded-xl p-3 space-y-2.5 mt-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-bold uppercase text-white/30 tracking-widest">GIFs via GIPHY</span>
                  <button onClick={() => setShowGiphy(false)} className="text-white/25 hover:text-white/60 transition-colors cursor-pointer"><X className="h-3.5 w-3.5" /></button>
                </div>
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-white/25" />
                  <input value={giphySearch} onChange={(e) => setGiphySearch(e.target.value)}
                    className="w-full pl-7 pr-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/[0.06] text-xs text-white placeholder:text-white/25 outline-none focus:border-primary/30 transition-colors"
                    placeholder="Search GIFs…" />
                </div>
                {giphyError ? (
                  <div className="flex items-center gap-2 text-[10px] text-red-400 bg-red-500/8 border border-red-500/15 p-2.5 rounded-lg">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />{giphyError}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto no-scrollbar">
                    {loadingGiphy ? (
                      <div className="col-span-full flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-primary/50" /></div>
                    ) : giphyGifs.length === 0 ? (
                      <div className="col-span-full text-center text-[10px] text-white/25 py-4">No GIFs found.</div>
                    ) : giphyGifs.map((gif) => (
                      <button key={gif.id} type="button" onClick={() => handlePostGif(gif.images.fixed_height.url)}
                        className="aspect-video rounded-lg overflow-hidden bg-white/5 border border-white/[0.05] hover:border-primary/40 transition-all active:scale-95 cursor-pointer">
                        <img src={gif.images.fixed_height_small.url} alt="" className="w-full h-full object-cover" loading="lazy" />
                      </button>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Instagram-Style Bottom-Sheet GIPHY Picker */}
      <AnimatePresence>
        {showGiphy && isMobile && (
          <>
            {/* Backdrop overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowGiphy(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[100] cursor-pointer"
            />

            {/* Swipeable bottom sheet */}
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%", transition: { type: "tween", ease: "easeIn", duration: 0.16 } }}
              transition={{ type: "spring", damping: 25, stiffness: 220 }}
              className="fixed bottom-0 left-0 right-0 max-w-lg mx-auto bg-[#161618] border-t border-white/[0.08] rounded-t-[28px] z-[101] shadow-[0_-12px_48px_rgba(0,0,0,0.6)] flex flex-col overflow-hidden"
              style={{ height: "60vh" }}
            >
              {/* Drag Handle Indicator */}
              <div
                onTouchStart={(e) => {
                  e.currentTarget._touchStartY = e.touches[0].clientY;
                }}
                onTouchEnd={(e) => {
                  const delta = e.changedTouches[0].clientY - (e.currentTarget._touchStartY || 0);
                  if (delta > 60) setShowGiphy(false);
                }}
                className="w-full py-3 flex justify-center shrink-0 cursor-grab active:cursor-grabbing select-none"
              >
                <div className="w-12 h-1 bg-white/20 rounded-full" />
              </div>

              {/* Header */}
              <div
                onTouchStart={(e) => {
                  e.currentTarget._touchStartY = e.touches[0].clientY;
                }}
                onTouchEnd={(e) => {
                  const delta = e.changedTouches[0].clientY - (e.currentTarget._touchStartY || 0);
                  if (delta > 60) setShowGiphy(false);
                }}
                className="px-4 pb-2 flex items-center justify-between shrink-0 select-none"
              >
                <span className="text-xs font-extrabold uppercase text-white/50 tracking-wider">Search GIPHY</span>
              </div>

              {/* Search bar */}
              <div className="px-4 py-1.5 relative shrink-0">
                <Search className="absolute left-7 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-white/25" />
                <input
                  value={giphySearch}
                  onChange={(e) => setGiphySearch(e.target.value)}
                  onPointerDown={(e) => e.stopPropagation()}
                  className="w-full pl-9 pr-8 py-2 rounded-xl bg-white/[0.05] border border-white/[0.07] text-xs text-white placeholder:text-white/25 outline-none focus:border-primary/30 transition-colors"
                  placeholder="Search GIFs…"
                />
                {giphySearch && (
                  <button
                    type="button"
                    onClick={() => setGiphySearch("")}
                    className="absolute right-7 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Categories Tab Row */}
              {!giphySearch.trim() && (
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  className="flex items-center gap-1.5 overflow-x-auto px-4 py-2 border-b border-white/[0.04] no-scrollbar shrink-0 select-none"
                >
                  {[
                    { id: "trending", name: "Trending", icon: "🔥" },
                    { id: "recent", name: "Recent", icon: "⏳" },
                    { id: "love", name: "Love", icon: "❤️" },
                    { id: "funny", name: "Funny", icon: "😂" },
                    { id: "shock", name: "Shock", icon: "😮" },
                    { id: "angry", name: "Angry", icon: "😡" },
                  ].map((cat) => {
                    const isActive = activeGiphyCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setActiveGiphyCategory(cat.id)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1 shrink-0 transition-all duration-150 cursor-pointer
                          ${isActive
                            ? "bg-primary/20 border border-primary/30 text-primary"
                            : "bg-white/5 border border-white/[0.06] text-white/60 hover:text-white hover:bg-white/10"}`}
                      >
                        <span>{cat.icon}</span>
                        <span>{cat.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Scrollable grid */}
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="flex-1 overflow-y-auto p-4 no-scrollbar bg-zinc-950/20">
                {giphyError ? (
                  <div className="flex items-center gap-2 text-[10px] text-red-400 bg-red-500/8 border border-red-500/15 p-2.5 rounded-lg">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />{giphyError}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pb-6">
                    {loadingGiphy ? (
                      <div className="col-span-full flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary/50" /></div>
                    ) : giphyGifs.length === 0 ? (
                      <div className="col-span-full text-center text-xs text-white/20 py-8">
                        {activeGiphyCategory === "recent" ? "No recently used GIFs." : "No GIFs found."}
                      </div>
                    ) : giphyGifs.map((gif) => {
                      const url = gif.images?.fixed_height?.url || gif.images?.fixed_height_small?.url;
                      const smallUrl = gif.images?.fixed_height_small?.url || url;
                      if (!url) return null;
                      return (
                        <button
                          key={gif.id}
                          type="button"
                          onClick={() => handlePostGif(url)}
                          className="aspect-video rounded-xl overflow-hidden bg-white/5 border border-white/[0.05] hover:border-primary/40 transition-all active:scale-95 cursor-pointer"
                        >
                          <img src={smallUrl} alt="" className="w-full h-full object-cover" loading="lazy" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Delete confirmation dialog bypassed and removed */}

      {/* See Reactions Modal */}
      <AnimatePresence>
        {reactionsModalMsgId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setReactionsModalMsgId(null)}
            className="fixed inset-0 z-[1000] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.95, y: 10, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 10, opacity: 0 }}
              transition={{ type: "spring", stiffness: 450, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#1c1c1e]/95 border border-white/[0.08] backdrop-blur-xl p-5 rounded-[24px] w-full max-w-sm shadow-2xl flex flex-col max-h-[480px] overflow-hidden"
            >
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.06] shrink-0">
                <h3 className="text-sm font-bold tracking-tight">Reactions</h3>
                <button
                  onClick={() => setReactionsModalMsgId(null)}
                  className="p-1 text-white/30 hover:text-white/60 transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Tabs and User list */}
              {(() => {
                const msgReactions = reactionsMap[reactionsModalMsgId] || [];
                const emojis = Array.from(new Set(msgReactions.map(r => r.emoji)));

                // Filter reactions based on active tab
                const filteredReactions = activeReactionsTab === "All"
                  ? msgReactions
                  : msgReactions.filter(r => r.emoji === activeReactionsTab);

                return (
                  <>
                    <div className="flex items-center gap-1.5 overflow-x-auto py-2.5 border-b border-white/[0.06] no-scrollbar shrink-0">
                      <button
                        onClick={() => setActiveReactionsTab("All")}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold select-none transition-all duration-150 shrink-0
                          ${activeReactionsTab === "All"
                            ? "bg-white/[0.08] text-white"
                            : "text-white/40 hover:text-white/60 hover:bg-white/5"}`}
                      >
                        All {msgReactions.length}
                      </button>
                      {emojis.map((emoji) => {
                        const count = msgReactions.filter(r => r.emoji === emoji).length;
                        return (
                          <button
                            key={emoji}
                            onClick={() => setActiveReactionsTab(emoji)}
                            className={`px-3 py-1.5 rounded-full text-xs font-semibold select-none transition-all duration-150 shrink-0 flex items-center gap-1
                              ${activeReactionsTab === emoji
                                ? "bg-white/[0.08] text-white"
                                : "text-white/40 hover:text-white/60 hover:bg-white/5"}`}
                          >
                            <span className="text-sm select-none">{emoji}</span>
                            <span className="text-[10px] font-normal text-white/50">{count}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Users list */}
                    <div className="flex-1 overflow-y-auto no-scrollbar py-2 space-y-1.5 mt-2 max-h-[300px]">
                      {filteredReactions.length === 0 ? (
                        <p className="text-center text-xs text-white/20 py-8">No reactions.</p>
                      ) : (
                        filteredReactions.map((react) => (
                          <Link
                            key={react.$id}
                            to={`/profile/${react.username}`}
                            onClick={() => setReactionsModalMsgId(null)}
                            className="flex items-center justify-between px-2 py-2 rounded-xl hover:bg-white/5 transition-all duration-150 group"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-8 h-8 rounded-full overflow-hidden border border-white/8 shrink-0 bg-white/5 flex items-center justify-center font-bold text-xs select-none">
                                {react.avatar_url ? (
                                  <img src={react.avatar_url} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  <span className="text-primary">{react.username?.charAt(0).toUpperCase()}</span>
                                )}
                              </div>
                              <div className="min-w-0">
                                <span className="text-xs font-semibold text-white/80 group-hover:text-primary transition-colors block truncate">
                                  @{react.username}
                                </span>
                              </div>
                            </div>
                            <span className="text-lg select-none shrink-0 pr-1">{react.emoji}</span>
                          </Link>
                        ))
                      )}
                    </div>
                  </>
                );
              })()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}