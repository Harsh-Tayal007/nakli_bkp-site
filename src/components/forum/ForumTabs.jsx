import React from "react";
import { useFlairs } from "@/hooks/forum/useFlairs";
import { Layers } from "lucide-react";

/**
 * Premium glassmorphic navigation bar displaying dynamic flairs with custom colors
 * @param {object} param0
 * @param {string} param0.activeFlairId
 * @param {function} param0.onChange
 * @returns {React.ReactElement}
 */
export function ForumTabs({ activeFlairId, onChange }) {
  const { flairs, loading } = useFlairs();

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-3 pt-1 scroll-hide no-scrollbar">
      {/* All Tab */}
      <button
        onClick={() => onChange("all")}
        className={`px-4 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all duration-200 border whitespace-nowrap flex items-center gap-1.5 cursor-pointer
          ${activeFlairId === "all"
            ? "bg-[#E11D48] text-white border-[#E11D48] shadow-[0_0_12px_rgba(225,29,72,0.3)]"
            : "bg-white/[0.02] text-zinc-400 border-zinc-800/80 hover:text-zinc-200 hover:border-zinc-700/80"}`}
      >
        <Layers size={13} />
        All Discussions
      </button>

      {/* Dynamic Flairs */}
      {loading ? (
        <div className="flex gap-2">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-8 w-24 bg-white/[0.02] border border-zinc-800/60 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        flairs.map((flair) => {
          const isSelected = activeFlairId === flair.$id;
          const flairColor = flair.color || "#E11D48";
          
          return (
            <button
              key={flair.$id}
              onClick={() => onChange(flair.$id)}
              style={
                isSelected
                  ? {
                      backgroundColor: flairColor,
                      borderColor: flairColor,
                      color: "#fff",
                      boxShadow: `0 0 14px ${flairColor}40`,
                    }
                  : {
                      borderColor: `${flairColor}30`,
                      color: flairColor,
                      backgroundColor: `${flairColor}08`,
                    }
              }
              className={`px-4 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all duration-200 border whitespace-nowrap cursor-pointer hover:scale-[1.02] active:scale-[0.98]`}
            >
              # {flair.name}
            </button>
          );
        })
      )}
    </div>
  );
}

export default ForumTabs;
