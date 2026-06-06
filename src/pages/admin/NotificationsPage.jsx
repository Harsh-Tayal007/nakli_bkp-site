import { useState } from "react";
import useNotifications from "@/hooks/useNotifications";
import {
  Bell, CheckCheck, Trash2, ShieldAlert, Flame,
  Megaphone, MessageSquare, AtSign, UserPlus, ArrowLeft, RefreshCw
} from "lucide-react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";

const timeAgo = (dateStr) => {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(dateStr).toLocaleDateString();
};

const stripHtml = (html = "") =>
  html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

const TYPE_META = {
  reply: { Icon: MessageSquare, color: "text-white", iconBg: "bg-rose-500", avatarBg: "bg-rose-500/15", ring: "ring-rose-500/30" },
  mention: { Icon: AtSign, color: "text-white", iconBg: "bg-purple-500", avatarBg: "bg-purple-500/15", ring: "ring-purple-500/30" },
  follow: { Icon: UserPlus, color: "text-white", iconBg: "bg-green-500", avatarBg: "bg-green-500/15", ring: "ring-green-500/30" },
  streak: { Icon: Flame, color: "text-white", iconBg: "bg-orange-500", avatarBg: "bg-orange-500/15", ring: "ring-orange-500/30" },
  system: { Icon: ShieldAlert, color: "text-white", iconBg: "bg-red-500", avatarBg: "bg-red-500/15", ring: "ring-red-500/30" },
  broadcast: { Icon: Megaphone, color: "text-white", iconBg: "bg-yellow-500", avatarBg: "bg-yellow-500/15", ring: "ring-yellow-500/30" },
};

export function NotificationsPage() {
  const { notifications, unreadCount, isLoading, markRead, markAllRead, remove, refresh } = useNotifications();
  const [filter, setFilter] = useState("all"); // "all", "unread", "broadcast", "mention"

  const filtered = notifications.filter(n => {
    if (filter === "unread") return !n.read;
    if (filter === "broadcast") return n.recipientId === "broadcast" || n.type === "broadcast";
    if (filter === "mention") return n.type === "mention" || n.type === "reply";
    return true;
  });

  const handleNavigate = async (notif) => {
    if (!notif.read) {
      try {
        await markRead(notif.$id);
      } catch (err) {
        console.warn("[NotificationsPage] Failed to mark notification as read:", err.message);
      }
    }
    if (notif.actionUrl) {
      window.location.href = notif.actionUrl;
      return;
    }
    if (notif.type === "follow" && notif.actorUsername) {
      window.location.href = `/profile/${notif.actorUsername}`;
      return;
    }
    if (notif.type === "system") {
      return; // already on notifications archive page
    }
    if (notif.type === "streak") {
      window.location.href = "/dashboard";
      return;
    }
    if (notif.threadId) {
      // "chat" is the sentinel threadId for chatroom notifications — not a real forum thread.
      if (notif.threadId === "chat") {
        window.location.href = "/chat";
        return;
      }
      window.location.href = notif.replyId
        ? `/forum/${notif.threadId}#reply-${notif.replyId}`
        : `/forum/${notif.threadId}`;
      return;
    }
    window.location.href = "/dashboard";
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12 px-4 pt-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-white/35">
            <Bell className="h-3 w-3 text-[#E11D48]" />
            <span>Updates Hub</span>
          </div>
          <h1 className="font-heading font-black text-2xl sm:text-3xl text-white leading-tight">
            Notifications Center
          </h1>
          <p className="text-xs text-white/40 leading-relaxed">
            Stay updated with replies, tags, follows, and global broadcast announcements.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => refresh()}
            className="flex items-center justify-center p-2 rounded-xl bg-white/5 border border-white/8 text-white/60 hover:text-white hover:bg-white/10 transition-all active:scale-95"
            title="Sync Notifications"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
          </button>
          {unreadCount > 0 && (
            <button
              onClick={markAllRead}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500/10 border border-rose-500/25 text-[#E11D48] text-xs font-semibold hover:bg-rose-500/20 transition-colors"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 scrollbar-none border-b border-white/5">
        {[
          { id: "all", label: "All" },
          { id: "unread", label: `Unread (${unreadCount})` },
          { id: "broadcast", label: "Broadcasts" },
          { id: "mention", label: "Replies & Tags" }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border shrink-0
              ${filter === tab.id
                ? "bg-white text-zinc-950 border-white"
                : "bg-transparent text-white/40 border-transparent hover:text-white/70"
              }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Notifications List */}
      <div className="rounded-2xl border border-white/8 bg-[#121214]/40 overflow-hidden divide-y divide-white/5">
        {isLoading && filtered.length === 0 ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <RefreshCw className="h-6 w-6 animate-spin text-rose-500" />
            <p className="text-xs text-white/30">Syncing updates...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 flex flex-col items-center justify-center gap-4 text-center px-6">
            <div className="w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center">
              <Bell className="h-6 w-6 text-white/20" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-white">No notifications found</h3>
              <p className="text-xs text-white/30 max-w-[280px]">
                {filter === "unread"
                  ? "You have read all your notifications!"
                  : filter === "broadcast"
                  ? "No announcements have been made yet."
                  : filter === "mention"
                  ? "No replies or user tags found."
                  : "You're all caught up!"}
              </p>
            </div>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {filtered.map((notif) => {
              const meta = TYPE_META[notif.type] ?? TYPE_META.reply;
              const { Icon, color, iconBg, avatarBg, ring } = meta;
              const isUnread = !notif.read;
              const rawPreview = (notif.type === "reply" || notif.type === "mention")
                ? stripHtml(notif.replyContent || "")
                : notif.body ?? notif.message ?? "";

              return (
                <motion.div
                  key={notif.$id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.15 }}
                  onClick={() => handleNavigate(notif)}
                  className={`flex items-start gap-4 p-5 cursor-pointer transition-colors relative group
                    ${isUnread
                      ? "bg-rose-500/[0.03] hover:bg-rose-500/[0.06] border-l-2 border-l-[#E11D48]"
                      : "hover:bg-white/[0.01]"
                    }`}
                >
                  {/* Icon/Avatar */}
                  {(() => {
                    const isLogoType = notif.type === "broadcast" || notif.type === "system";
                    const avatarSrc = isLogoType ? "/logo.png" : notif.actorAvatar;
                    return (
                      <div className="relative shrink-0">
                        <div className={`w-11 h-11 rounded-full flex items-center justify-center ${avatarBg} ring-1 ${ring} overflow-hidden bg-zinc-900`}>
                          {avatarSrc ? (
                            <img src={avatarSrc} alt="" className="w-full h-full object-cover rounded-full" />
                          ) : (
                            <span className="text-sm font-bold text-foreground">
                              {(notif.actorName || notif.title || "?").charAt(0).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className={`absolute -bottom-0.5 -right-0.5 w-[18px] h-[18px] rounded-full
                                       ${iconBg} ring-2 ring-[#121214]
                                       flex items-center justify-center shadow-sm`}>
                          <Icon size={9} className={color} />
                        </div>
                      </div>
                    );
                  })()}

                  {/* Content */}
                  <div className="flex-1 min-w-0 pt-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-white/40 font-mono">
                        {timeAgo(notif.$createdAt)}
                      </p>
                      {isUnread && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#E11D48]" />
                      )}
                    </div>

                    <p className="text-sm font-medium text-white/90 mt-1 leading-snug">
                      {notif.type === "broadcast" || notif.type === "streak" || notif.type === "system" ? (
                        <span className="font-bold text-white">{notif.title ?? "Announcement"}</span>
                      ) : (
                        <>
                          <span className="font-bold text-white">{notif.actorName}</span>
                          <span className="text-white/60"> {notif.message}</span>
                        </>
                      )}
                    </p>

                    {rawPreview && (
                      <p className="mt-2 text-xs text-white/45 bg-white/[0.02] border border-white/5 rounded-xl px-3 py-2.5 italic line-clamp-3 leading-relaxed">
                        "{rawPreview}"
                      </p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="shrink-0 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        remove(notif.$id);
                      }}
                      className="p-2 rounded-xl text-white/40 hover:text-white hover:bg-white/10 transition-colors"
                      title="Delete notification"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
