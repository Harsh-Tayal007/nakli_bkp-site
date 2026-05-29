import React, { useState, useEffect, useRef, useCallback } from "react";
import { Search, Loader2, X } from "lucide-react";
import { trendingGifs, searchGifs } from "@/services/forum/giphy";

/**
 * Premium Obsidian-styled scroll-triggered GIF search and picker grid
 * @param {object} param0
 * @param {function} param0.onSelect - callback when a GIF is clicked
 * @param {function} param0.onClose - callback to close picker
 * @returns {React.ReactElement}
 */
export function GifPicker({ onSelect, onClose, horizontal = false }) {
  const [gifs, setGifs] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const gridContainerRef = useRef(null);

  // Fetch Gifs handler
  const loadGifs = useCallback(async (searchQuery, startOffset, isNewSearch = false) => {
    setLoading(true);
    try {
      let data = [];
      if (searchQuery.trim()) {
        data = await searchGifs(searchQuery, startOffset);
      } else {
        data = await trendingGifs(startOffset);
      }

      if (data.length < 20) {
        setHasMore(false);
      }

      setGifs(prev => {
        const next = isNewSearch ? data : [...prev, ...data];
        // Deduplicate Gifs by ID
        const unique = [];
        const seen = new Set();
        for (const item of next) {
          if (!seen.has(item.id)) {
            seen.add(item.id);
            unique.push(item);
          }
        }
        return unique;
      });
    } catch (err) {
      console.error("[GifPicker] Fetch failed:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial and search queries fetch trigger
  useEffect(() => {
    setOffset(0);
    setHasMore(true);
    const delayDebounce = setTimeout(() => {
      loadGifs(search, 0, true);
    }, search ? 400 : 0);

    return () => clearTimeout(delayDebounce);
  }, [search, loadGifs]);

  // Infinite Scroll Observer
  const handleScroll = (e) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    // Trigger when scrolled to 80% bottom of container
    if (scrollHeight - scrollTop <= clientHeight * 1.5) {
      if (!loading && hasMore) {
        const nextOffset = offset + 20;
        setOffset(nextOffset);
        loadGifs(search, nextOffset, false);
      }
    }
  };

  // Horizontal Infinite Scroll Observer
  const handleScrollHorizontal = (e) => {
    const { scrollLeft, scrollWidth, clientWidth } = e.currentTarget;
    if (scrollWidth - scrollLeft <= clientWidth * 1.5) {
      if (!loading && hasMore) {
        const nextOffset = offset + 20;
        setOffset(nextOffset);
        loadGifs(search, nextOffset, false);
      }
    }
  };

  if (horizontal) {
    return (
      <div className="flex flex-col w-full bg-zinc-950 border-t border-zinc-900 shadow-2xl">
        {/* GIFs Scrollable Row */}
        <div 
          ref={gridContainerRef}
          onScroll={handleScrollHorizontal}
          className="flex flex-row overflow-x-auto gap-2 p-2 scroll-hide no-scrollbar bg-zinc-950/40 border-b border-zinc-900/60 max-w-full"
        >
          {gifs.length === 0 && !loading ? (
            <div className="flex-grow text-center py-4 text-[10px] font-mono text-zinc-600 uppercase tracking-widest">
              No GIFs found
            </div>
          ) : (
            gifs.map(gif => {
              const url = gif.images?.fixed_height?.url || gif.images?.fixed_height_small?.url;
              if (!url) return null;
              
              return (
                <button
                  key={gif.id}
                  type="button"
                  onClick={() => onSelect(url)}
                  className="flex-shrink-0 h-[64px] aspect-video rounded-lg overflow-hidden border border-zinc-900 bg-zinc-900 hover:border-rose-500/40 transition-all duration-200 cursor-pointer active:scale-95 group"
                >
                  <img
                    src={url}
                    alt={gif.title || "GIF"}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    loading="lazy"
                  />
                </button>
              );
            })
          )}
          {loading && (
            <div className="flex-shrink-0 w-16 h-[64px] flex items-center justify-center text-rose-500">
              <Loader2 size={14} className="animate-spin" />
            </div>
          )}
        </div>

        {/* Search Input Row */}
        <div className="flex items-center gap-2 p-1.5 bg-zinc-950">
          <div className="relative flex-1">
            <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-600" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search GIFs"
              className="w-full h-8 pl-8 pr-16 text-xs rounded-full border border-zinc-800 bg-zinc-900/80 text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-rose-500/30 transition-colors font-body"
            />
            {search && (
              <button 
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-14 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
              >
                <X size={12} />
              </button>
            )}
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5 select-none pointer-events-none">
              <span className="text-[7px] font-mono font-bold tracking-widest text-zinc-600 uppercase">GIPHY</span>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-200 bg-zinc-900 border border-zinc-850 hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-72 border border-zinc-800 bg-zinc-950 rounded-xl overflow-hidden shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-zinc-900 bg-zinc-950/80">
        <span className="text-[10px] font-mono font-bold tracking-widest text-zinc-400 uppercase flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-ping" />
          Choose a GIF
        </span>
        <button
          onClick={onClose}
          type="button"
          className="p-1 rounded-md text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900 transition-colors cursor-pointer"
        >
          <X size={14} />
        </button>
      </div>

      {/* Search Input Bar */}
      <div className="p-2 border-b border-zinc-900 bg-zinc-950/20 relative">
        <Search size={12} className="absolute left-4.5 top-1/2 -translate-y-1/2 text-zinc-650" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search Giphy..."
          className="w-full h-8 pl-8.5 pr-8.5 text-xs rounded-lg border border-zinc-800 bg-zinc-950/60 text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-rose-500/30 transition-colors font-body"
        />
        {search && (
          <button 
            type="button"
            onClick={() => setSearch("")}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
          >
            <X size={12} />
          </button>
        )}
      </div>

      {/* GIFs Scrollable Grid */}
      <div 
        ref={gridContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-2 scroll-hide no-scrollbar bg-zinc-950/40"
      >
        {gifs.length === 0 && !loading ? (
          <div className="h-full flex items-center justify-center text-[11px] font-mono text-zinc-600 uppercase tracking-widest p-4 text-center">
            No GIFs found
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {gifs.map(gif => {
              const url = gif.images?.fixed_height?.url || gif.images?.fixed_height_small?.url;
              if (!url) return null;
              
              return (
                <button
                  key={gif.id}
                  type="button"
                  onClick={() => onSelect(url)}
                  className="relative aspect-video rounded-lg overflow-hidden border border-zinc-900 bg-zinc-900 hover:border-rose-500/40 transition-all duration-200 cursor-pointer active:scale-95 group"
                >
                  <img
                    src={url}
                    alt={gif.title || "GIF"}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-rose-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
              );
            })}
          </div>
        )}

        {/* Loading Spinner */}
        {loading && (
          <div className="py-4 flex items-center justify-center text-rose-500">
            <Loader2 size={16} className="animate-spin" />
          </div>
        )}
      </div>
    </div>
  );
}

export default GifPicker;
