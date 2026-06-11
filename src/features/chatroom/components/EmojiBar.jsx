import React from "react";
import { motion } from "framer-motion";
import { trackEmojiUsage } from "../utils/emojiUtils";

export function EmojiBar({
  quickEmojis,
  reactions,
  userId,
  popupAnchor,
  emojiBarRef,
  onToggleReaction,
  onExitDrag,
  onLockDrag,
  onOpenPicker,
  dragViewMode,
  msgId,
}) {
  if (dragViewMode !== "both" && dragViewMode !== "reactions") return null;

  return (
    <motion.div
      ref={emojiBarRef}
      initial={{ opacity: 0, scale: 0.85, y: popupAnchor.dir === "up" ? 8 : -8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.85, y: popupAnchor.dir === "up" ? 8 : -8 }}
      transition={{
        type: "spring",
        stiffness: 550,
        damping: 32,
        exit: { type: "tween", ease: "easeIn", duration: 0.12 },
      }}
      style={{
        position: "fixed",
        pointerEvents: "auto",
        ...(popupAnchor.dir === "up"
          ? { bottom: window.innerHeight - popupAnchor.top + 6 }
          : { top: popupAnchor.bottom + 6 }),
        ...(popupAnchor.align === "right"
          ? { right: window.innerWidth - popupAnchor.right }
          : { left: popupAnchor.left }),
        backgroundColor: "#28282a",
      }}
      className="flex items-center gap-0.5 border border-white/[0.14] px-1.5 py-1 rounded-full shadow-[0_8px_32px_rgba(0,0,0,0.6)]"
      onClick={(e) => e.stopPropagation()}
    >
      {quickEmojis.map((emoji) => {
        const hasReacted = reactions.some(
          (r) => r.user_id === userId && r.emoji === emoji
        );
        return (
          <motion.button
            key={emoji}
            type="button"
            whileHover={{ scale: 1.28, y: -3 }}
            whileTap={{ scale: 0.88 }}
            onClick={() => {
              if (onLockDrag) onLockDrag();
              trackEmojiUsage(emoji);
              if (onToggleReaction) onToggleReaction(msgId, emoji);
              if (onExitDrag) onExitDrag(true);
            }}
            className={`text-xl w-10 h-10 rounded-full flex items-center justify-center select-none transition-colors duration-150
            ${
              hasReacted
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
        onClick={(e) => {
          e.stopPropagation();
          if (onLockDrag) onLockDrag();
          if (onOpenPicker) onOpenPicker();
        }}
        className="w-9 h-9 rounded-full flex items-center justify-center select-none ml-0.5
        bg-white/[0.12] hover:bg-white/[0.22] border border-white/25 hover:border-white/50
        text-white/80 hover:text-white transition-colors duration-150"
        title="More emojis"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="w-3.5 h-3.5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2.5"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 4.5v15m7.5-7.5h-15"
          />
        </svg>
      </motion.button>
    </motion.div>
  );
}
