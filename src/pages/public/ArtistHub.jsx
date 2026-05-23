import { useState, useEffect, useRef, useCallback } from "react";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey } from "@/lib/queryCache";
import { motion } from "framer-motion";
import { ExternalLink, Shield, Loader2, Music2, Share2, Calendar, ShoppingBag, Disc3, ChevronLeft, ChevronRight } from "lucide-react";

/* ─── Brand SVG Icons ─────────────────────────────────────── */
function SpotifyIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm4.586 14.424c-.18.295-.565.387-.86.207-2.377-1.454-5.37-1.783-8.893-.98-.336.075-.668-.135-.744-.47-.077-.336.135-.668.47-.743 3.856-.88 7.15-.51 9.822 1.127.296.18.385.564.205.86zm1.224-2.723c-.226.367-.707.487-1.074.26-2.72-1.672-6.87-2.157-10.076-1.182-.413.125-.843-.105-.968-.517-.125-.413.105-.842.518-.968 3.666-1.11 8.232-.574 11.34 1.337.368.226.488.707.26 1.07zm.106-2.833C14.384 8.78 8.468 8.583 5.043 9.62c-.524.16-1.077-.142-1.236-.666-.16-.523.14-1.077.665-1.236 3.935-1.195 10.474-.967 14.548 1.45.472.28.625.892.345 1.364-.28.47-.89.626-1.363.346z" />
    </svg>
  );
}

function YouTubeIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M23.498 6.163a3.003 3.003 0 0 0-2.11-2.11C19.518 3.545 12 3.545 12 3.545s-7.518 0-9.388.508a3.003 3.003 0 0 0-2.11 2.11C0 8.033 0 12 0 12s0 3.967.502 5.837a3.003 3.003 0 0 0 2.11 2.11c1.87.508 9.388.508 9.388.508s7.518 0 9.388-.508a3.003 3.003 0 0 0 2.11-2.11C24 15.967 24 12 24 12s0-3.967-.502-5.837zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  );
}

function AppleMusicIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M23.994 6.124a9.23 9.23 0 0 0-.24-2.19c-.317-1.31-1.048-2.31-2.22-2.98-.603-.344-1.258-.53-1.939-.604-.727-.08-1.45-.046-2.019.008l-9.876 1.987a.96.96 0 0 0-.79.97V17.5c0 .022-.008.043-.01.064a2.957 2.957 0 0 0-.895-1.03 3.148 3.148 0 0 0-1.99-.55c-.27.008-.548.048-.822.105-1.19.24-2.167 1.14-2.457 2.29a3.016 3.016 0 0 0 2.942 3.77c1.72-.012 3.104-1.453 3.104-3.17v-9.4l8.953-1.79v4.85c-.278-.063-.559-.106-.849-.11a3.16 3.16 0 0 0-1.99.554c-.412.292-.73.676-.918 1.113a2.987 2.987 0 0 0-.243 1.214c.024 1.63 1.378 2.942 3.03 2.92 1.71-.022 3.093-1.48 3.093-3.185V6.098l-.001.026z" />
    </svg>
  );
}

function JioSaavnIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z" />
    </svg>
  );
}

function InstagramIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function TwitterIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
    </svg>
  );
}

function DiscordIcon({ className }) {
  return (
    <svg viewBox="0 0 127.14 96.36" fill="currentColor" className={className}>
      <path d="M107.7,8.07A105.15,105.15,0,0,0,77.26,0a77.19,77.19,0,0,0-3.3,6.83A96.67,96.67,0,0,0,53.22,6.83,77.19,77.19,0,0,0,49.88,0,105.15,105.15,0,0,0,19.44,8.07C3.66,31.58-1.95,54.65,1,77.53a107.84,107.84,0,0,0,32,16.15,86.39,86.39,0,0,0,6.85-11.11,68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.65-2a75.58,75.58,0,0,0,71,0c.85.68,1.74,1.36,2.65,2a68.28,68.28,0,0,1-10.85,5.18,86.78,86.78,0,0,0,6.85,11.11,107.84,107.84,0,0,0,32-16.15C129.66,48.24,123.63,25.41,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53S36.18,40.36,42.45,40.36,53.83,46,53.83,53,48.72,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.24,60,73.24,53S78.41,40.36,84.69,40.36,96.07,46,96.07,53,91,65.69,84.69,65.69Z" />
    </svg>
  );
}

function RedditIcon({ className }) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className={className}>
      <path d="M17.16,8.74a2.21,2.21,0,0,0-3.66-1.57,11.89,11.89,0,0,0-5.18-1.63l1.1-3.46,3,1a1.64,1.64,0,1,0,1.63-1.63,1.62,1.62,0,0,0-1.55,1.15l-3.26-1.07a.4.4,0,0,0-.49.25L7.49,6.07A11.9,11.9,0,0,0,2.5,7.17,2.21,2.21,0,0,0,1,10.74c0,.08,0,.16,0,.24a4.91,4.91,0,0,0,2.15,3.9c-.06.27-.1.55-.1.83C3,18.06,6.15,20,10,20s7-1.94,7-4.29c0-.28,0-.56-.1-.83A4.91,4.91,0,0,0,19,11c0-.08,0-.16,0-.24A2.22,2.22,0,0,0,17.16,8.74ZM6.67,11.39A1.33,1.33,0,1,1,8,12.72,1.33,1.33,0,0,1,6.67,11.39Zm7.19,3.78c-1.12,1.12-3.23,1.21-3.86,1.21s-2.74-.09-3.86-1.21a.34.34,0,1,1,.48-.48c.91.91,2.69,1,3.38,1s2.47-.09,3.38-1a.34.34,0,1,1,.48.48Zm-.52-2.45A1.33,1.33,0,1,1,14.67,11.39,1.33,1.33,0,0,1,13.34,12.72Z" />
    </svg>
  );
}

function GithubIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
  );
}

function GlobeIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="12" cy="12" r="10" />
      <line x1="2" x2="22" y1="12" y2="12" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  );
}

/* ─── Platform config maps ─────────────────────────────────── */
const STREAMING_CONFIG = {
  spotify: {
    label: "Spotify",
    icon: SpotifyIcon,
    color: "#1DB954",
    textColor: "text-black",
    bg: "bg-[#1DB954]",
    hoverBg: "hover:bg-[#1ed760]",
    glowColor: "rgba(29,185,84,0.3)",
  },
  youtube: {
    label: "YouTube",
    icon: YouTubeIcon,
    color: "#FF0000",
    textColor: "text-white",
    bg: "bg-[#FF0000]",
    hoverBg: "hover:bg-[#ff3333]",
    glowColor: "rgba(255,0,0,0.3)",
  },
  apple_music: {
    label: "Apple Music",
    icon: AppleMusicIcon,
    color: "#fc3c44",
    textColor: "text-white",
    bg: "bg-gradient-to-r from-[#fc3c44] to-[#ff6b6b]",
    hoverBg: "hover:opacity-90",
    glowColor: "rgba(252,60,68,0.3)",
  },
  jio_saavn: {
    label: "JioSaavn",
    icon: JioSaavnIcon,
    color: "#2BC5B4",
    textColor: "text-white",
    bg: "bg-[#2BC5B4]",
    hoverBg: "hover:bg-[#25b0a0]",
    glowColor: "rgba(43,197,180,0.3)",
  },
};

const SOCIAL_CONFIG = {
  instagram: {
    label: "Instagram",
    icon: InstagramIcon,
    bg: "bg-gradient-to-br from-[#833ab4] via-[#fd1d1d] to-[#fcb045]",
    hoverBg: "hover:opacity-90",
    pillBg: "bg-pink-500/10 border-pink-500/20 text-pink-400 hover:bg-pink-500/20",
    glowColor: "rgba(225,48,108,0.25)",
  },
  twitter: {
    label: "Twitter / X",
    icon: TwitterIcon,
    bg: "bg-[#1DA1F2]",
    hoverBg: "hover:bg-[#0d8fd6]",
    pillBg: "bg-sky-500/10 border-sky-500/20 text-sky-400 hover:bg-sky-500/20",
    glowColor: "rgba(29,161,242,0.25)",
  },
};

const PLATFORM_ICON_MAP = {
  discord: { Icon: DiscordIcon, color: "#5865F2", bg: "bg-[#5865F2]/10 border-[#5865F2]/20 hover:border-[#5865F2]/50" },
  reddit:  { Icon: RedditIcon,  color: "#FF4500", bg: "bg-[#FF4500]/10 border-[#FF4500]/20 hover:border-[#FF4500]/50" },
  instagram: { Icon: InstagramIcon, color: "#E1306C", bg: "bg-pink-500/10 border-pink-500/20 hover:border-pink-500/40" },
  twitter: { Icon: TwitterIcon, color: "#1DA1F2", bg: "bg-sky-500/10 border-sky-500/20 hover:border-sky-500/40" },
  github:  { Icon: GithubIcon,  color: "#e2e8f0", bg: "bg-white/5 border-white/10 hover:border-white/25" },
  youtube: { Icon: YouTubeIcon, color: "#FF0000", bg: "bg-red-500/10 border-red-500/20 hover:border-red-500/40" },
};

function getPlatformConfig(platform) {
  return PLATFORM_ICON_MAP[platform] || { Icon: GlobeIcon, color: "hsl(var(--primary))", bg: "bg-primary/5 border-primary/20 hover:border-primary/40" };
}

/* ─── Constants ─────────────────────────────────────────────── */
const DATABASE_ID = "nakli_bkp_db";
const ARTIST_COLL = "artist_profile";
const LINKS_COLL  = "community_links";
const DOC_ID      = "emiway_bantai";

const DEFAULT_STREAMS = {
  spotify: "https://open.spotify.com/artist/0y5NUC58tr4v24gJ8SCCN8",
  youtube: "https://youtube.com/c/emiwaybantai",
};
const DEFAULT_SOCIALS = {
  instagram: "https://instagram.com/emiway_bantai",
  twitter:   "https://twitter.com/emiway_bantai",
};
const DEFAULT_LINKS = [
  { $id: "d1", title: "Bantai Ki Public Discord",    url: "https://discord.gg/emiway",          platform: "discord",   category: "fan_community",  description: "Official server for Bantai Ki Public" },
  { $id: "d2", title: "r/EmiwayBantai Subreddit",   url: "https://reddit.com/r/emiway",        platform: "reddit",    category: "fan_community",  description: "Discuss albums, streams and milestones" },
  { $id: "d3", title: "HailBantai GitHub Team",     url: "https://github.com/hailbantai",      platform: "github",    category: "developer_team", description: "Contribute to the community archive codebase" },
  { $id: "d4", title: "Official Booking Channel",   url: "https://instagram.com/emiway_bantai", platform: "instagram", category: "developer_team", description: "Connect with the official management team" },
];

/* ─── Mock Fallbacks for Scraped Data ─────────────────────── */
const MOCK_SHOWS = [
  { $id: "s1", title: "Bantai India Tour - Mumbai", date: "2026-08-15T19:00:00.000Z", location: "Jio World Garden, BKC", ticket_url: "https://bookmyshow.com", image_url: "https://images.unsplash.com/photo-1540039155732-d6741b687c08?auto=format&fit=crop&q=80&w=800", status: "Upcoming" },
  { $id: "s2", title: "Underground Hip Hop Fest", date: "2026-09-02T18:00:00.000Z", location: "Delhi", ticket_url: "https://insider.in", image_url: "https://images.unsplash.com/photo-1459749411175-04bf5292ceea?auto=format&fit=crop&q=80&w=800", status: "Selling Fast" },
];

const MOCK_MERCH = [
  { $id: "m1", name: "BKP Classic Black Hoodie", price: 1499, url: "https://bantai.in/collections/merchandise", image_url: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&q=80&w=800", in_stock: true },
  { $id: "m2", name: "Represent Cap", price: 599, url: "https://bantai.in/collections/drvn", image_url: "https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&q=80&w=800", in_stock: true },
];

const MOCK_RELEASES = [
  { $id: "r1", title: "Hard Drive Vol. 1", type: "Album", release_date: "2024-05-10", cover_url: "https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?auto=format&fit=crop&q=80&w=800", listen_url: "https://spotify.com" },
  { $id: "r2", title: "Machayenge 5", type: "Single", release_date: "2025-01-01", cover_url: "https://images.unsplash.com/photo-1493225457124-a1a2a5f5f9af?auto=format&fit=crop&q=80&w=800", listen_url: "https://youtube.com" },
];

/* ─── Component ─────────────────────────────────────────────── */
export function ArtistHub() {
  // Single batched query — cached for 10 min per session. All 5 sub-fetches
  // run in parallel on first visit; subsequent navigations render instantly.
  const { data: hubData, loading } = useQuery(
    cacheKey("hub", "all"),
    async () => {
      const [artistDoc, linksRes, showsRes, merchRes, releasesRes] = await Promise.allSettled([
        databases.getDocument(DATABASE_ID, ARTIST_COLL, DOC_ID),
        databases.listDocuments(DATABASE_ID, LINKS_COLL, [Query.orderAsc("order")]),
        databases.listDocuments(DATABASE_ID, "shows", [Query.limit(5)]),
        databases.listDocuments(DATABASE_ID, "merch_items", [Query.limit(50)]),
        databases.listDocuments(DATABASE_ID, "releases", [Query.limit(15)]),
      ]);

      return {
        artist:   artistDoc.status   === "fulfilled" ? artistDoc.value   : null,
        links:    linksRes.status    === "fulfilled" ? linksRes.value.documents   : [],
        shows:    showsRes.status    === "fulfilled" && showsRes.value.documents.length > 0
                    ? showsRes.value.documents : MOCK_SHOWS,
        merch:    merchRes.status    === "fulfilled" && merchRes.value.documents.length > 0
                    ? merchRes.value.documents : MOCK_MERCH,
        releases: releasesRes.status === "fulfilled" && releasesRes.value.documents.length > 0
                    ? releasesRes.value.documents : MOCK_RELEASES,
      };
    },
    { ttl: 10 * 60 * 1000 }
  );

  const artist   = hubData?.artist   ?? null;
  const links    = hubData?.links    ?? [];
  const shows    = hubData?.shows    ?? MOCK_SHOWS;
  const merch    = hubData?.merch    ?? MOCK_MERCH;
  const releases = hubData?.releases ?? MOCK_RELEASES;

  if (loading) {
    return (
      <div className="min-h-[70vh] flex justify-center items-center">
        <Loader2 className="h-8 w-8 text-primary animate-spin" />
      </div>
    );
  }

  /* ── Parse DB data with defaults ── */
  let streams   = { ...DEFAULT_STREAMS };
  let socials   = { ...DEFAULT_SOCIALS };
  let artistName = "Emiway Bantai";
  let artistDesc = "Independent Hip-Hop Artist from India. Representing the streets and building an empire without a label.";
  let avatarUrl  = "/logo.png";
  let birthDate  = null;

  if (artist) {
    artistName = artist.name        || artistName;
    artistDesc = artist.description || artistDesc;
    avatarUrl  = artist.avatar_url  || avatarUrl;
    birthDate  = artist.birth_date  ? new Date(artist.birth_date) : null;

    if (artist.streaming_links) {
      try { streams = { ...streams, ...JSON.parse(artist.streaming_links) }; } catch {}
    }
    if (artist.social_links) {
      try { socials = { ...socials, ...JSON.parse(artist.social_links) }; } catch {}
    }
  }

  // Build ordered streaming platform entries (only non-empty URLs)
  const streamEntries = Object.entries(STREAMING_CONFIG)
    .filter(([key]) => streams[key])
    .map(([key, cfg]) => ({ key, url: streams[key], ...cfg }));

  // Build ordered social entries (only non-empty URLs)
  const socialEntries = Object.entries(SOCIAL_CONFIG)
    .filter(([key]) => socials[key])
    .map(([key, cfg]) => ({ key, url: socials[key], ...cfg }));

  const activeLinks    = links.length > 0 ? links : DEFAULT_LINKS;
  const fanCommunities = activeLinks.filter(l => l.category === "fan_community");
  const developerTeam  = activeLinks.filter(l => l.category === "developer_team");

  const ebMerch = merch.filter(m => !m.url.includes('drvn'));
  const drvnMerch = merch.filter(m => m.url.includes('drvn'));

  const age = birthDate
    ? Math.floor((Date.now() - birthDate.getTime()) / (365.25 * 24 * 60 * 60 * 1000))
    : null;

  const stagger = {
    hidden: {},
    show: { transition: { staggerChildren: 0.07 } },
  };
  const fadeUp = {
    hidden: { opacity: 0, y: 18 },
    show:   { opacity: 1, y: 0, transition: { duration: 0.45 } },
  };

  return (
    <div className="container mx-auto px-4 sm:px-6 py-12 space-y-16 max-w-6xl">

      {/* ── Artist Hero Card ── */}
      <div className="relative rounded-3xl overflow-hidden border border-border bg-card min-h-[360px] shadow-2xl">
        {/* Blurred background */}
        <div className="absolute inset-0">
          <img src={avatarUrl} alt="banner" className="w-full h-full object-cover opacity-15 blur-sm scale-105" />
          <div className="absolute inset-0 bg-gradient-to-r from-background via-background/85 to-background/30" />
        </div>

        {/* Decorative glow */}
        <div className="absolute top-1/2 right-0 -translate-y-1/2 w-72 h-72 bg-primary/10 rounded-full blur-[80px] pointer-events-none" />

        <div className="relative z-10 p-8 md:p-14 flex flex-col md:flex-row items-center md:items-start gap-10">
          {/* Avatar */}
          <motion.div
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="shrink-0 relative"
          >
            <div className="absolute inset-0 rounded-full bg-primary/30 blur-xl scale-110" />
            <img
              src={avatarUrl}
              alt={artistName}
              className="relative w-36 h-36 md:w-48 md:h-48 rounded-full object-cover border-4 border-primary/40 shadow-xl"
            />
          </motion.div>

          {/* Info */}
          <motion.div
            variants={stagger}
            initial="hidden"
            animate="show"
            className="flex flex-col items-center md:items-start text-center md:text-left space-y-4 flex-1"
          >
            <motion.div variants={fadeUp} className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/20 border border-primary/30 text-primary text-xs font-bold tracking-widest uppercase">
              <Shield className="h-3 w-3" /> Verified Artist
            </motion.div>

            <motion.h1 variants={fadeUp} className="text-4xl md:text-6xl font-black font-heading tracking-tight leading-none">
              {artistName}
            </motion.h1>

            {age && (
              <motion.p variants={fadeUp} className="text-xs text-muted-foreground font-medium">
                Born {birthDate.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })} &nbsp;·&nbsp; {age} years old
              </motion.p>
            )}

            <motion.p variants={fadeUp} className="text-base text-muted-foreground max-w-xl leading-relaxed">
              {artistDesc}
            </motion.p>

            {/* ── Streaming Platforms ── */}
            {streamEntries.length > 0 && (
              <motion.div variants={fadeUp} className="w-full pt-2 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase tracking-widest">
                  <Music2 className="h-3.5 w-3.5" />
                  <span>Stream Now</span>
                </div>
                <div className="flex flex-wrap justify-center md:justify-start gap-3">
                  {streamEntries.map(({ key, url, label, icon: Icon, bg, hoverBg, textColor, glowColor }) => (
                    <a
                      key={key}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-bold text-sm shadow-lg transition-all duration-200 active:scale-95 ${bg} ${hoverBg} ${textColor}`}
                      style={{ boxShadow: `0 4px 20px ${glowColor}` }}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {label}
                    </a>
                  ))}
                </div>
              </motion.div>
            )}

            {/* ── Official Socials ── */}
            {socialEntries.length > 0 && (
              <motion.div variants={fadeUp} className="w-full pt-1 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase tracking-widest">
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Official Socials</span>
                </div>
                <div className="flex flex-wrap justify-center md:justify-start gap-3">
                  {socialEntries.map(({ key, url, label, icon: Icon, pillBg }) => (
                    <a
                      key={key}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold border transition-all duration-200 active:scale-95 ${pillBg}`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {label}
                    </a>
                  ))}
                </div>
              </motion.div>
            )}
          </motion.div>
        </div>
      </div>

      {/* ── Scraped Data Slideshows ── */}
      <div className="space-y-16">
        
        {/* Shows Carousel - Toggleable */}
        {artist?.show_upcoming_shows && (
          <div className="space-y-5">
            <div className="flex items-center gap-3 border-b border-border pb-4">
              <Calendar className="h-8 w-8 text-primary" />
              <h2 className="text-3xl font-heading font-black">Upcoming Shows</h2>
            </div>
            <div className="flex overflow-x-auto gap-6 pb-6 snap-x snap-mandatory scrollbar-hide [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] hover:cursor-grab active:cursor-grabbing">
              {shows.map((show, idx) => (
                <motion.div 
                  key={show.$id || idx}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.1 }}
                  className="min-w-[280px] md:min-w-[320px] bg-card border border-border rounded-2xl overflow-hidden snap-start shadow-sm group hover:border-primary/50 transition-colors"
                >
                  <div className="h-40 overflow-hidden relative">
                    <img src={show.image_url} alt={show.title} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                    <div className="absolute top-3 right-3 bg-background/90 backdrop-blur text-xs font-bold px-2 py-1 rounded-md border border-border">
                      {show.status}
                    </div>
                  </div>
                  <div className="p-5 space-y-4">
                    <div>
                      <h3 className="font-bold text-lg leading-tight line-clamp-1 group-hover:text-primary transition-colors">{show.title}</h3>
                      <p className="text-sm text-muted-foreground mt-1 line-clamp-1">{show.location}</p>
                      <p className="text-xs font-bold text-primary mt-2">
                        {new Date(show.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                      </p>
                    </div>
                    <a href={show.ticket_url} target="_blank" rel="noopener noreferrer" className="block w-full text-center py-2 bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 rounded-lg text-sm font-bold transition-colors">
                      Get Tickets
                    </a>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* Music Releases Carousel */}
        <ReleasesCarousel releases={releases} autoPlay={artist?.carousel_autoplay !== false} />

        {/* EB Merchandise Carousel */}
        {ebMerch.length > 0 && (
          <MerchCarousel
            title="EB Merchandise"
            items={ebMerch}
            autoPlay={artist?.carousel_autoplay !== false}
          />
        )}

        {/* DRVN Carousel */}
        {drvnMerch.length > 0 && (
          <MerchCarousel
            title="DRVN"
            items={drvnMerch}
            accentColor="#e11d48"
            autoPlay={artist?.carousel_autoplay !== false}
          />
        )}

      </div>

      {/* ── Community Links Grid ── */}
      <div className="grid md:grid-cols-2 gap-12">
        <LinkSection title="Fan Communities" links={fanCommunities} emptyText="No fan communities configured yet." />
        <LinkSection title="Team & Developers" links={developerTeam} emptyText="No team or developer links configured yet." />
      </div>
    </div>
  );
}

/* ─── MerchCarousel subcomponent ────────────────────────────── */
function MerchCarousel({ title, items, accentColor, autoPlay = true }) {
  const scrollRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const [activeIdx, setActiveIdx] = useState(0);
  const isDragging = useRef(false);
  const isPaused = useRef(false);
  const startX = useRef(0);
  const scrollStart = useRef(0);
  const CARD_W = 336; // card width + gap

  const checkScrollability = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 4);
    const idx = Math.round(el.scrollLeft / CARD_W);
    setActiveIdx(idx);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.addEventListener("scroll", checkScrollability, { passive: true });
    checkScrollability();
    return () => el.removeEventListener("scroll", checkScrollability);
  }, [checkScrollability, items]);

  // Auto-scroll: advance one card every 3s, instant-jump wrap to avoid lag
  useEffect(() => {
    if (!autoPlay) return;
    const tick = setInterval(() => {
      const el = scrollRef.current;
      if (!el || isPaused.current || isDragging.current) return;
      const atEnd = el.scrollLeft >= el.scrollWidth - el.clientWidth - 8;
      if (atEnd) {
        // Instant jump — avoids long reverse smooth-scroll animation
        el.style.scrollBehavior = "auto";
        el.scrollLeft = 0;
        void el.offsetWidth; // force reflow
        el.style.scrollBehavior = "";
      } else {
        el.scrollBy({ left: CARD_W, behavior: "smooth" });
      }
    }, 3000);
    return () => clearInterval(tick);
  }, [items, autoPlay]);

  const scrollBy = (dir) => {
    scrollRef.current?.scrollBy({ left: dir * CARD_W, behavior: "smooth" });
  };

  // Mouse drag-to-scroll
  const onMouseDown = (e) => {
    isDragging.current = true;
    startX.current = e.pageX;
    scrollStart.current = scrollRef.current.scrollLeft;
    scrollRef.current.style.cursor = "grabbing";
  };
  const onMouseMove = (e) => {
    if (!isDragging.current) return;
    const dx = e.pageX - startX.current;
    scrollRef.current.scrollLeft = scrollStart.current - dx;
  };
  const onMouseUp = () => {
    isDragging.current = false;
    if (scrollRef.current) scrollRef.current.style.cursor = "grab";
  };

  const totalDots = Math.max(1, Math.ceil(items.length - 2));

  return (
    <div className="space-y-4">
      {/* Header with title + arrow buttons */}
      <div className="flex items-center justify-between border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <ShoppingBag className="h-8 w-8 text-primary" />
          <h2 className="text-3xl font-heading font-black">{title}</h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => scrollBy(-1)}
            disabled={!canScrollLeft}
            className="w-9 h-9 rounded-full border border-border flex items-center justify-center transition-all duration-200 hover:border-primary hover:bg-primary/10 disabled:opacity-30 disabled:cursor-not-allowed"
            aria-label="Scroll left"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            onClick={() => scrollBy(1)}
            disabled={!canScrollRight}
            className="w-9 h-9 rounded-full border border-border flex items-center justify-center transition-all duration-200 hover:border-primary hover:bg-primary/10 disabled:opacity-30 disabled:cursor-not-allowed"
            aria-label="Scroll right"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Scrollable track */}
      <div
        ref={scrollRef}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseEnter={() => { isPaused.current = true; }}
        onMouseLeave={() => { isPaused.current = false; onMouseUp(); }}
        className="flex overflow-x-auto gap-6 pb-2 snap-x snap-mandatory select-none"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none", cursor: "grab", scrollBehavior: "smooth" }}
      >
        {items.map((item, idx) => (
          <motion.div
            key={item.$id || idx}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: Math.min(idx * 0.05, 0.4) }}
            className="min-w-[280px] md:min-w-[320px] bg-card border border-border rounded-2xl overflow-hidden snap-start shadow-sm group hover:border-primary/50 hover:shadow-lg hover:shadow-primary/10 transition-all duration-300 flex flex-col shrink-0"
          >
            <div className="h-48 bg-muted relative shrink-0 overflow-hidden">
              <img
                src={item.image_url}
                alt={item.name}
                draggable={false}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
              />
              {!item.in_stock && (
                <div className="absolute inset-0 bg-background/60 backdrop-blur-sm flex items-center justify-center">
                  <span className="font-bold text-white bg-black/80 px-3 py-1 rounded-full text-sm tracking-wide">Sold Out</span>
                </div>
              )}
            </div>
            <div className="p-5 flex flex-col flex-1 space-y-4">
              <div className="flex-1">
                <h3 className="font-bold text-base leading-snug group-hover:text-primary transition-colors line-clamp-2">{item.name}</h3>
                <p className="text-xs text-muted-foreground mt-1">Apparel</p>
                <p className="text-base font-black mt-2" style={accentColor ? { color: accentColor } : {}}>
                  ₹{item.price?.toLocaleString("en-IN")}
                </p>
              </div>
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="block w-full text-center py-2.5 bg-foreground text-background hover:bg-primary hover:text-primary-foreground rounded-xl text-sm font-bold transition-all duration-200 active:scale-95"
              >
                Shop Now →
              </a>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Dot indicators */}
      <div className="flex items-center justify-center gap-1.5 pt-1">
        {Array.from({ length: totalDots }).map((_, i) => (
          <button
            key={i}
            onClick={() => scrollRef.current?.scrollTo({ left: i * CARD_W, behavior: "smooth" })}
            className={`rounded-full transition-all duration-300 ${
              activeIdx === i ? "w-6 h-2 bg-primary" : "w-2 h-2 bg-border hover:bg-primary/50"
            }`}
            aria-label={`Go to item ${i + 1}`}
          />
        ))}
      </div>
    </div>
  );
}

/* ─── ReleasesCarousel subcomponent ─────────────────────────── */
function ReleasesCarousel({ releases, autoPlay = true }) {
  const scrollRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const [activeIdx, setActiveIdx] = useState(0);
  const isDragging = useRef(false);
  const isPaused = useRef(false);
  const startX = useRef(0);
  const scrollStart = useRef(0);
  const CARD_W = 336;

  const checkScrollability = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 4);
    setActiveIdx(Math.round(el.scrollLeft / CARD_W));
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.addEventListener("scroll", checkScrollability, { passive: true });
    checkScrollability();
    return () => el.removeEventListener("scroll", checkScrollability);
  }, [checkScrollability, releases]);

  // Auto-scroll: advance one card every 3.5s, instant-jump wrap to avoid lag
  useEffect(() => {
    if (!autoPlay) return;
    const tick = setInterval(() => {
      const el = scrollRef.current;
      if (!el || isPaused.current || isDragging.current) return;
      const atEnd = el.scrollLeft >= el.scrollWidth - el.clientWidth - 8;
      if (atEnd) {
        // Instant jump — avoids long reverse smooth-scroll animation
        el.style.scrollBehavior = "auto";
        el.scrollLeft = 0;
        void el.offsetWidth;
        el.style.scrollBehavior = "";
      } else {
        el.scrollBy({ left: CARD_W, behavior: "smooth" });
      }
    }, 3500);
    return () => clearInterval(tick);
  }, [releases, autoPlay]);

  const scrollBy = (dir) => scrollRef.current?.scrollBy({ left: dir * CARD_W, behavior: "smooth" });

  const onMouseDown = (e) => { isDragging.current = true; startX.current = e.pageX; scrollStart.current = scrollRef.current.scrollLeft; scrollRef.current.style.cursor = "grabbing"; };
  const onMouseMove = (e) => { if (!isDragging.current) return; scrollRef.current.scrollLeft = scrollStart.current - (e.pageX - startX.current); };
  const onMouseUp = () => { isDragging.current = false; if (scrollRef.current) scrollRef.current.style.cursor = "grab"; };

  const totalDots = Math.max(1, releases.length - 2);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <Disc3 className="h-8 w-8 text-primary" />
          <h2 className="text-3xl font-heading font-black">Latest Releases</h2>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => scrollBy(-1)} disabled={!canScrollLeft} className="w-9 h-9 rounded-full border border-border flex items-center justify-center transition-all duration-200 hover:border-primary hover:bg-primary/10 disabled:opacity-30 disabled:cursor-not-allowed" aria-label="Scroll left">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button onClick={() => scrollBy(1)} disabled={!canScrollRight} className="w-9 h-9 rounded-full border border-border flex items-center justify-center transition-all duration-200 hover:border-primary hover:bg-primary/10 disabled:opacity-30 disabled:cursor-not-allowed" aria-label="Scroll right">
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>
      <div ref={scrollRef} onMouseDown={onMouseDown} onMouseMove={onMouseMove} onMouseUp={onMouseUp}
        onMouseEnter={() => { isPaused.current = true; }}
        onMouseLeave={() => { isPaused.current = false; onMouseUp(); }}
        className="flex overflow-x-auto gap-6 pb-2 snap-x snap-mandatory select-none"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none", cursor: "grab", scrollBehavior: "smooth" }}
      >
        {releases.map((rel, idx) => (
          <motion.div key={rel.$id || idx} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: Math.min(idx * 0.05, 0.4) }}
            className="min-w-[280px] md:min-w-[320px] bg-card border border-border rounded-2xl overflow-hidden snap-start shadow-sm group hover:border-primary/50 hover:shadow-lg hover:shadow-primary/10 transition-all duration-300 flex flex-col shrink-0"
          >
            <a href={rel.listen_url} target="_blank" rel="noopener noreferrer" className="block h-48 overflow-hidden relative bg-muted shrink-0">
              <img src={rel.cover_url} alt={rel.title} draggable={false} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity duration-300">
                <Music2 className="h-10 w-10 text-white" />
              </div>
            </a>
            <div className="p-5 flex flex-col flex-1 space-y-4">
              <div className="flex-1">
                <h3 className="font-bold text-base leading-snug line-clamp-1 group-hover:text-primary transition-colors">{rel.title}</h3>
                <p className="text-xs text-muted-foreground mt-1">{rel.type}</p>
                <p className="text-xs font-bold text-primary mt-2">{new Date(rel.release_date).getFullYear()}</p>
              </div>
              <a href={rel.listen_url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="block w-full text-center py-2.5 bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 rounded-xl text-sm font-bold transition-all duration-200 active:scale-95">
                Listen Now →
              </a>
            </div>
          </motion.div>
        ))}
      </div>
      <div className="flex items-center justify-center gap-1.5 pt-1">
        {Array.from({ length: totalDots }).map((_, i) => (
          <button key={i} onClick={() => scrollRef.current?.scrollTo({ left: i * CARD_W, behavior: "smooth" })}
            className={`rounded-full transition-all duration-300 ${activeIdx === i ? "w-6 h-2 bg-primary" : "w-2 h-2 bg-border hover:bg-primary/50"}`}
            aria-label={`Go to item ${i + 1}`}
          />
        ))}
      </div>
    </div>
  );
}

/* ─── LinkSection subcomponent ──────────────────────────────── */
function LinkSection({ title, links, emptyText }) {

  return (
    <div className="space-y-5">
      <h2 className="text-3xl font-heading font-black border-b border-border pb-4">{title}</h2>
      <div className="grid gap-4">
        {links.length === 0 ? (
          <p className="text-muted-foreground text-sm py-4 italic">{emptyText}</p>
        ) : (
          links.map((link, i) => {
            const { Icon, color, bg } = getPlatformConfig(link.platform);
            return (
              <motion.a
                key={link.$id}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.06 }}
                className={`flex items-center justify-between p-5 rounded-2xl border transition-all duration-200 group ${bg}`}
              >
                <div className="flex items-center gap-4">
                  {/* Icon pill */}
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${color}18`, border: `1px solid ${color}30` }}
                  >
                    <Icon className="h-5 w-5" style={{ color }} />
                  </div>
                  <div>
                    <h3 className="font-bold text-base group-hover:text-primary transition-colors leading-tight">
                      {link.title}
                    </h3>
                    <p className="text-muted-foreground text-xs mt-0.5">{link.description || "Open link"}</p>
                  </div>
                </div>
                <ExternalLink className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0 ml-3" />
              </motion.a>
            );
          })
        )}
      </div>
    </div>
  );
}
