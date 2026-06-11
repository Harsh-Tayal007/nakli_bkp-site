import { useState } from "react";
import useNotifications from "@/hooks/useNotifications";
import {
  Bell, CheckCheck, Trash2, ShieldAlert, Flame,
  Megaphone, MessageSquare, AtSign, UserPlus, RefreshCw,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

/* ─── Helpers ────────────────────────────────────────────────── */
const timeAgo = (dateStr) => {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

const stripHtml = (html = "") =>
  html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

/* ─── Type metadata ──────────────────────────────────────────── */
const TYPE_META = {
  reply: { Icon: MessageSquare, badgeBg: "bg-rose-500", ringColor: "rgba(225,29,72,0.3)" },
  mention: { Icon: AtSign, badgeBg: "bg-purple-500", ringColor: "rgba(168,85,247,0.3)" },
  follow: { Icon: UserPlus, badgeBg: "bg-emerald-500", ringColor: "rgba(16,185,129,0.3)" },
  streak: { Icon: Flame, badgeBg: "bg-orange-500", ringColor: "rgba(249,115,22,0.3)" },
  system: { Icon: ShieldAlert, badgeBg: "bg-red-600", ringColor: "rgba(220,38,38,0.3)" },
  broadcast: { Icon: Megaphone, badgeBg: "bg-amber-500", ringColor: "rgba(245,158,11,0.3)" },
};

/* ─── Filter tabs config ─────────────────────────────────────── */
const TABS = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "broadcast", label: "Broadcasts" },
  { id: "mention", label: "Replies & Tags" },
];

/* ─── Main component ─────────────────────────────────────────── */
export function NotificationsPage() {
  const {
    notifications, unreadCount,
    isLoading, markRead, markAllRead, remove, refresh,
  } = useNotifications();

  const [filter, setFilter] = useState("all");

  const filtered = notifications.filter((n) => {
    if (filter === "unread") return !n.read;
    if (filter === "broadcast") return n.recipientId === "broadcast" || n.type === "broadcast";
    if (filter === "mention") return n.type === "mention" || n.type === "reply";
    return true;
  });

  const handleNavigate = async (notif) => {
    if (!notif.read) {
      try { await markRead(notif.$id); } catch (err) {
        console.warn("[NotificationsPage] markRead failed:", err.message);
      }
    }
    if (notif.actionUrl) { window.location.href = notif.actionUrl; return; }
    if (notif.type === "follow" && notif.actorUsername) { window.location.href = `/profile/${notif.actorUsername}`; return; }
    if (notif.type === "system") return;
    if (notif.type === "streak") { window.location.href = "/dashboard"; return; }
    if (notif.threadId) {
      if (notif.threadId === "chat") { window.location.href = "/chat"; return; }
      window.location.href = notif.replyId
        ? `/forum/${notif.threadId}#reply-${notif.replyId}`
        : `/forum/${notif.threadId}`;
      return;
    }
    window.location.href = "/dashboard";
  };

  return (
    <div className="max-w-2xl mx-auto pb-16 pt-4">

      {/* ── Page header ── */}
      <div className="px-4 mb-5">
        {/* Eyebrow */}
        <div className="flex items-center gap-1.5 mb-2">
          <Bell className="h-3 w-3 text-rose-500" />
          <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-white/30">
            Updates Hub
          </span>
        </div>

        {/* Title row — refresh + mark-all live here */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-heading font-black text-[26px] leading-tight text-white">
              Notifications
            </h1>
            {unreadCount > 0 && (
              <p className="text-[11px] text-white/35 mt-0.5 font-mono">
                {unreadCount} unread
              </p>
            )}
          </div>

          {/* Action cluster — refresh always visible, mark-all only when relevant */}
          <div className="flex items-center gap-2 pt-1 shrink-0">
            <button
              onClick={() => refresh()}
              aria-label="Refresh notifications"
              className="flex items-center justify-center w-8 h-8 rounded-xl bg-white/5 border border-white/8 text-white/50 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            </button>

            {unreadCount > 0 && (
              <button
                onClick={markAllRead}
                className="flex items-center gap-1.5 h-8 px-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[11px] font-semibold hover:bg-rose-500/18 active:scale-95 transition-all whitespace-nowrap"
              >
                <CheckCheck className="h-3.5 w-3.5 shrink-0" />
                Mark all read
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Filter tabs ── */}
      <div className="px-4 mb-1">
        <div className="flex gap-1 overflow-x-auto pb-3 scrollbar-none">
          {TABS.map((tab) => {
            const isActive = filter === tab.id;
            const label = tab.id === "unread" && unreadCount > 0
              ? `Unread · ${unreadCount}`
              : tab.label;
            return (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`
                  shrink-0 h-8 px-3.5 rounded-full text-[11px] font-bold transition-all
                  ${isActive
                    ? "bg-white text-zinc-950"
                    : "text-white/40 hover:text-white/70 bg-transparent"
                  }
                `}
              >
                {label}
              </button>
            );
          })}
        </div>
        {/* Hairline rule below tabs */}
        <div className="h-px bg-white/[0.06] -mx-4" />
      </div>

      {/* ── Notifications list ── */}
      {isLoading && filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 py-24">
          <RefreshCw className="h-5 w-5 animate-spin text-rose-500" />
          <p className="text-xs font-mono text-white/30 tracking-widest uppercase">Syncing…</p>
        </div>

      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 py-24 px-8 text-center">
          <div className="w-12 h-12 rounded-2xl bg-white/[0.04] flex items-center justify-center">
            <Bell className="h-5 w-5 text-white/15" />
          </div>
          <div>
            <p className="text-sm font-semibold text-white/70">
              {filter === "unread" ? "All caught up"
                : filter === "broadcast" ? "No announcements yet"
                  : filter === "mention" ? "No replies or tags"
                    : "No notifications"}
            </p>
            <p className="text-xs text-white/30 mt-1 leading-relaxed">
              {filter === "unread"
                ? "You've read everything. Nice."
                : "Check back later for updates."}
            </p>
          </div>
        </div>

      ) : (
        <AnimatePresence initial={false}>
          {filtered.map((notif, idx) => {
            const meta = TYPE_META[notif.type] ?? TYPE_META.reply;
            const { Icon, badgeBg, ringColor } = meta;
            const isUnread = !notif.read;

            const isLogoType = notif.type === "broadcast" || notif.type === "system";
            const avatarSrc = isLogoType ? "/logo.png" : notif.actorAvatar;

            const preview = (notif.type === "reply" || notif.type === "mention")
              ? stripHtml(notif.replyContent || "")
              : notif.body ?? notif.message ?? "";

            /* Actor label */
            const actorLabel =
              notif.type === "broadcast" || notif.type === "streak" || notif.type === "system"
                ? (notif.title ?? "Announcement")
                : notif.actorName;

            /* Body copy */
            const bodyCopy =
              notif.type === "broadcast" || notif.type === "streak" || notif.type === "system"
                ? (notif.body ?? notif.message ?? "")
                : notif.message;

            return (
              <motion.div
                key={notif.$id}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.15 }}
                onClick={() => handleNavigate(notif)}
                className="relative group cursor-pointer"
              >
                {/* Unread: full-height rose left border */}
                {isUnread && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-0 bottom-0 w-[3px] bg-rose-500 rounded-r-full pointer-events-none"
                  />
                )}

                {/* Row content — padding compensates for the 3px border */}
                <div
                  className={`
                    flex items-start gap-3.5 px-4 py-4
                    border-b border-white/[0.05]
                    transition-colors duration-150
                    ${isUnread ? "bg-rose-500/[0.028] pl-[calc(1rem+3px)]" : "bg-transparent"}
                    hover:bg-white/[0.025]
                  `}
                >
                  {/* Avatar + type badge */}
                  <div className="relative shrink-0 mt-0.5">
                    <div
                      className="w-10 h-10 rounded-full overflow-hidden bg-zinc-900 flex items-center justify-center"
                      style={{ outline: `1px solid ${ringColor}` }}
                    >
                      {avatarSrc ? (
                        <img src={avatarSrc} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-sm font-bold text-white/60">
                          {(notif.actorName || notif.title || "?").charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                    {/* Type badge — small dot on avatar corner */}
                    <div className={`
                      absolute -bottom-0.5 -right-0.5
                      w-[18px] h-[18px] rounded-full
                      ${badgeBg}
                      ring-2 ring-[#0d0d10]
                      flex items-center justify-center
                    `}>
                      <Icon size={9} color="white" />
                    </div>
                  </div>

                  {/* Text block */}
                  <div className="flex-1 min-w-0">
                    {/* Top row: actor name + timestamp */}
                    <div className="flex items-baseline justify-between gap-2 mb-0.5">
                      <span className="text-[13px] font-bold text-white leading-snug truncate">
                        {actorLabel}
                      </span>
                      <span className="text-[10px] font-mono text-white/30 shrink-0">
                        {timeAgo(notif.$createdAt)}
                      </span>
                    </div>

                    {/* Body message */}
                    {bodyCopy && (
                      <p className="text-[12px] text-white/55 leading-relaxed">
                        {bodyCopy}
                      </p>
                    )}

                    {/* Quoted preview (reply/mention content) */}
                    {preview && (
                      <p className="
                        mt-2 text-[11px] text-white/40 italic leading-relaxed
                        bg-white/[0.03] border border-white/[0.06]
                        rounded-lg px-3 py-2
                        line-clamp-2
                      ">
                        "{preview}"
                      </p>
                    )}
                  </div>

                  {/* Delete — always visible and tappable (mobile-safe) */}
                  <button
                    onClick={(e) => { e.stopPropagation(); remove(notif.$id); }}
                    aria-label="Delete notification"
                    className="
                      shrink-0 mt-0.5
                      w-8 h-8 rounded-xl
                      flex items-center justify-center
                      text-white/25 bg-transparent
                      hover:text-rose-400 hover:bg-rose-500/10
                      active:scale-90 active:text-rose-400
                      transition-all duration-150
                    "
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      )}
    </div>
  );
}