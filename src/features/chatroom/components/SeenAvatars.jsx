import React, { useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Eye } from "lucide-react";

export function SeenAvatars({ seenBy, currentUserId }) {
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
            {s.avatar_url ? (
              <img
                src={s.avatar_url}
                alt=""
                className="w-full h-full object-cover select-none pointer-events-none"
                draggable={false}
                style={{ WebkitUserDrag: "none", WebkitTouchCallout: "none", userSelect: "none" }}
              />
            ) : (
              <span className="text-[6px] font-bold text-primary">
                {s.username?.charAt(0).toUpperCase()}
              </span>
            )}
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
            <p className="text-[9px] uppercase text-white/30 font-bold tracking-widest mb-1.5 px-1">
              Seen by
            </p>
            <div className="space-y-1 max-h-40 overflow-y-auto no-scrollbar">
              {viewers.map((s) => (
                <Link
                  key={s.user_id}
                  to={`/profile/${s.username}`}
                  onClick={() => setExpanded(false)}
                  className="flex items-center gap-2 px-1 py-0.5 rounded-lg hover:bg-white/5 transition-colors"
                >
                  <div className="w-5 h-5 rounded-full overflow-hidden bg-white/10 flex items-center justify-center shrink-0">
                    {s.avatar_url ? (
                      <img
                        src={s.avatar_url}
                        alt=""
                        className="w-full h-full object-cover select-none pointer-events-none"
                        draggable={false}
                        style={{ WebkitUserDrag: "none", WebkitTouchCallout: "none", userSelect: "none" }}
                      />
                    ) : (
                      <span className="text-[7px] font-bold text-primary">
                        {s.username?.charAt(0).toUpperCase()}
                      </span>
                    )}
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
