import React from "react";

export function TypingDots() {
  return (
    <div className="flex items-center gap-[4.5px] py-0.5">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-[7px] h-[7px] rounded-full bg-white/50"
          style={{
            animation: "typingPop 1.2s ease-in-out infinite",
            animationDelay: `${i * 0.18}s`,
          }}
        />
      ))}
    </div>
  );
}
