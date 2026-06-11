import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { X } from "lucide-react";

export function ReactionsModal({
  reactionsModalMsgId,
  reactionsMap,
  activeReactionsTab,
  setActiveReactionsTab,
  onClose,
}) {
  if (!reactionsModalMsgId) return null;

  const msgReactions = reactionsMap[reactionsModalMsgId] || [];
  const emojis = Array.from(new Set(msgReactions.map((r) => r.emoji)));

  // Filter reactions based on active tab
  const filteredReactions =
    activeReactionsTab === "All"
      ? msgReactions
      : msgReactions.filter((r) => r.emoji === activeReactionsTab);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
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
            onClick={onClose}
            className="p-1 text-white/30 hover:text-white/60 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto py-2.5 border-b border-white/[0.06] no-scrollbar shrink-0">
          <button
            onClick={() => setActiveReactionsTab("All")}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold select-none transition-all duration-150 shrink-0
              ${
                activeReactionsTab === "All"
                  ? "bg-white/[0.08] text-white"
                  : "text-white/40 hover:text-white/60 hover:bg-white/5"
              }`}
          >
            All {msgReactions.length}
          </button>
          {emojis.map((emoji) => {
            const count = msgReactions.filter((r) => r.emoji === emoji).length;
            return (
              <button
                key={emoji}
                onClick={() => setActiveReactionsTab(emoji)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold select-none transition-all duration-150 shrink-0 flex items-center gap-1
                  ${
                    activeReactionsTab === emoji
                      ? "bg-white/[0.08] text-white"
                      : "text-white/40 hover:text-white/60 hover:bg-white/5"
                  }`}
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
                onClick={onClose}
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
      </motion.div>
    </motion.div>
  );
}
