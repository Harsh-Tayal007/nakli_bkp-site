import React from "react";
import { motion } from "framer-motion";
import { ChevronLeft } from "lucide-react";
import { trackEmojiUsage } from "../utils/emojiUtils";

export const EMOJI_KEYWORDS = {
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

export const CATEGORIZED_EMOJIS = [
  { name: "Smileys", emojis: ["😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "😊", "😇", "🙂", "🙃", "😉", "😌", "😍", "🥰", "😘", "😋", "😛", "😝", "😜", "🤪", "🤨", "🧐", "🤓", "😎", "🤩", "🥳", "😏", "😒", "😞", "😔", "😟", "😕", "🙁", "☹️", "😣", "😖", "😫", "😩", "🥺", "😢", "😭", "😤", "😠", "😡", "🤬", "🤯", "😳", "🥵", "🥶", "😱", "😨", "😰", "😥", "😓", "🤗", "🤔", "🤭", "🤫", "🤥", "😶", "😐", "😑", "😬", "🙄", "😯", "😦", "😧", "😮", "😲", "😴", "🤤", "😪", "😵", "🤐", "🥴", "🤢", "🤮", "🤧", "😷", "🤒", "🤕"] },
  { name: "Hearts & Hands", emojis: ["❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍", "🤎", "💔", "❣️", "💕", "💞", "💓", "💗", "💖", "💘", "💝", "💟", "🤝", "👍", "👎", "👊", "✊", "🤛", "🤜", "🤞", "🤟", "🤘", "👌", "🤌", "🤏", "👈", "👉", "👆", "👇", "☝️", "✋", "🤚", "🖐️", "🖖", "👋", "✍️", "👏", "🙌", "👐", "🤲", "🙏"] },
  { name: "Fire & Life", emojis: ["🔥", "✨", "🌟", "⚡", "💥", "💯", "🎉", "👑", "💀", "👻", "👽", "🤖", "💩", "👀", "🧠", "❤️‍🔥", "❤️‍🩹"] },
  { name: "Animals", emojis: ["🐶", "🐱", "🐭", "🐹", "🐰", "🦊", "🐻", "🐼", "🐨", "🐯", "🦁", "🐮", "🐷", "🐸", "🐵", "🐔", "🐧", "🐦", "🦆", "🦅", "🦉", "🐺", "🦄", "🐝", "🦋", "🐢", "🐍", "🐙", "🦑", "🐠", "🐟", "🐬", "🐳", "🦈", "🐆", "🦓", "🦍", "🦒"] },
  { name: "Activities", emojis: ["⚽", "🏀", "🏈", "⚾", "🎾", "🏐", "🏉", "🎱", "🏓", "🏸", "⛳", "🎣", "🥋", "🥊", "🎿", "🏂", "🛹", "🧗", "🚴", "🏋️", "🏊", "🧘"] },
];

export function EmojiPicker({
  popupAnchor,
  reactions,
  userId,
  searchQuery,
  setSearchQuery,
  onToggleReaction,
  onExitDrag,
  onLockDrag,
  onBack,
  dragViewMode,
  msgId,
}) {
  if (dragViewMode !== "both" && dragViewMode !== "reactions") return null;

  return (
    <motion.div
      key="picker"
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.92 }}
      transition={{
        type: "spring",
        stiffness: 500,
        damping: 34,
        exit: { type: "tween", ease: "easeIn", duration: 0.12 },
      }}
      style={{
        position: "fixed",
        pointerEvents: "auto",
        width: 256,
        height: 228,
        backgroundColor: "#1e1e20",
        ...(popupAnchor.dir === "up"
          ? { bottom: window.innerHeight - popupAnchor.top + 6 }
          : { top: popupAnchor.bottom + 6 }),
        ...(popupAnchor.align === "right"
          ? { right: window.innerWidth - popupAnchor.right }
          : { left: popupAnchor.left }),
      }}
      className="border border-white/[0.12] rounded-2xl shadow-[0_12px_48px_rgba(0,0,0,0.65)] flex flex-col"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Back + search */}
      <div className="flex items-center gap-2 px-2.5 pt-2.5 pb-2 shrink-0">
        <button
          onClick={() => {
            if (onLockDrag) onLockDrag();
            if (onBack) onBack();
            setSearchQuery("");
          }}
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
            const filtered = cat.emojis.filter((emoji) => {
              if (!q) return true;
              return (
                emoji.includes(q) ||
                (EMOJI_KEYWORDS[emoji] || "").toLowerCase().includes(q)
              );
            });
            if (!filtered.length) return null;
            totalMatch += filtered.length;
            return (
              <div key={cat.name}>
                <p className="text-[9px] font-bold text-white/25 uppercase tracking-widest mb-1">
                  {cat.name}
                </p>
                <div className="grid grid-cols-7 gap-[2px] justify-items-center">
                  {filtered.map((emoji) => {
                    const hasReacted = reactions.some(
                      (r) => r.user_id === userId && r.emoji === emoji
                    );
                    return (
                      <motion.button
                        key={emoji}
                        type="button"
                        whileHover={{ scale: 1.22 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={() => {
                          if (onLockDrag) onLockDrag();
                          trackEmojiUsage(emoji);
                          if (onToggleReaction) onToggleReaction(msgId, emoji);
                          if (onExitDrag) onExitDrag(true);
                        }}
                        className={`text-lg w-9 h-9 rounded-lg flex items-center justify-center select-none transition-colors duration-150
                        ${
                          hasReacted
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
          return totalMatch === 0 ? (
            <p className="text-center text-xs text-white/20 py-8">No results.</p>
          ) : (
            rows
          );
        })()}
      </div>
    </motion.div>
  );
}
