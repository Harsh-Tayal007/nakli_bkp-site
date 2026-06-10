import { useState, useRef, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { createPortal } from "react-dom";
import {
  Bell, CheckCheck, MessageSquare, AtSign, UserPlus, X,
  Flame, Megaphone, ShieldAlert, ShieldCheck
} from "lucide-react";
import { motion, AnimatePresence, useAnimation, useDragControls, useMotionValue, useTransform } from "framer-motion";
import useNotifications from "@/hooks/useNotifications";

const timeAgo = (dateStr) => {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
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

// ── Avatar with type badge ─────────────────────────────────────────────────────
const NotifAvatar = ({ notif }) => {
  const meta = TYPE_META[notif.type] ?? TYPE_META.reply;
  const { Icon, color, iconBg, avatarBg, ring } = meta;

  const isLogoType = notif.type === "broadcast" || notif.type === "system";
  const avatarSrc = isLogoType ? "/logo.png" : notif.actorAvatar;

  return (
    <div className="relative shrink-0">
      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${avatarBg} ring-1 ${ring} overflow-hidden bg-zinc-900`}>
        {avatarSrc ? (
          <img src={avatarSrc} alt="" className="w-full h-full object-cover rounded-full" />
        ) : (
          <span className="text-sm font-bold text-foreground">
            {notif.actorName?.charAt(0).toUpperCase()}
          </span>
        )}
      </div>
      <div className={`absolute -bottom-0.5 -right-0.5 w-[16px] h-[16px] rounded-full
                       ${iconBg} ring-2 ring-background
                       flex items-center justify-center shadow-sm`}>
        <Icon size={8} className={color} />
      </div>
    </div>
  );
};

// ── Single Row Item ────────────────────────────────────────────────────────────
const NotifItem = ({ notif, onRead, onDelete, onNavigate, large = false }) => {
  const handleClick = () => {
    onNavigate(notif);
  };

  const rawPreview = (notif.type === "reply" || notif.type === "mention")
    ? stripHtml(notif.replyContent || "")
    : notif.body ?? notif.message ?? "";

  const preview = rawPreview.length > 80 ? rawPreview.slice(0, 80) + "…" : rawPreview;

  const Row = large ? motion.div : "div";
  const rowMotionProps = large
    ? {
        layout: true,
        initial: { opacity: 0, y: -4 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, x: 20 },
        transition: { duration: 0.15 },
      }
    : {};

  return (
    <Row
      {...rowMotionProps}
      onClick={handleClick}
      className={`relative flex items-start gap-3 cursor-pointer
                  transition-colors duration-150 group
                  ${large ? "px-5 py-4" : "px-4 py-3"}
                  ${notif.read
                    ? "hover:bg-zinc-900/50"
                    : "bg-rose-500/5 hover:bg-rose-500/10 border-l-2 border-l-rose-500"}`}
    >
      <NotifAvatar notif={notif} />
      <div className="flex-1 min-w-0 pt-0.5">
        <p className={`leading-snug ${large ? "text-sm" : "text-xs"}`}>
          {notif.type === "broadcast" || notif.type === "streak" || notif.type === "system" ? (
            <span className="font-semibold text-foreground">{notif.title ?? "Alert"}</span>
          ) : (
            <>
              <span className="font-semibold text-foreground">{notif.actorName}</span>
              <span className="text-muted-foreground"> {notif.message}</span>
            </>
          )}
        </p>
        {preview && (
          <p className={`mt-1.5 text-muted-foreground/70 leading-snug
                          bg-zinc-900/40 rounded-md px-2 py-1.5
                          border-l border-zinc-800 italic line-clamp-2
                          ${large ? "text-xs" : "text-[11px]"}`}>
            "{preview}"
          </p>
        )}
        <p className={`text-muted-foreground/40 mt-1 ${large ? "text-xs" : "text-[10px]"}`}>
          {timeAgo(notif.$createdAt)}
        </p>
      </div>
      <button
        onClick={(e) => { e.stopPropagation(); onDelete(notif.$id); }}
        className={`shrink-0 transition-opacity p-1.5 rounded-lg
                    text-muted-foreground hover:text-foreground hover:bg-zinc-800 mt-0.5
                    ${large ? "opacity-30 hover:opacity-100" : "opacity-0 group-hover:opacity-100"}`}
        aria-label="Delete notification"
      >
        <X size={13} />
      </button>
    </Row>
  );
};

// ── Empty / Skeleton ───────────────────────────────────────────────────────────
const EmptyState = ({ large = false }) => (
  <div className={`flex flex-col items-center justify-center gap-3 ${large ? "py-24" : "py-14"}`}>
    <div className={`rounded-full bg-zinc-900/60 flex items-center justify-center
                     ${large ? "w-16 h-16" : "w-12 h-12"}`}>
      <Bell size={large ? 26 : 20} className="text-muted-foreground/25" />
    </div>
    <p className={`text-muted-foreground/50 font-medium ${large ? "text-sm" : "text-xs"}`}>
      You're all caught up!
    </p>
  </div>
);

const LoadingSkeleton = ({ count = 3, large = false }) => (
  <div className="py-1">
    {[...Array(count)].map((_, i) => (
      <div key={i} className={`flex items-start gap-3 animate-pulse
                               ${large ? "px-5 py-4" : "px-4 py-3"}`}>
        <div className="w-10 h-10 rounded-full bg-zinc-800 shrink-0" />
        <div className="flex-1 space-y-2 pt-1">
          <div className="h-3.5 bg-zinc-800 rounded w-3/4" />
          <div className="h-8 bg-zinc-800/60 rounded w-full" />
          <div className="h-2.5 bg-zinc-800/40 rounded w-1/4" />
        </div>
      </div>
    ))}
  </div>
);

const MAX_PREVIEW = 5;

// ── Shared notification list content ───────────────────────────────────────────
const NotifContent = ({ notifications, totalCount, unreadCount, isLoading, markRead,
  markAllRead, remove, onNavigate, large = false, onClose }) => {
  // In the bell popup/sheet, cap the displayed list to MAX_PREVIEW
  const displayed = notifications.slice(0, MAX_PREVIEW);
  const hasMore = totalCount > MAX_PREVIEW;

  return (
    <>
      <div className={`flex items-center justify-between border-b border-zinc-800 shrink-0
                       ${large ? "px-5 py-2.5" : "px-4 py-3"}`}>
        <div className="flex items-center gap-2">
          <Bell size={large ? 15 : 12} className="text-muted-foreground" />
          <span className={`font-semibold text-foreground ${large ? "text-base" : "text-sm"}`}>
            Notifications
          </span>
          {unreadCount > 0 && (
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full
                             bg-rose-650 text-white leading-none">
              {unreadCount > 99 ? "99+" : `${unreadCount} new`}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button onClick={markAllRead}
              className={`flex items-center gap-1 font-medium
                         text-muted-foreground hover:text-rose-500 transition-colors
                         ${large ? "text-xs" : "text-[11px]"}`}>
              <CheckCheck size={large ? 13 : 11} />
              Mark all read
            </button>
          )}
          {!large && (
            <button onClick={onClose}
              className="w-6 h-6 rounded-full flex items-center justify-center
                         text-muted-foreground hover:text-foreground hover:bg-zinc-850
                         transition-colors ml-1">
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      <div
        className={`overflow-y-auto overscroll-contain divide-y divide-zinc-850/50
                    ${large ? "flex-1" : "max-h-[400px]"}`}
        style={{ scrollbarWidth: "none" }}
      >
        {isLoading
          ? <LoadingSkeleton count={large ? MAX_PREVIEW : 3} large={large} />
          : displayed.length === 0
            ? <EmptyState large={large} />
            : large
              ? (
                <AnimatePresence initial={false}>
                  {displayed.map(notif => (
                    <NotifItem key={notif.$id} notif={notif} large={large}
                      onRead={markRead} onDelete={remove} onNavigate={onNavigate} />
                  ))}
                </AnimatePresence>
              )
              : displayed.map(notif => (
                <NotifItem key={notif.$id} notif={notif}
                  onRead={markRead} onDelete={remove} onNavigate={onNavigate} />
              ))
        }
      </div>

      {/* Footer: always shown when there are any notifications */}
      {(displayed.length > 0 || hasMore) && (
        <div className="border-t border-zinc-800 flex items-center justify-between px-4 py-2.5 shrink-0">
          <p className="text-[10px] text-muted-foreground/35">
            {hasMore
              ? `Showing ${MAX_PREVIEW} of ${totalCount}`
              : `${totalCount} notification${totalCount !== 1 ? "s" : ""}`
            }
          </p>
          {hasMore && (
            <button
              onClick={() => { onClose(); window.location.href = "/dashboard/notifications"; }}
              className="text-[11px] text-rose-500 hover:underline font-medium"
            >
              View all →
            </button>
          )}
        </div>
      )}
    </>
  );
};

// ── Bell Button ────────────────────────────────────────────────────────────────
const BellButton = ({ bellRef, onClick, hasUnread, unreadCount }) => {
  const controls = useAnimation();
  const prevRef = useRef(unreadCount);

  useEffect(() => {
    if (unreadCount > prevRef.current) {
      controls.start({
        rotate: [0, -28, 28, -22, 22, -12, 12, -6, 6, 0],
        transition: { duration: 0.8, ease: "easeInOut" },
      });
    }
    prevRef.current = unreadCount;
  }, [unreadCount, controls]);

  return (
    <button
      ref={bellRef}
      onClick={onClick}
      className="relative flex items-center justify-center w-9 h-9 rounded-full
                 bg-white/5 hover:bg-white/10 border border-white/5
                 transition-all duration-150 active:scale-95"
      aria-label="Notifications"
    >
      <motion.div animate={controls} style={{ transformOrigin: "50% 20%" }}>
        <Bell size={16} className={`transition-colors duration-300
                                    ${hasUnread ? "text-rose-500" : "text-zinc-400"}`} />
      </motion.div>
      {hasUnread && (
        <span className="absolute inset-0 rounded-full ring-2 ring-rose-500/20 pointer-events-none" />
      )}
      <AnimatePresence>
        {unreadCount > 0 && (
          <motion.span
            key="badge"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 25 }}
            className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1
                       rounded-full bg-rose-600 text-white
                       text-[9px] font-bold flex items-center justify-center
                       leading-none shadow-sm"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
};

// ── Mobile Bottom Sheet (Framer Motion gestures) ────────────────────────────────
const MobileSheet = ({ onClose, contentProps }) => {
  const y = useMotionValue(0);
  const dragControls = useDragControls();
  const backdropOpacity = useTransform(y, [0, 300], [1, 0]);
  const borderRadius = useTransform(y, [0, 100], [16, 28]);

  const handleDragEnd = (_, info) => {
    if (info.offset.y > 120 || info.velocity.y > 500) onClose();
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        style={{
          position: "fixed", inset: 0, zIndex: 9998,
          backgroundColor: "rgba(0,0,0,0.7)",
          backdropFilter: "blur(6px)",
          WebkitBackdropFilter: "blur(6px)",
          opacity: backdropOpacity,
        }}
        onClick={onClose}
      />
      <motion.div
        drag="y" dragControls={dragControls} dragListener={false}
        dragConstraints={{ top: 0 }} dragElastic={{ top: 0.05, bottom: 0.3 }}
        onDragEnd={handleDragEnd}
        style={{
          position: "fixed", left: 0, right: 0, bottom: 0, top: 72,
          zIndex: 9999, y,
          borderTopLeftRadius: borderRadius, borderTopRightRadius: borderRadius,
          paddingBottom: "calc(env(safe-area-inset-bottom, 16px) + 8px)",
        }}
        initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 360, damping: 35 }}
        className="bg-[#121214] border-t border-zinc-800 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col items-center py-3.5 shrink-0 cursor-grab active:cursor-grabbing touch-none select-none"
          onPointerDown={(e) => dragControls.start(e)}>
          <motion.div
            style={{
              width: useTransform(y, [0, 80], [36, 48]),
            }}
            className="h-[5px] rounded-full bg-white/20"
          />
        </div>
        <NotifContent {...contentProps} large />
      </motion.div>
    </>
  );
};

// ── Main Bell Trigger ──────────────────────────────────────────────────────────
export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const [isMobile, setIsMobile] = useState(false);
  const triggerRef = useRef(null);
  const dropdownRef = useRef(null);

  const location = useLocation();
  const navigate = useNavigate();

  const { notifications, unreadCount, isLoading, markRead, markAllRead, remove } =
    useNotifications();

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 640);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const updatePos = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) setPos({ top: rect.bottom + 8, right: window.innerWidth - rect.right });
  };

  useEffect(() => {
    if (!open || isMobile) return;
    const handler = (e) => {
      if (!dropdownRef.current?.contains(e.target) &&
          !triggerRef.current?.contains(e.target))
        setOpen(false);
    };
    document.addEventListener("pointerdown", handler);
    return () => document.removeEventListener("pointerdown", handler);
  }, [open, isMobile]);

  useEffect(() => {
    if (!open || isMobile) return;
    updatePos();
    window.addEventListener("scroll", updatePos, { passive: true });
    window.addEventListener("resize", updatePos);
    return () => {
      window.removeEventListener("scroll", updatePos);
      window.removeEventListener("resize", updatePos);
    };
  }, [open, isMobile]);

  // Prevent double scrolling
  useEffect(() => {
    if (!isMobile) return;

    const origBody = document.body.style.overflow;
    if (open) {
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.body.style.overflow = origBody;
    };
  }, [open, isMobile]);

  const isTransitioningRef = useRef(false);
  const prevOpenRef = useRef(open);

  // Handle focus blurring and transitioning cooldown when sheet is closed
  useEffect(() => {
    if (prevOpenRef.current && !open) {
      triggerRef.current?.blur();
      isTransitioningRef.current = true;
      setTimeout(() => {
        isTransitioningRef.current = false;
      }, 400);
    }
    prevOpenRef.current = open;
  }, [open]);

  // Handle hash changes for mobile sheet back button gesture close
  useEffect(() => {
    if (!isMobile) return;
    if (location.hash === "#notifications") {
      setOpen(true);
    } else {
      setOpen(false);
    }
  }, [location.hash, isMobile]);

  const handleOpen = () => {
    if (isTransitioningRef.current) return;
    if (isMobile) {
      if (!open) {
        navigate(location.pathname + "#notifications");
      } else if (window.location.hash === "#notifications") {
        navigate(-1);
      }
    } else {
      setOpen(v => !v);
    }
  };

  const close = () => {
    if (isTransitioningRef.current) return;
    if (isMobile && window.location.hash === "#notifications") {
      navigate(-1);
    } else {
      setOpen(false);
    }
  };

  const handleNavigate = async (notif) => {
    close();

    if (!notif.read) {
      try {
        await markRead(notif.$id);
      } catch (err) {
        console.warn("[NotificationBell] Failed to mark notification as read:", err.message);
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
      window.location.href = "/dashboard/notifications";
      return;
    }

    if (notif.type === "streak") {
      window.location.href = "/dashboard";
      return;
    }

    if (notif.threadId) {
      // "chat" is the special sentinel threadId used by chatroom notifications —
      // it doesn't correspond to any forum thread, so route to the chatroom directly.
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

  const contentProps = {
    notifications,
    totalCount: notifications.length,
    unreadCount,
    isLoading,
    markRead,
    markAllRead,
    remove,
    onNavigate: handleNavigate,
    onClose: close,
  };

  return (
    <>
      <BellButton
        bellRef={triggerRef}
        onClick={handleOpen}
        hasUnread={unreadCount > 0}
        unreadCount={unreadCount}
      />

      {open && createPortal(
        <AnimatePresence>
          {!isMobile && pos && (
            <motion.div
              key="desktop-dropdown"
              ref={dropdownRef}
              initial={{ opacity: 0, scale: 0.97, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -4 }}
              transition={{ duration: 0.13 }}
              style={{ position: "fixed", top: pos.top, right: pos.right, zIndex: 9999 }}
              className="w-[320px] rounded-2xl border border-zinc-800 bg-[#121214]
                         shadow-[0_24px_64px_rgba(0,0,0,0.65)] overflow-hidden
                         flex flex-col origin-top-right"
            >
              <NotifContent {...contentProps} />
            </motion.div>
          )}

          {isMobile && (
            <MobileSheet key="mobile-sheet" onClose={close} contentProps={contentProps} />
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}
