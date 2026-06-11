import React from "react";
import { motion } from "framer-motion";
import { X, ImageIcon, Send } from "lucide-react";

export function MediaPickerSlider({
  pendingImageUrls,
  onCancelOne,
  onClose,
  onAddMore,
  onSend,
  uploadingImage,
}) {
  if (pendingImageUrls.length === 0) return null;

  return (
    <motion.div
      initial={{ y: "100%" }}
      animate={{ y: 0 }}
      exit={{ y: "100%" }}
      transition={{ type: "spring", damping: 26, stiffness: 210 }}
      className="absolute bottom-0 left-0 right-0 z-[200] bg-[#121214] border-t border-white/10 rounded-t-3xl shadow-[0_-8px_32px_rgba(0,0,0,0.5)] flex flex-col max-h-[70vh] w-full"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06] shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/70 hover:text-white transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="flex flex-col items-center">
          <span className="text-sm font-bold text-white tracking-wide">Recents</span>
          <span className="text-[10px] text-white/50">
            {pendingImageUrls.length} / 5 Selected
          </span>
        </div>
        <div className="w-8" />
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 no-scrollbar relative">
        <div className="grid grid-cols-3 gap-3">
          {pendingImageUrls.map((item, idx) => (
            <div
              key={item.id}
              className="relative aspect-square w-full rounded-2xl overflow-hidden border border-white/10 bg-zinc-950 group shadow-md"
            >
              <img
                src={item.url}
                alt="Selection"
                className="w-full h-full object-cover select-none pointer-events-none"
              />
              <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#EC4899] text-white text-[10px] font-black flex items-center justify-center shadow-md select-none">
                {idx + 1}
              </div>
              <button
                type="button"
                onClick={() => onCancelOne && onCancelOne(idx)}
                className="absolute top-2 left-2 p-1.5 bg-black/60 hover:bg-black/80 rounded-full text-white/80 hover:text-white transition-colors"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
          {pendingImageUrls.length < 5 && (
            <button
              type="button"
              onClick={onAddMore}
              className="flex flex-col items-center justify-center aspect-square border-2 border-dashed border-white/10 hover:border-[#EC4899]/55 bg-white/5 hover:bg-white/10 rounded-2xl text-white/40 hover:text-white/80 transition-all gap-1.5"
            >
              <ImageIcon className="h-6 w-6" />
              <span className="text-[10px] font-bold uppercase tracking-wider">Add More</span>
            </button>
          )}
        </div>

        {/* Floating send button — bottom right over grid */}
        <div className="sticky bottom-0 flex justify-end pt-3 pb-1 pointer-events-none">
          <motion.button
            type="button"
            onClick={() => { onClose(); onSend(); }}
            whileTap={{ scale: 0.95 }}
            className="pointer-events-auto w-12 h-12 rounded-full bg-gradient-to-tr from-[#E11D48] to-[#EC4899] flex items-center justify-center text-white shadow-xl shadow-rose-500/30 active:scale-95"
          >
            <Send className="h-5 w-5 text-white" />
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}
