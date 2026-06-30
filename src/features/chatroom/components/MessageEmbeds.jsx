import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import { Browser } from "@capacitor/browser";
import { client } from "@/lib/appwrite";
import { useLinkMetadata, detectUrlType, extractFirstUrl } from "../hooks/useLinkMetadata";
import {
  Play, Music, Globe, MessageSquare, ArrowUp,
  ExternalLink, AlertCircle, Palette, Eye, Sparkles
} from "lucide-react";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const THREADS_COLL = import.meta.env.VITE_APPWRITE_COLLECTION_FORUM_THREADS || "forum_threads";

// ── Central Heights Map ────────────────────────────────────────────────────────

export const EMBED_HEIGHTS = {
  youtube: 210,
  spotify: 180,
  instagram: 180,
  twitter: 180,
  reddit: 180,
  forum: 250,
  "forum-reply": 250,
  artwork: 180,
  generic: 180,
};

// ── Branded SVG Icons ──────────────────────────────────────────────────────────

function InstagramIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"
      strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

function TwitterIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function RedditIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.701zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-5.466 3.99a.327.327 0 0 0-.231.094.33.33 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.196-2.512-.73a.326.326 0 0 0-.232-.095z" />
    </svg>
  );
}

// ── Utilities ──────────────────────────────────────────────────────────────────

async function openExternalLink(url) {
  if (!url) return;
  if (Capacitor.isNativePlatform()) {
    try { await Browser.open({ url }); }
    catch { window.open(url, "_blank"); }
  } else {
    window.open(url, "_blank");
  }
}

function getDomainName(urlStr) {
  try { return new URL(urlStr).hostname.replace("www.", ""); }
  catch { return ""; }
}

function getYouTubeId(urlStr) {
  if (!urlStr) return null;
  try {
    const url = new URL(urlStr);
    if (url.hostname === "youtu.be") return url.pathname.slice(1);
    if (url.hostname.includes("youtube.com")) return url.searchParams.get("v");
  } catch { }
  return null;
}

// Spread onto any embed container — blocks parent bubble click (timestamp toggle) but allows gestures
const block = {
  onClick: (e) => e.stopPropagation(),
};

// ── Specialized Skeletons ────────────────────────────────────────────────────────

function YouTubeSkeleton() {
  return (
    <div className="rounded-xl border border-red-500/15 bg-zinc-950 overflow-hidden flex flex-col h-[210px] w-full" {...block}>
      <div className="relative w-full h-[140px] bg-zinc-900/60 animate-pulse flex items-center justify-center">
        <Play className="w-10 h-10 text-white/5" />
      </div>
      <div className="px-3 py-2 flex items-center gap-2 flex-1">
        <Play className="w-3 h-3 text-red-500/30 shrink-0 animate-pulse" />
        <div className="flex-1 space-y-1.5 min-w-0">
          <div className="h-3 w-3/4 rounded-full bg-white/[0.08] animate-pulse" />
          <div className="h-2 w-1/4 rounded-full bg-white/[0.05] animate-pulse" />
        </div>
      </div>
    </div>
  );
}

function SpotifySkeleton() {
  return (
    <div className="rounded-xl border border-[#1db954]/15 bg-zinc-950 overflow-hidden flex flex-col h-[180px] w-full" {...block}>
      <div className="w-full h-[140px] bg-zinc-900/60 animate-pulse flex items-center justify-center">
        <Music className="w-10 h-10 text-white/5" />
      </div>
      <div className="px-3 py-2 flex items-center gap-2 flex-1">
        <Music className="w-3 h-3 text-[#1db954]/30 shrink-0 animate-pulse" />
        <div className="flex-1 space-y-1.5 min-w-0">
          <div className="h-3 w-2/3 rounded-full bg-white/[0.08] animate-pulse" />
          <div className="h-2 w-1/3 rounded-full bg-white/[0.05] animate-pulse" />
        </div>
      </div>
    </div>
  );
}

function ForumSkeleton() {
  return (
    <div className="rounded-xl border border-blue-500/15 bg-zinc-950 overflow-hidden flex flex-col h-[250px] w-full p-3 justify-between" {...block}>
      <div className="flex items-center gap-2">
        <div className="w-5 h-5 rounded-full bg-white/[0.06] animate-pulse shrink-0" />
        <div className="h-2 w-16 rounded-full bg-white/[0.08] animate-pulse" />
      </div>
      <div className="space-y-2 flex-1 mt-2.5">
        <div className="h-3.5 w-5/6 rounded-full bg-white/[0.08] animate-pulse" />
        <div className="h-2.5 w-1/2 rounded-full bg-white/[0.05] animate-pulse" />
      </div>
      <div className="flex items-center gap-3 pt-2">
        <div className="h-2 w-6 rounded-full bg-white/[0.04] animate-pulse" />
        <div className="h-2 w-6 rounded-full bg-white/[0.04] animate-pulse" />
      </div>
    </div>
  );
}

function ForumReplySkeleton() {
  return (
    <div className="rounded-xl border border-indigo-500/15 bg-zinc-950 overflow-hidden flex flex-col h-[250px] w-full p-3 justify-between" {...block}>
      <div className="flex items-center gap-2">
        <div className="w-5 h-5 rounded-full bg-white/[0.06] animate-pulse shrink-0" />
        <div className="h-2 w-16 rounded-full bg-white/[0.08] animate-pulse" />
      </div>
      <div className="space-y-2 flex-1 mt-2.5">
        <div className="h-2.5 w-2/3 rounded-full bg-white/[0.06] animate-pulse" />
        <div className="h-3 w-5/6 rounded-full bg-white/[0.08] animate-pulse" />
      </div>
      <div className="h-2 w-8 rounded-full bg-white/[0.04] animate-pulse mt-1" />
    </div>
  );
}

function InstagramSkeleton() {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-zinc-950 overflow-hidden flex flex-col h-[180px] w-full" {...block}>
      <div className="w-full h-[140px] bg-zinc-900/60 animate-pulse flex items-center justify-center">
        <InstagramIcon className="w-10 h-10 text-white/5" />
      </div>
      <div className="px-3 py-2 flex items-center gap-2 flex-1">
        <InstagramIcon className="w-3.5 h-3.5 text-white/[0.15] shrink-0" />
        <div className="flex-1 space-y-1.5 min-w-0">
          <div className="h-3 w-3/4 rounded-full bg-white/[0.08] animate-pulse" />
          <div className="h-2 w-1/2 rounded-full bg-white/[0.05] animate-pulse" />
        </div>
      </div>
    </div>
  );
}

function TwitterSkeleton() {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-zinc-950 overflow-hidden flex flex-col h-[180px] w-full" {...block}>
      <div className="w-full h-[140px] bg-zinc-900/60 animate-pulse flex items-center justify-center">
        <TwitterIcon className="w-10 h-10 text-white/5" />
      </div>
      <div className="px-3 py-2 flex items-center gap-2 flex-1">
        <TwitterIcon className="w-3.5 h-3.5 text-white/[0.15] shrink-0" />
        <div className="flex-1 space-y-1.5 min-w-0">
          <div className="h-3 w-5/6 rounded-full bg-white/[0.08] animate-pulse" />
          <div className="h-2 w-1/3 rounded-full bg-white/[0.05] animate-pulse" />
        </div>
      </div>
    </div>
  );
}

function RedditSkeleton() {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-zinc-950 overflow-hidden flex flex-col h-[180px] w-full" {...block}>
      <div className="w-full h-[140px] bg-zinc-900/60 animate-pulse flex items-center justify-center">
        <RedditIcon className="w-10 h-10 text-white/5" />
      </div>
      <div className="px-3 py-2 flex items-center gap-2 flex-1">
        <RedditIcon className="w-3.5 h-3.5 text-white/[0.15] shrink-0" />
        <div className="flex-1 space-y-1.5 min-w-0">
          <div className="h-3 w-3/4 rounded-full bg-white/[0.08] animate-pulse" />
          <div className="h-2 w-1/4 rounded-full bg-white/[0.05] animate-pulse" />
        </div>
      </div>
    </div>
  );
}

function ArtworkSkeleton() {
  return (
    <div className="rounded-xl border border-rose-500/15 bg-zinc-950 overflow-hidden flex flex-col h-[180px] w-full" {...block}>
      <div className="w-full h-[140px] bg-zinc-900/60 animate-pulse flex items-center justify-center">
        <Palette className="w-10 h-10 text-white/5" />
      </div>
      <div className="px-3 py-2 flex items-center gap-2 flex-1">
        <Palette className="w-3 h-3 text-rose-500/30 shrink-0 animate-pulse" />
        <div className="flex-1 space-y-1.5 min-w-0">
          <div className="h-3.5 w-2/3 rounded-full bg-white/[0.08] animate-pulse" />
          <div className="h-2 w-1/4 rounded-full bg-white/[0.05] animate-pulse" />
        </div>
      </div>
    </div>
  );
}

function GenericSkeleton() {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-zinc-950 overflow-hidden flex flex-col h-[180px] w-full" {...block}>
      <div className="w-full h-[140px] bg-zinc-900/60 animate-pulse flex items-center justify-center">
        <Globe className="w-10 h-10 text-white/5" />
      </div>
      <div className="px-3 py-2 flex items-center gap-2 flex-1">
        <div className="w-5 h-5 rounded bg-white/[0.06] animate-pulse shrink-0" />
        <div className="flex-1 space-y-1.5 min-w-0">
          <div className="h-3 w-4/5 rounded-full bg-white/[0.08] animate-pulse" />
          <div className="h-2 w-1/3 rounded-full bg-white/[0.05] animate-pulse" />
        </div>
      </div>
    </div>
  );
}

export function EmbedSkeleton({ type }) {
  if (type === "youtube") return <YouTubeSkeleton />;
  if (type === "spotify") return <SpotifySkeleton />;
  if (type === "forum") return <ForumSkeleton />;
  if (type === "forum-reply") return <ForumReplySkeleton />;
  if (type === "instagram") return <InstagramSkeleton />;
  if (type === "twitter") return <TwitterSkeleton />;
  if (type === "reddit") return <RedditSkeleton />;
  if (type === "artwork") return <ArtworkSkeleton />;
  return <GenericSkeleton />;
}

// ── Shared thumbnail container ───────────────────────────────────────────────

function Thumb({ src, alt, children }) {
  return (
    <div className="relative w-full overflow-hidden bg-zinc-900" style={{ height: 140 }}>
      {src && (
        <img
          src={src}
          alt={alt || ""}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      )}
      {children}
    </div>
  );
}

// ── Loaded Preview Inner Component ───────────────────────────────────────────

function MessageEmbedsInner({ text, type, resolvedUrl }) {
  const navigate = useNavigate();
  const { data, error, loading } = useLinkMetadata(text);
  const [youtubePlaying, setYoutubePlaying] = useState(false);
  const [realtimeMetrics, setRealtimeMetrics] = useState(null);
  const [realtimeReplyUpvotes, setRealtimeReplyUpvotes] = useState(null);

  // Appwrite Realtime — live forum metrics
  useEffect(() => {
    if (type !== "forum" || !data?.id) return;
    setRealtimeMetrics({
      upvotes: data.upvotes || 0,
      repliesCount: data.repliesCount || 0,
      viewCount: data.viewCount || 0,
    });
    const channel = `databases.${DATABASE_ID}.collections.${THREADS_COLL}.documents.${data.id}`;
    const unsub = client.subscribe(channel, (payload) => {
      const u = payload.payload;
      setRealtimeMetrics({ upvotes: u.upvotes || 0, repliesCount: u.repliesCount || 0, viewCount: u.viewCount || 0 });
    });
    return () => unsub();
  }, [type, data?.id]);

  if (loading) return <EmbedSkeleton type={type} />;

  // ── Error fallback ─────────────────────────────────────────────────────────
  if (error || !data) {
    return (
      <div className="w-full h-full rounded-xl border border-white/[0.07] bg-zinc-950 p-3 flex flex-col justify-center items-center gap-2 text-center" {...block}>
        <AlertCircle className="w-6 h-6 text-amber-500/70" />
        <button
          className="text-[10px] text-blue-400 hover:underline inline-flex items-center gap-1 break-all justify-center max-w-full px-2"
          onClick={() => openExternalLink(resolvedUrl)}
        >
          <span className="truncate max-w-[180px]">{resolvedUrl}</span>
          <ExternalLink className="w-2.5 h-2.5 shrink-0" />
        </button>
      </div>
    );
  }

  // ── 1. YouTube ─────────────────────────────────────────────────────────────
  if (type === "youtube") {
    const vid = getYouTubeId(resolvedUrl);
    if (vid) {
      return (
        <div className="w-full h-full rounded-xl border border-white/[0.07] bg-zinc-950 overflow-hidden flex flex-col" {...block}>
          <div className="relative w-full overflow-hidden bg-black" style={{ height: 140 }}>
            {youtubePlaying ? (
              <iframe
                src={`https://www.youtube.com/embed/${vid}?autoplay=1&playsinline=1`}
                title={data.title || "YouTube"}
                className="absolute inset-0 w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen loading="lazy"
              />
            ) : (
              <div className="absolute inset-0 cursor-pointer group" onClick={() => setYoutubePlaying(true)}>
                <img
                  src={`https://img.youtube.com/vi/${vid}/hqdefault.jpg`}
                  alt="Thumbnail"
                  className="w-full h-full object-cover opacity-90"
                  loading="lazy"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover:bg-black/40 transition-colors">
                  <div className="w-10 h-10 rounded-full bg-red-600 group-hover:bg-red-500 flex items-center justify-center shadow-xl transition-colors">
                    <Play className="w-4 h-4 text-white fill-current translate-x-0.5" />
                  </div>
                </div>
              </div>
            )}
          </div>
          <button
            className="w-full px-3 py-2 flex items-center gap-2 text-left hover:bg-white/[0.03] transition-colors flex-1"
            onClick={() => openExternalLink(resolvedUrl)}
          >
            <Play className="w-3 h-3 text-red-500 fill-current shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold text-zinc-100 truncate">{data.title}</p>
              <p className="text-[9px] text-zinc-500 mt-0.5">youtube.com</p>
            </div>
            <ExternalLink className="w-3 h-3 text-zinc-600 shrink-0" />
          </button>
        </div>
      );
    }
  }

  // ── 2. Spotify ─────────────────────────────────────────────────────────────
  if (type === "spotify") {
    return (
      <div
        className="w-full h-full rounded-xl border border-[#1db954]/15 bg-zinc-950 overflow-hidden cursor-pointer group flex flex-col"
        {...block}
        onClick={() => openExternalLink(resolvedUrl)}
      >
        <Thumb src={data.image} alt="Album art">
          <div className="absolute inset-0 flex items-end justify-end p-2 opacity-0 group-hover:opacity-100 transition-opacity bg-black/20">
            <div className="w-8 h-8 rounded-full bg-[#1db954] flex items-center justify-center shadow-lg">
              <Play className="w-3.5 h-3.5 text-black fill-current translate-x-px" />
            </div>
          </div>
          {!data.image && (
            <div className="absolute inset-0 flex items-center justify-center">
              <Music className="w-8 h-8 text-[#1db954]/30" />
            </div>
          )}
        </Thumb>
        <div className="px-3 py-2 flex items-center gap-2 flex-1">
          <Music className="w-3 h-3 text-[#1db954] shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-zinc-100 truncate group-hover:text-[#1db954] transition-colors">
              {data.title}
            </p>
            <p className="text-[9px] text-[#1db954]/70 font-medium truncate mt-0.5">
              {data.description?.replace("Song by ", "") || "Listen on Spotify"}
            </p>
          </div>
          <div className="w-5 h-5 rounded-full bg-[#1db954] flex items-center justify-center shrink-0">
            <Play className="w-2.5 h-2.5 text-black fill-current translate-x-px" />
          </div>
        </div>
      </div>
    );
  }

  // ── 3. Internal Artwork ────────────────────────────────────────────────────
  if (type === "artwork") {
    return (
      <div
        className="w-full h-full rounded-xl border border-rose-500/15 bg-zinc-950 overflow-hidden cursor-pointer group flex flex-col"
        {...block}
        onClick={() => navigate(`/gallery?search=${encodeURIComponent(data.title)}`)}
      >
        <Thumb src={data.image} alt={data.title}>
          <div className="absolute top-2 left-2 flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-black/60 backdrop-blur-sm border border-rose-500/20">
            <Palette className="w-2.5 h-2.5 text-rose-400" />
            <span className="text-[8px] font-bold uppercase tracking-widest text-rose-400">Fan Art</span>
          </div>
        </Thumb>
        <div className="px-3 py-2 flex items-center gap-2 flex-1">
          <Sparkles className="w-3 h-3 text-rose-400 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-tight text-zinc-100 truncate group-hover:text-rose-400 transition-colors">
              {data.title}
            </p>
            <p className="text-[9px] font-mono text-rose-400/70 mt-0.5">@{data.username}</p>
          </div>
        </div>
      </div>
    );
  }

  // ── 4. Internal Forum Thread ───────────────────────────────────────────────
  if (type === "forum") {
    const metrics = realtimeMetrics || {
      upvotes: data.upvotes || 0,
      repliesCount: data.repliesCount || 0,
      viewCount: data.viewCount || 0,
    };
    return (
      <div
        className="w-full h-full rounded-xl border border-blue-500/15 bg-zinc-950 overflow-hidden cursor-pointer group flex flex-col justify-between"
        {...block}
        onClick={() => navigate(`/forum/${data.id}`)}
      >
        {/* Author row */}
        <div className="px-3 pt-2.5 pb-2 flex items-center gap-2 border-b border-white/[0.05]">
          <div className="w-5 h-5 rounded-full overflow-hidden border border-white/10 bg-zinc-800 flex items-center justify-center text-[8px] font-bold text-rose-400 shrink-0">
            {data.authorAvatar
              ? <img src={data.authorAvatar} alt="" className="w-full h-full object-cover" />
              : <span>{data.authorName?.charAt(0).toUpperCase()}</span>}
          </div>
          <span className="text-[9px] font-mono font-semibold text-rose-400 truncate flex-1">
            @{data.authorName}
          </span>
          <MessageSquare className="w-2.5 h-2.5 text-blue-400/60 shrink-0" />
          <span className="text-[8px] uppercase tracking-widest text-blue-400/60 font-bold">Forum</span>
        </div>
        {/* Content */}
        <div className="px-3 py-2 space-y-1 flex-1 flex flex-col justify-center">
          <p className="text-[11px] font-bold text-zinc-100 group-hover:text-blue-400 transition-colors line-clamp-2 leading-snug">
            {data.title}
          </p>
          {data.content && (
            <p className="text-[9px] text-zinc-500 italic line-clamp-1">"{data.content}"</p>
          )}
        </div>
        {/* Metrics */}
        <div className="px-3 pb-2.5 flex items-center gap-2.5 text-[9px] font-mono text-zinc-600 select-none">
          <span className="flex items-center gap-1"><ArrowUp className="w-2.5 h-2.5 text-rose-500" />{metrics.upvotes}</span>
          <span>·</span>
          <span className="flex items-center gap-1"><MessageSquare className="w-2.5 h-2.5 text-blue-400" />{metrics.repliesCount}</span>
          <span>·</span>
          <span className="flex items-center gap-1"><Eye className="w-2.5 h-2.5" />{metrics.viewCount}</span>
        </div>
      </div>
    );
  }

  // ── 4b. Internal Forum Reply ───────────────────────────────────────────────
  if (type === "forum-reply") {
    const upvotes = realtimeReplyUpvotes !== null ? realtimeReplyUpvotes : data.upvotes || 0;
    return (
      <div
        className="w-full h-full rounded-xl border border-indigo-500/15 bg-zinc-950 overflow-hidden cursor-pointer group flex flex-col justify-between"
        {...block}
        onClick={() => navigate(`/forum/${data.threadId}?focus=${data.id}`)}
      >
        {/* Author row */}
        <div className="px-3 pt-2.5 pb-2 flex items-center gap-2 border-b border-white/[0.05]">
          <div className="w-5 h-5 rounded-full overflow-hidden border border-white/10 bg-zinc-800 flex items-center justify-center text-[8px] font-bold text-rose-400 shrink-0">
            {data.authorAvatar
              ? <img src={data.authorAvatar} alt="" className="w-full h-full object-cover" />
              : <span>{data.authorName?.charAt(0).toUpperCase()}</span>}
          </div>
          <span className="text-[9px] font-mono font-semibold text-rose-400 truncate flex-1">
            @{data.authorName}
          </span>
          <MessageSquare className="w-2.5 h-2.5 text-indigo-400/60 shrink-0" />
          <span className="text-[8px] uppercase tracking-widest text-indigo-400/60 font-bold">Reply</span>
        </div>
        {/* Content */}
        <div className="px-3 py-2 space-y-1.5 flex-1 flex flex-col justify-center">
          <p className="text-[9px] text-zinc-500 font-medium truncate">
            Replied to: <span className="text-zinc-400 font-semibold group-hover:text-indigo-400 transition-colors">"{data.threadTitle}"</span>
          </p>
          {data.content && (
            <p className="text-[10px] text-zinc-200 line-clamp-2 leading-snug break-words">
              {data.content}
            </p>
          )}
          {(data.imageUrl || data.gifUrl) && (
            <div className="relative rounded-lg overflow-hidden border border-white/5 bg-zinc-900 my-0.5 shrink-0" style={{ height: 50 }}>
              <img
                src={data.imageUrl || data.gifUrl}
                alt="Reply media"
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
          )}
        </div>
        {/* Metrics */}
        <div className="px-3 pb-2 flex items-center gap-2.5 text-[9px] font-mono text-zinc-600 select-none">
          <span className="flex items-center gap-1">
            <ArrowUp className="w-2.5 h-2.5 text-rose-500" />
            {upvotes}
          </span>
        </div>
      </div>
    );
  }

  // ── 5. Instagram ───────────────────────────────────────────────────────────
  if (type === "instagram") {
    return (
      <div
        className="w-full h-full rounded-xl border border-white/[0.07] bg-zinc-950 overflow-hidden cursor-pointer group flex flex-col"
        {...block}
        onClick={() => openExternalLink(resolvedUrl)}
      >
        <Thumb src={data.image} alt="" />
        <div className="px-3 py-2 flex items-center gap-2 flex-1">
          <InstagramIcon className="w-3.5 h-3.5 text-pink-500 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-zinc-100 truncate">{data.title}</p>
            {data.description && <p className="text-[9px] text-zinc-500 truncate mt-0.5">{data.description}</p>}
          </div>
          <ExternalLink className="w-3 h-3 text-zinc-600 shrink-0" />
        </div>
      </div>
    );
  }

  // ── 6. Twitter / X ─────────────────────────────────────────────────────────
  if (type === "twitter") {
    return (
      <div
        className="w-full h-full rounded-xl border border-white/[0.07] bg-zinc-950 overflow-hidden cursor-pointer group flex flex-col"
        {...block}
        onClick={() => openExternalLink(resolvedUrl)}
      >
        {data.image && <Thumb src={data.image} alt="" />}
        <div className="px-3 py-2 flex items-center gap-2 flex-1">
          <TwitterIcon className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-zinc-100 line-clamp-2 leading-snug">{data.title}</p>
            <p className="text-[9px] text-zinc-500 mt-0.5">x.com</p>
          </div>
          <ExternalLink className="w-3 h-3 text-zinc-600 shrink-0" />
        </div>
      </div>
    );
  }

  // ── 7. Reddit ──────────────────────────────────────────────────────────────
  if (type === "reddit") {
    return (
      <div
        className="w-full h-full rounded-xl border border-white/[0.07] bg-zinc-950 overflow-hidden cursor-pointer group flex flex-col"
        {...block}
        onClick={() => openExternalLink(resolvedUrl)}
      >
        {data.image && <Thumb src={data.image} alt="" />}
        <div className="px-3 py-2 flex items-center gap-2 flex-1">
          <RedditIcon className="w-3.5 h-3.5 text-orange-500 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-zinc-100 line-clamp-2 leading-snug">{data.title}</p>
            <p className="text-[9px] text-zinc-500 mt-0.5">reddit.com</p>
          </div>
          <ExternalLink className="w-3 h-3 text-zinc-600 shrink-0" />
        </div>
      </div>
    );
  }

  // ── 8. Generic website ─────────────────────────────────────────────────────
  const domain = getDomainName(resolvedUrl);
  const thumb = data.image || data.logo || null;

  return (
    <div
      className="w-full h-full rounded-xl border border-white/[0.07] bg-zinc-950 overflow-hidden cursor-pointer group flex flex-col justify-between"
      {...block}
      onClick={() => openExternalLink(resolvedUrl)}
    >
      {thumb ? (
        <Thumb src={thumb} alt="">
          <img
            src={thumb}
            alt=""
            className="w-full h-full object-cover"
            loading="lazy"
            onError={(e) => { e.currentTarget.closest("[style]").style.display = "none"; }}
          />
        </Thumb>
      ) : (
        <div className="flex-1 bg-zinc-900/30 flex items-center justify-center border-b border-white/[0.04] select-none">
          <Globe className="w-8 h-8 text-white/10" />
        </div>
      )}
      <div className="px-3 py-2 flex items-center gap-2 h-[40px] shrink-0">
        <div className="w-5 h-5 rounded bg-zinc-800 flex items-center justify-center shrink-0 overflow-hidden border border-white/[0.05]">
          <img
            src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=32`}
            alt="" className="w-4 h-4 object-contain" loading="lazy"
            onError={(e) => { e.currentTarget.style.display = "none"; }}
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold text-zinc-100 truncate">{data.title || domain}</p>
          <p className="text-[8px] font-mono text-zinc-600 mt-0.5">{domain}</p>
        </div>
        <ExternalLink className="w-3 h-3 text-zinc-600 shrink-0" />
      </div>
    </div>
  );
}

// ── Lazy-Load Wrapper Component with IntersectionObserver ───────────────────

export function MessageEmbeds({ text }) {
  const url = extractFirstUrl(text);
  if (!url) return null;

  const { type } = detectUrlType(url);
  const [visible, setVisible] = useState(false);
  const ref = useRef(null);

  const height = EMBED_HEIGHTS[type] || EMBED_HEIGHTS.generic;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{
        minHeight: height,
        height: height,
        overflow: "hidden"
      }}
      className="mt-2 w-full"
    >
      {visible ? (
        <MessageEmbedsInner text={text} type={type} resolvedUrl={url} />
      ) : (
        <EmbedSkeleton type={type} />
      )}
    </div>
  );
}