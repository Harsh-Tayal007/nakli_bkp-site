import React from "react";
import { motion } from "framer-motion";
import { CornerUpLeft, Edit3, Eye, Trash2 } from "lucide-react";
import { stripHtml } from "../helpers";

export function MessageContextMenu({
  popupAnchor,
  emojiBarHeight,
  dragViewMode,
  reactionView,
  isMe,
  isAdmin,
  imgSrc,
  reactions,
  onReply,
  onEdit,
  onCopy,
  onSeeReactions,
  onDelete,
  onExitDrag,
  onLockDrag,
  msg,
}) {
  if (dragViewMode !== "both" && dragViewMode !== "options") return null;
  if (reactionView === "picker") return null;

  const barGap = dragViewMode !== "options" ? emojiBarHeight : 6;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{
        type: "spring",
        stiffness: 480,
        damping: 34,
        exit: { type: "tween", ease: "easeIn", duration: 0.12 },
      }}
      style={{
        position: "fixed",
        pointerEvents: "auto",
        width: 176,
        backgroundColor: "#242426",
        ...(popupAnchor.dir === "up"
          ? { bottom: window.innerHeight - popupAnchor.top + barGap }
          : { top: popupAnchor.bottom + barGap }),
        ...(popupAnchor.align === "right"
          ? { right: window.innerWidth - popupAnchor.right }
          : { left: popupAnchor.left }),
      }}
      className="border border-white/[0.10] rounded-2xl overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,0.55)]"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Reply */}
      <button
        onClick={() => {
          if (onLockDrag) onLockDrag();
          if (onReply) onReply({ id: msg.$id, username: msg.username, text: msg.message });
          if (onExitDrag) onExitDrag(true);
        }}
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
          onClick={() => {
            if (onLockDrag) onLockDrag();
            if (onEdit) onEdit({ id: msg.$id, text: msg.message });
            if (onExitDrag) onExitDrag(true);
          }}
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
        onClick={() => {
          if (onLockDrag) onLockDrag();
          navigator.clipboard.writeText(stripHtml(msg.message));
          if (onExitDrag) onExitDrag(true);
        }}
        className="flex items-center justify-between w-full px-3.5 py-2.5
        text-[13px] font-medium text-white/85 hover:bg-white/[0.08]
        active:bg-white/[0.13] transition-colors"
      >
        <span>Copy</span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="w-3.5 h-3.5 text-white/40"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
          <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
        </svg>
      </button>

      {/* See Reactions */}
      {reactions.length > 0 && (
        <button
          onClick={() => {
            if (onLockDrag) onLockDrag();
            if (onSeeReactions) onSeeReactions(msg.$id);
            if (onExitDrag) onExitDrag(true);
          }}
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
            onClick={() => {
              if (onLockDrag) onLockDrag();
              if (onDelete) onDelete(msg.$id);
              if (onExitDrag) onExitDrag(true);
            }}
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
}
