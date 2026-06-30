import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, X, Loader2, AlertCircle } from "lucide-react";
import { GIPHY_KEY } from "../constants";
import { fetchGiphy } from "../utils/giphyUtils";

export function GiphyPicker({
  show,
  isMobile,
  giphySearch,
  setGiphySearch,
  giphyGifs,
  setGiphyGifs,
  loadingGiphy,
  setLoadingGiphy,
  giphyError,
  setGiphyError,
  activeGiphyCategory,
  setActiveGiphyCategory,
  onPostGif,
  onClose,
  giphyContainerRef,
}) {
  // Giphy fetch logic moved from Chatroom.jsx
  useEffect(() => {
    if (!show) return;

    if (activeGiphyCategory === "recent" && !giphySearch.trim()) {
      try {
        const list = JSON.parse(localStorage.getItem("bkp_recent_gifs") || "[]");
        if (setGiphyGifs) setGiphyGifs(list);
        if (setLoadingGiphy) setLoadingGiphy(false);
        if (setGiphyError) setGiphyError("");
      } catch (e) {
        if (setGiphyGifs) setGiphyGifs([]);
      }
      return;
    }

    const run = async () => {
      if (setLoadingGiphy) setLoadingGiphy(true);
      if (setGiphyError) setGiphyError("");
      try {
        const gifs = await fetchGiphy(giphySearch, activeGiphyCategory, GIPHY_KEY);
        if (setGiphyGifs) setGiphyGifs(gifs);
      } catch (e) {
        if (setGiphyError) setGiphyError("Could not load GIFs.");
      } finally {
        if (setLoadingGiphy) setLoadingGiphy(false);
      }
    };
    const t = setTimeout(run, 380);
    return () => clearTimeout(t);
  }, [giphySearch, activeGiphyCategory, show, setGiphyGifs, setLoadingGiphy, setGiphyError]);

  if (!show) return null;

  if (!isMobile) {
    // Desktop inline picker
    return (
      <motion.div
        ref={giphyContainerRef}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 6 }}
        transition={{ duration: 0.15 }}
        className="bg-white/[0.04] border border-white/[0.06] rounded-xl p-3 space-y-2.5 mt-2"
      >
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-bold uppercase text-white/30 tracking-widest">
            GIFs via GIPHY
          </span>
          <button
            type="button"
            onClick={onClose}
            className="text-white/25 hover:text-white/60 transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-white/25" />
          <input
            value={giphySearch}
            onChange={(e) => setGiphySearch(e.target.value)}
            className="w-full pl-7 pr-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/[0.06] text-xs text-white placeholder:text-white/25 outline-none focus:border-primary/30 transition-colors"
            placeholder="Search GIFs…"
          />
        </div>
        {giphyError ? (
          <div className="flex items-center gap-2 text-[10px] text-red-400 bg-red-500/8 border border-red-500/15 p-2.5 rounded-lg">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            {giphyError}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto no-scrollbar">
            {loadingGiphy ? (
              <div className="col-span-full flex justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-primary/50" />
              </div>
            ) : giphyGifs.length === 0 ? (
              <div className="col-span-full text-center text-[10px] text-white/25 py-4">
                No GIFs found.
              </div>
            ) : (
              giphyGifs.map((gif) => (
                <button
                  key={gif.id}
                  type="button"
                  onClick={() => onPostGif(`${gif.images.fixed_height.url}?w=${gif.images.fixed_height.width || ""}&h=${gif.images.fixed_height.height || ""}`)}
                  className="aspect-video rounded-lg overflow-hidden bg-white/5 border border-white/[0.05] hover:border-primary/40 transition-all active:scale-95 cursor-pointer"
                >
                  <img
                    src={gif.images.fixed_height_small.url}
                    alt=""
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </button>
              ))
            )}
          </div>
        )}
      </motion.div>
    );
  }

  // Mobile Bottom sheet variant
  return (
    <>
      {/* Backdrop overlay */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[100] cursor-pointer"
      />

      {/* Swipeable bottom sheet */}
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%", transition: { type: "tween", ease: "easeIn", duration: 0.16 } }}
        transition={{ type: "spring", damping: 25, stiffness: 220 }}
        className="fixed bottom-0 left-0 right-0 max-w-lg mx-auto bg-[#161618] border-t border-white/[0.08] rounded-t-[28px] z-[101] shadow-[0_-12px_48px_rgba(0,0,0,0.6)] flex flex-col overflow-hidden"
        style={{ height: "60vh" }}
      >
        {/* Drag Handle Indicator */}
        <div
          onTouchStart={(e) => {
            e.currentTarget._touchStartY = e.touches[0].clientY;
          }}
          onTouchEnd={(e) => {
            const delta =
              e.changedTouches[0].clientY - (e.currentTarget._touchStartY || 0);
            if (delta > 60) onClose();
          }}
          className="w-full py-3 flex justify-center shrink-0 cursor-grab active:cursor-grabbing select-none"
        >
          <div className="w-12 h-1 bg-white/20 rounded-full" />
        </div>

        {/* Header */}
        <div
          onTouchStart={(e) => {
            e.currentTarget._touchStartY = e.touches[0].clientY;
          }}
          onTouchEnd={(e) => {
            const delta =
              e.changedTouches[0].clientY - (e.currentTarget._touchStartY || 0);
            if (delta > 60) onClose();
          }}
          className="px-4 pb-2 flex items-center justify-between shrink-0 select-none"
        >
          <span className="text-xs font-extrabold uppercase text-white/50 tracking-wider">
            Search GIPHY
          </span>
        </div>

        {/* Search bar */}
        <div className="px-4 py-1.5 relative shrink-0">
          <Search className="absolute left-7 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-white/25" />
          <input
            value={giphySearch}
            onChange={(e) => setGiphySearch(e.target.value)}
            onPointerDown={(e) => e.stopPropagation()}
            className="w-full pl-9 pr-8 py-2 rounded-xl bg-white/[0.05] border border-white/[0.07] text-xs text-white placeholder:text-white/25 outline-none focus:border-primary/30 transition-colors"
            placeholder="Search GIFs…"
          />
          {giphySearch && (
            <button
              type="button"
              onClick={() => setGiphySearch("")}
              className="absolute right-7 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Categories Tab Row */}
        {!giphySearch.trim() && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="flex items-center gap-1.5 overflow-x-auto px-4 py-2 border-b border-white/[0.04] no-scrollbar shrink-0 select-none"
          >
            {[
              { id: "trending", name: "Trending", icon: "🔥" },
              { id: "recent", name: "Recent", icon: "⏳" },
              { id: "love", name: "Love", icon: "❤️" },
              { id: "funny", name: "Funny", icon: "😂" },
              { id: "shock", name: "Shock", icon: "😮" },
              { id: "angry", name: "Angry", icon: "😡" },
            ].map((cat) => {
              const isActive = activeGiphyCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveGiphyCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1 shrink-0 transition-all duration-150 cursor-pointer
                    ${
                      isActive
                        ? "bg-primary/20 border border-primary/30 text-primary"
                        : "bg-white/5 border border-white/[0.06] text-white/60 hover:text-white hover:bg-white/10"
                    }`}
                >
                  <span>{cat.icon}</span>
                  <span>{cat.name}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Scrollable grid */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="flex-1 overflow-y-auto p-4 no-scrollbar bg-zinc-950/20"
        >
          {giphyError ? (
            <div className="flex items-center gap-2 text-[10px] text-red-400 bg-red-500/8 border border-red-500/15 p-2.5 rounded-lg">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {giphyError}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pb-6">
              {loadingGiphy ? (
                <div className="col-span-full flex justify-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin text-primary/50" />
                </div>
              ) : giphyGifs.length === 0 ? (
                <div className="col-span-full text-center text-xs text-white/20 py-8">
                  {activeGiphyCategory === "recent"
                    ? "No recently used GIFs."
                    : "No GIFs found."}
                </div>
              ) : (
                giphyGifs.map((gif) => {
                  const url =
                    gif.images?.fixed_height?.url ||
                    gif.images?.fixed_height_small?.url;
                  const smallUrl = gif.images?.fixed_height_small?.url || url;
                  if (!url) return null;
                  return (
                    <button
                      key={gif.id}
                      type="button"
                      onClick={() => onPostGif(`${url}?w=${gif.images?.fixed_height?.width || ""}&h=${gif.images?.fixed_height?.height || ""}`)}
                      className="aspect-video rounded-xl overflow-hidden bg-white/5 border border-white/[0.05] hover:border-primary/40 transition-all active:scale-95 cursor-pointer"
                    >
                      <img
                        src={smallUrl}
                        alt=""
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      </motion.div>
    </>
  );
}
