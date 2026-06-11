import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Download, ChevronLeft, X } from "lucide-react";
import { useToast } from "@/context/ToastContext";
import { saveImageToDevice } from "@/lib/saveMedia";

export function ImageLightbox({ src: srcProp, onClose }) {
  const { showSuccess, showError } = useToast();
  const [saving, setSaving] = useState(false);

  // If srcProp is an object, extract the active src and images array
  const isObject = typeof srcProp === "object" && srcProp !== null;
  const initialSrc = isObject ? srcProp.src : srcProp;
  const images = isObject ? srcProp.images : null;
  const senderName = isObject ? srcProp.senderName : null;
  const senderAvatar = isObject ? srcProp.senderAvatar : null;
  const sentTime = isObject ? srcProp.sentTime : null;

  const [currentIndex, setCurrentIndex] = useState(() => {
    if (images && images.length > 0) {
      const idx = images.indexOf(initialSrc);
      return idx !== -1 ? idx : 0;
    }
    return 0;
  });

  const activeSrc = images && images.length > 0 ? images[currentIndex] : initialSrc;

  const handleSave = useCallback(async () => {
    if (saving) return;
    setSaving(true);
    try {
      const result = await saveImageToDevice(activeSrc, `chat-${Date.now()}.jpg`);
      if (result.success) showSuccess(result.message || "Saved to gallery");
      else showError(result.message || "Save failed.");
    } finally {
      setSaving(false);
    }
  }, [activeSrc, saving, showSuccess, showError]);

  const handlePrev = useCallback((e) => {
    e?.stopPropagation();
    if (images && images.length > 0) {
      setCurrentIndex((prev) => (prev > 0 ? prev - 1 : images.length - 1));
    }
  }, [images]);

  const handleNext = useCallback((e) => {
    e?.stopPropagation();
    if (images && images.length > 0) {
      setCurrentIndex((prev) => (prev < images.length - 1 ? prev + 1 : 0));
    }
  }, [images]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (images && images.length > 0) {
        if (e.key === "ArrowLeft") handlePrev();
        if (e.key === "ArrowRight") handleNext();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, images, handlePrev, handleNext]);

  // Framer Motion drag handlers for swipe gesture
  const dragThreshold = 50;
  const onDragEnd = (event, info) => {
    if (images && images.length > 0) {
      const offset = info.offset.x;
      const velocity = info.velocity.x;
      if (offset < -dragThreshold || velocity < -500) {
        handleNext();
      } else if (offset > dragThreshold || velocity > 500) {
        handlePrev();
      }
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={onClose}
      className="fixed inset-0 z-[9999] bg-black/95 backdrop-blur-md flex flex-col items-center justify-center select-none"
    >
      {/* Header */}
      <div
        className="absolute top-0 left-0 right-0 flex items-center justify-between px-4 pt-[calc(max(env(safe-area-inset-top),_36px)_+_12px)] pb-6 z-10 bg-gradient-to-b from-black/90 via-black/50 to-transparent"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/15 text-white/70 hover:text-white flex items-center justify-center transition-all active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>

          {(senderName || senderAvatar) && (
            <div className="flex items-center gap-2.5 min-w-0 pl-1">
              <div className="w-8 h-8 rounded-full overflow-hidden bg-white/5 border border-white/10 flex items-center justify-center shrink-0 font-bold text-xs select-none">
                {senderAvatar ? (
                  <img src={senderAvatar} alt="" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-primary">{senderName?.charAt(0).toUpperCase()}</span>
                )}
              </div>
              <div className="flex flex-col min-w-0 text-left">
                <span className="text-xs font-bold text-white leading-tight truncate">{senderName}</span>
                {sentTime && (
                  <span className="text-[9px] text-white/50 leading-none mt-0.5">
                    {(() => {
                      const diff = Date.now() - new Date(sentTime).getTime();
                      const mins = Math.floor(diff / 60000);
                      if (mins < 1) return "Just now";
                      if (mins < 60) return `${mins}m ago`;
                      const hrs = Math.floor(mins / 60);
                      if (hrs < 24) return `${hrs}h ago`;
                      return new Date(sentTime).toLocaleDateString(undefined, { month: "short", day: "numeric" });
                    })()}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {images && images.length > 1 && (
          <span className="text-white/60 text-xs font-medium px-4">
            {currentIndex + 1} / {images.length}
          </span>
        )}

        <button
          onClick={handleSave}
          disabled={saving}
          className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/15 text-white/80 hover:text-white flex items-center justify-center transition-all shrink-0 active:scale-95 disabled:opacity-60"
          title="Download to device"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4.5 w-4.5" />
          )}
        </button>
      </div>

      {/* Image display with sliding animation & drag */}
      <div className="relative w-full h-full flex items-center justify-center px-4" onClick={onClose}>
        {/* Navigation arrows (desktop only) */}
        {images && images.length > 1 && (
          <>
            <button
              onClick={handlePrev}
              className="absolute left-4 z-20 w-10 h-10 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 text-white/70 hover:text-white hidden md:flex items-center justify-center transition-all active:scale-95"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={handleNext}
              className="absolute right-4 z-20 w-10 h-10 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 text-white/70 hover:text-white hidden md:flex items-center justify-center transition-all active:scale-95"
            >
              <ChevronLeft className="h-5 w-5 rotate-180" />
            </button>
          </>
        )}

        <AnimatePresence mode="wait">
          <motion.img
            key={activeSrc}
            src={activeSrc}
            alt="Full size"
            initial={{ scale: 0.92, opacity: 0, x: 10 }}
            animate={{ scale: 1, opacity: 1, x: 0 }}
            exit={{ scale: 0.92, opacity: 0, x: -10 }}
            transition={{ duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94] }}
            drag={images && images.length > 1 ? "x" : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.4}
            onDragEnd={onDragEnd}
            onClick={(e) => e.stopPropagation()}
            className="max-w-[92vw] max-h-[72vh] object-contain rounded-xl shadow-2xl cursor-grab active:cursor-grabbing"
            draggable={false}
          />
        </AnimatePresence>
      </div>

      {/* Dots Indicator (mobile & desktop) */}
      {images && images.length > 1 && (
        <div className="absolute bottom-24 left-0 right-0 flex justify-center gap-1.5 z-10" onClick={(e) => e.stopPropagation()}>
          {images.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setCurrentIndex(idx)}
              className={`w-1.5 h-1.5 rounded-full transition-all duration-200 ${
                idx === currentIndex ? "bg-white w-3" : "bg-white/30 hover:bg-white/50"
              }`}
            />
          ))}
        </div>
      )}
    </motion.div>
  );
}
