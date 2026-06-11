import React from "react";
import { motion } from "framer-motion";
import { TypingDots } from "./TypingDots";

export function TypingIndicator({ typers }) {
  if (!typers.length) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 6 }}
      transition={{ duration: 0.2 }}
      className="flex items-center gap-2 px-1 mr-auto"
    >
      {/* tiny avatar stack */}
      <div className="flex -space-x-1.5">
        {typers.slice(0, 3).map((t) => (
          <div
            key={t.user_id}
            className="w-8 h-8 rounded-full overflow-hidden border-2 border-[#0d0d0e] bg-white/10 flex items-center justify-center shrink-0"
          >
            {t.avatar_url ? (
              <img
                src={t.avatar_url}
                alt=""
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-[9px] font-bold text-primary">
                {t.username?.charAt(0).toUpperCase()}
              </span>
            )}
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
