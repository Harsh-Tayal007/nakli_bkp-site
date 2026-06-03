import { motion } from "framer-motion";
import { Heart } from "lucide-react";
import { useState } from "react";

export function HeartFavorite({
  isLiked: controlledIsLiked,
  onClick,
  disabled = false,
  likeCount,
  className = "",
  buttonClassName = "",
  iconClassName = "",
  size = "large", // "small" | "large"
}) {
  const [localIsLiked, setLocalIsLiked] = useState(false);
  const isLiked = controlledIsLiked !== undefined ? controlledIsLiked : localIsLiked;

  const handleClick = (e) => {
    if (disabled) return;
    if (onClick) {
      onClick(e);
    } else {
      setLocalIsLiked(!localIsLiked);
    }
  };

  const isSmall = size === "small";

  return (
    <div className={className || (isSmall ? "flex items-center justify-center" : "flex items-center justify-center p-12")}>
      <motion.button
        onClick={handleClick}
        whileTap={{ scale: 0.9 }}
        className={buttonClassName || (isSmall 
          ? `flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] border shrink-0 transition-all font-display font-700 ${
              isLiked
                ? "bg-red-500/12 border-red-500/30 text-red-400"
                : "bg-zinc-800/60 border-zinc-700/60 text-zinc-500 hover:border-red-500/30 hover:text-red-400"
            }`
          : "rounded-full p-4 transition-colors hover:bg-gray-100 dark:hover:bg-gray-800")}
      >
        <motion.div
          animate={{
            scale: isLiked ? [1, 1.3, 1] : 1,
          }}
          transition={{
            duration: 0.3,
            ease: "easeInOut",
          }}
          className="flex items-center justify-center"
        >
          <Heart
            className={iconClassName || (isSmall
              ? `h-3 w-3 transition-colors ${isLiked ? "fill-red-400 text-red-400" : "text-zinc-500"}`
              : `h-8 w-8 transition-colors ${isLiked ? "fill-red-500 text-red-500" : "text-gray-400"}`)}
          />
        </motion.div>
        {isSmall && likeCount !== undefined && (
          <span className="font-display font-700">{likeCount}</span>
        )}
      </motion.button>
    </div>
  );
}
