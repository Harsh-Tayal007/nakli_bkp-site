/**
 * ArtistHub — Redesigned
 * Fonts: Barlow Condensed (headings/labels) + DM Sans (body)
 * Aesthetic: Streetwear / dark music platform
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey } from "@/lib/queryCache";
import { motion } from "framer-motion";
import {
  ExternalLink, Shield, Loader2, Music2, Share2, Calendar,
  ShoppingBag, Disc3, ChevronLeft, ChevronRight, AlertTriangle,
} from "lucide-react";

const FONTS = `@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;600;700;800;900&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,300&display=swap');`;

/* ─── Brand SVG Icons ─────────────────────────────────────────── */
function SpotifyIcon({ className }) {
  return <svg viewBox="0 0 24 24" fill="currentColor" className={className}><path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm4.586 14.424c-.18.295-.565.387-.86.207-2.377-1.454-5.37-1.783-8.893-.98-.336.075-.668-.135-.744-.47-.077-.336.135-.668.47-.743 3.856-.88 7.15-.51 9.822 1.127.296.18.385.564.205.86zm1.224-2.723c-.226.367-.707.487-1.074.26-2.72-1.672-6.87-2.157-10.076-1.182-.413.125-.843-.105-.968-.517-.125-.413.105-.842.518-.968 3.666-1.11 8.232-.574 11.34 1.337.368.226.488.707.26 1.07zm.106-2.833C14.384 8.78 8.468 8.583 5.043 9.62c-.524.16-1.077-.142-1.236-.666-.16-.523.14-1.077.665-1.236 3.935-1.195 10.474-.967 14.548 1.45.472.28.625.892.345 1.364-.28.47-.89.626-1.363.346z" /></svg>;
}
function YouTubeIcon({ className }) {
  return <svg viewBox="0 0 24 24" fill="currentColor" className={className}><path d="M23.498 6.163a3.003 3.003 0 0 0-2.11-2.11C19.518 3.545 12 3.545 12 3.545s-7.518 0-9.388.508a3.003 3.003 0 0 0-2.11 2.11C0 8.033 0 12 0 12s0 3.967.502 5.837a3.003 3.003 0 0 0 2.11 2.11c1.87.508 9.388.508 9.388.508s7.518 0 9.388-.508a3.003 3.003 0 0 0 2.11-2.11C24 15.967 24 12 24 12s0-3.967-.502-5.837zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" /></svg>;
}
function AppleMusicIcon({ className }) {
  return <svg viewBox="0 0 24 24" fill="currentColor" className={className}><path d="M23.994 6.124a9.23 9.23 0 0 0-.24-2.19c-.317-1.31-1.048-2.31-2.22-2.98-.603-.344-1.258-.53-1.939-.604-.727-.08-1.45-.046-2.019.008l-9.876 1.987a.96.96 0 0 0-.79.97V17.5c0 .022-.008.043-.01.064a2.957 2.957 0 0 0-.895-1.03 3.148 3.148 0 0 0-1.99-.55c-.27.008-.548.048-.822.105-1.19.24-2.167 1.14-2.457 2.29a3.016 3.016 0 0 0 2.942 3.77c1.72-.012 3.104-1.453 3.104-3.17v-9.4l8.953-1.79v4.85c-.278-.063-.559-.106-.849-.11a3.16 3.16 0 0 0-1.99.554c-.412.292-.73.676-.918 1.113a2.987 2.987 0 0 0-.243 1.214c.024 1.63 1.378 2.942 3.03 2.92 1.71-.022 3.093-1.48 3.093-3.185V6.098l-.001.026z" /></svg>;
}
function JioSaavnIcon({ className }) {
  return <svg viewBox="0 0 24 24" fill="currentColor" className={className}><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z" /></svg>;
}
function InstagramIcon({ className }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><rect width="20" height="20" x="2" y="2" rx="5" ry="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><line x1="17.5" x2="17.51" y1="6.5" y2="6.5" /></svg>;
}
function TwitterIcon({ className }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" /></svg>;
}
function DiscordIcon({ className }) {
  return <svg viewBox="0 0 127.14 96.36" fill="currentColor" className={className}><path d="M107.7,8.07A105.15,105.15,0,0,0,77.26,0a77.19,77.19,0,0,0-3.3,6.83A96.67,96.67,0,0,0,53.22,6.83,77.19,77.19,0,0,0,49.88,0,105.15,105.15,0,0,0,19.44,8.07C3.66,31.58-1.95,54.65,1,77.53a107.84,107.84,0,0,0,32,16.15,86.39,86.39,0,0,0,6.85-11.11,68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.65-2a75.58,75.58,0,0,0,71,0c.85.68,1.74,1.36,2.65,2a68.28,68.28,0,0,1-10.85,5.18,86.78,86.78,0,0,0,6.85,11.11,107.84,107.84,0,0,0,32-16.15C129.66,48.24,123.63,25.41,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53S36.18,40.36,42.45,40.36,53.83,46,53.83,53,48.72,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.24,60,73.24,53S78.41,40.36,84.69,40.36,96.07,46,96.07,53,91,65.69,84.69,65.69Z" /></svg>;
}
function RedditIcon({ className }) {
  return <svg viewBox="0 0 20 20" fill="currentColor" className={className}><path d="M17.16,8.74a2.21,2.21,0,0,0-3.66-1.57,11.89,11.89,0,0,0-5.18-1.63l1.1-3.46,3,1a1.64,1.64,0,1,0,1.63-1.63,1.62,1.62,0,0,0-1.55,1.15l-3.26-1.07a.4.4,0,0,0-.49.25L7.49,6.07A11.9,11.9,0,0,0,2.5,7.17,2.21,2.21,0,0,0,1,10.74c0,.08,0,.16,0,.24a4.91,4.91,0,0,0,2.15,3.9c-.06.27-.1.55-.1.83C3,18.06,6.15,20,10,20s7-1.94,7-4.29c0-.28,0-.56-.1-.83A4.91,4.91,0,0,0,19,11c0-.08,0-.16,0-.24A2.22,2.22,0,0,0,17.16,8.74ZM6.67,11.39A1.33,1.33,0,1,1,8,12.72,1.33,1.33,0,0,1,6.67,11.39Zm7.19,3.78c-1.12,1.12-3.23,1.21-3.86,1.21s-2.74-.09-3.86-1.21a.34.34,0,1,1,.48-.48c.91.91,2.69,1,3.38,1s2.47-.09,3.38-1a.34.34,0,1,1,.48.48Zm-.52-2.45A1.33,1.33,0,1,1,14.67,11.39,1.33,1.33,0,0,1,13.34,12.72Z" /></svg>;
}
function GithubIcon({ className }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" /><path d="M9 18c-4.51 2-5-2-7-2" /></svg>;
}
function GlobeIcon({ className }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><circle cx="12" cy="12" r="10" /><line x1="2" x2="22" y1="12" y2="12" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" /></svg>;
}

/* ─── Platform configs ──────────────────────────────────────── */
const STREAMING_CONFIG = {
  spotify: { label: "Spotify", icon: SpotifyIcon, color: "#1DB954" },
  youtube: { label: "YouTube", icon: YouTubeIcon, color: "#FF0000" },
  apple_music: { label: "Apple Music", icon: AppleMusicIcon, color: "#fc3c44" },
  jio_saavn: { label: "JioSaavn", icon: JioSaavnIcon, color: "#2BC5B4" },
};
const SOCIAL_CONFIG = {
  instagram: { label: "Instagram", icon: InstagramIcon, color: "#E1306C", pill: "bg-pink-500/10 border-pink-500/30 text-pink-400 hover:border-pink-500/50" },
  twitter: { label: "Twitter", icon: TwitterIcon, color: "#1DA1F2", pill: "bg-sky-500/10 border-sky-500/30 text-sky-400 hover:border-sky-500/50" },
};
const PLATFORM_ICON_MAP = {
  discord: { Icon: DiscordIcon, color: "#5865F2" },
  reddit: { Icon: RedditIcon, color: "#FF4500" },
  instagram: { Icon: InstagramIcon, color: "#E1306C" },
  twitter: { Icon: TwitterIcon, color: "#1DA1F2" },
  github: { Icon: GithubIcon, color: "#e2e8f0" },
  youtube: { Icon: YouTubeIcon, color: "#FF0000" },
};
function getPlatformConfig(p) {
  return PLATFORM_ICON_MAP[p] || { Icon: GlobeIcon, color: "#E11D48" };
}

/* ─── Constants ─────────────────────────────────────────────── */
const DATABASE_ID = "nakli_bkp_db";
const ARTIST_COLL = "artist_profile";
const LINKS_COLL = "community_links";
const DOC_ID = "emiway_bantai";

const DEFAULT_STREAMS = {
  spotify: "https://open.spotify.com/artist/0y5NUC58tr4v24gJ8SCCN8",
  youtube: "https://youtube.com/c/emiwaybantai",
};
const DEFAULT_SOCIALS = {
  instagram: "https://instagram.com/emiway_bantai",
  twitter: "https://twitter.com/emiway_bantai",
};
const DEFAULT_LINKS = [
  { $id: "d1", title: "Bantai Ki Public Discord", url: "https://discord.gg/emiway", platform: "discord", category: "fan_community", description: "Official server for Bantai Ki Public" },
  { $id: "d2", title: "r/EmiwayBantai Subreddit", url: "https://reddit.com/r/emiway", platform: "reddit", category: "fan_community", description: "Discuss albums, streams and milestones" },
  { $id: "d3", title: "HailBantai GitHub", url: "https://github.com/hailbantai", platform: "github", category: "developer_team", description: "Contribute to the community archive codebase" },
  { $id: "d4", title: "Official Booking Channel", url: "https://instagram.com/emiway_bantai", platform: "instagram", category: "developer_team", description: "Connect with official management" },
];
const MOCK_SHOWS = [
  { $id: "s1", title: "Bantai India Tour: Mumbai", date: "2026-08-15T19:00:00Z", location: "Jio World Garden, BKC", ticket_url: "https://bookmyshow.com", image_url: "https://images.unsplash.com/photo-1540039155732-d6741b687c08?auto=format&fit=crop&q=80&w=800", status: "Upcoming" },
  { $id: "s2", title: "Underground Hip Hop Fest", date: "2026-09-02T18:00:00Z", location: "Delhi", ticket_url: "https://insider.in", image_url: "https://images.unsplash.com/photo-1459749411175-04bf5292ceea?auto=format&fit=crop&q=80&w=800", status: "Selling Fast" },
];
const MOCK_MERCH = [
  { $id: "m1", name: "BKP Classic Black Hoodie", price: 1499, url: "https://bantai.in/collections/merchandise", image_url: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&q=80&w=800", in_stock: true },
  { $id: "m2", name: "Represent Cap", price: 599, url: "https://bantai.in/collections/drvn", image_url: "https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&q=80&w=800", in_stock: true },
  { $id: "m3", name: "DRVN Oversized Tee", price: 999, url: "https://bantai.in/collections/drvn", image_url: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&q=80&w=800", in_stock: true },
  { $id: "m4", name: "Bantai Records Signature Cap", price: 699, url: "https://bantai.in/collections/merchandise", image_url: "https://images.unsplash.com/photo-1534215754734-18e55d13e346?auto=format&fit=crop&q=80&w=800", in_stock: true },
];
const MOCK_RELEASES = [
  { $id: "r1", title: "Hard Drive Vol. 1", type: "Album", release_date: "2024-05-10", cover_url: "https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?auto=format&fit=crop&q=80&w=800", listen_url: "https://spotify.com" },
  { $id: "r2", title: "Machayenge 5", type: "Single", release_date: "2025-01-01", cover_url: "https://images.unsplash.com/photo-1493225457124-a1a2a5f5f9af?auto=format&fit=crop&q=80&w=800", listen_url: "https://youtube.com" },
];

const DEFAULT_STATS = { subscribers: "22M+", views: "4.4B", label: "BANTAI RECORDS" };

/* ─── Main Component ─────────────────────────────────────────── */
export function ArtistHub() {
  const [fetchError, setFetchError] = useState(false);
  const [shareToast, setShareToast] = useState(""); // "" | "copied" | "shared"

  const handleShare = async (artistName) => {
    const url = "https://hailbantai.vercel.app/hub";
    const shareData = {
      title: artistName,
      text: `Check out ${artistName} on BantaiKiPublic!`,
      url,
    };
    if (navigator.share && navigator.canShare?.(shareData)) {
      try {
        await navigator.share(shareData);
        setShareToast("shared");
      } catch (e) {
        if (e.name !== "AbortError") setShareToast("copied");
      }
    } else {
      try {
        await navigator.clipboard.writeText(url);
        setShareToast("copied");
      } catch {
        setShareToast("copied");
      }
    }
    setTimeout(() => setShareToast(""), 2500);
  };

  const { data: hubData, loading } = useQuery(
    cacheKey("hub", "all"),
    async () => {
      const [artistDoc, linksRes, showsRes, releasesRes] = await Promise.allSettled([
        databases.getDocument(DATABASE_ID, ARTIST_COLL, DOC_ID),
        databases.listDocuments(DATABASE_ID, LINKS_COLL, [Query.orderAsc("order")]),
        databases.listDocuments(DATABASE_ID, "shows", [Query.limit(5)]),
        databases.listDocuments(DATABASE_ID, "releases", [Query.limit(15)]),
      ]);

      if (artistDoc.status === "rejected") setFetchError(true);

      return {
        artist: artistDoc.status === "fulfilled" ? artistDoc.value : null,
        links: linksRes.status === "fulfilled" ? linksRes.value.documents : [],
        shows: showsRes.status === "fulfilled" && showsRes.value.documents.length ? showsRes.value.documents : MOCK_SHOWS,
        merch: MOCK_MERCH,
        releases: releasesRes.status === "fulfilled" && releasesRes.value.documents.length ? releasesRes.value.documents : MOCK_RELEASES,
      };
    },
    { ttl: 10 * 60 * 1000 }
  );

  const artist = hubData?.artist ?? null;
  const links = hubData?.links ?? [];
  const shows = hubData?.shows ?? MOCK_SHOWS;
  const merch = hubData?.merch ?? MOCK_MERCH;
  const releases = hubData?.releases ?? MOCK_RELEASES;

  if (loading) {
    return (
      <div className="min-h-[70vh] flex justify-center items-center">
        <style>{FONTS}</style>
        <Loader2 className="h-7 w-7 text-rose-500 animate-spin" />
      </div>
    );
  }

  /* Parse DB data */
  let streams = { ...DEFAULT_STREAMS };
  let socials = { ...DEFAULT_SOCIALS };
  let artistName = "Emiway Bantai";
  let artistDesc = "Independent Hip-Hop artist from India, building an empire without a label, one verse at a time.";
  let avatarUrl = "/logo.png";
  let bannerUrl = null;
  let birthDate = null;
  let stats = { ...DEFAULT_STATS };

  if (artist) {
    artistName = artist.name || artistName;
    artistDesc = artist.description || artistDesc;
    avatarUrl = artist.avatar_url || avatarUrl;
    bannerUrl = artist.banner_url || null;
    birthDate = artist.birth_date ? new Date(artist.birth_date) : null;
    if (artist.streaming_links) { try { streams = { ...streams, ...JSON.parse(artist.streaming_links) }; } catch { } }
    if (artist.social_links) { try { socials = { ...socials, ...JSON.parse(artist.social_links) }; } catch { } }
    if (artist.stats) { try { stats = { ...DEFAULT_STATS, ...JSON.parse(artist.stats) }; } catch { } }
  }

  const heroBannerSrc = bannerUrl || avatarUrl;

  const streamEntries = Object.entries(STREAMING_CONFIG)
    .filter(([k]) => streams[k])
    .map(([k, cfg]) => ({ key: k, url: streams[k], ...cfg }));

  const socialEntries = Object.entries(SOCIAL_CONFIG)
    .filter(([k]) => socials[k])
    .map(([k, cfg]) => ({ key: k, url: socials[k], ...cfg }));

  const activeLinks = links.length > 0 ? links : DEFAULT_LINKS;
  const fanCommunities = activeLinks.filter(l => l.category === "fan_community");
  const developerTeam = activeLinks.filter(l => l.category === "developer_team");

  const ebMerch = merch.filter(m => !m.url.includes("drvn"));
  const drvnMerch = merch.filter(m => m.url.includes("drvn"));

  const age = birthDate
    ? Math.floor((Date.now() - birthDate.getTime()) / (365.25 * 24 * 60 * 60 * 1000))
    : null;

  return (
    <div className="min-h-screen" style={{ background: '#0d0d10' }}>
      <style>{FONTS}{`
        * { font-family: 'DM Sans', sans-serif; }
        .font-display { font-family: 'Barlow Condensed', sans-serif; }

        .section-label {
          font-family: 'Barlow Condensed', sans-serif;
          font-weight: 700;
          font-size: 0.7rem;
          letter-spacing: 0.2em;
          text-transform: uppercase;
          color: #52525b;
        }

        .section-title {
          font-family: 'Barlow Condensed', sans-serif;
          font-weight: 900;
          font-size: 1.5rem;
          text-transform: uppercase;
          letter-spacing: 0.03em;
          line-height: 1;
        }

        .social-btn {
          font-family: 'Barlow Condensed', sans-serif;
          font-weight: 700;
          font-size: 0.7rem;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 5px 12px;
          border-radius: 6px;
          border-width: 1px;
          border-style: solid;
          transition: all 0.18s ease;
        }

        /* Cards */
        .hub-card {
          background: rgba(24,24,27,0.85);
          border: 1px solid rgba(63,63,70,0.6);
          border-radius: 12px;
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }
        .hub-card:hover { border-color: rgba(225,29,72,0.2); }
        @media (hover: none) {
          .hub-card:hover { border-color: rgba(63,63,70,0.6); }
        }

        .show-status-chip {
          font-family: 'Barlow Condensed', sans-serif;
          font-size: 0.6rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.12em;
        }

        /* Scrollbar hide */
        .scroll-hide { scrollbar-width: none; -ms-overflow-style: none; }
        .scroll-hide::-webkit-scrollbar { display: none; }

        .link-row { transition: all 0.18s ease; }
        .link-row:hover { background: rgba(225,29,72,0.04); border-color: rgba(225,29,72,0.2); }
        .link-row:hover .link-title { color: #E11D48; }
        @media (hover: none) {
          .link-row:hover { background: transparent; border-color: rgba(63,63,70,0.5); }
          .link-row:hover .link-title { color: #e4e4e7; }
        }

        .stream-row { transition: opacity 0.18s ease; }
        .stream-row:hover { opacity: 0.85; }

        .dot-indicator { transition: all 0.25s ease; }
        .carousel-nav-btn {
          width: 34px; height: 34px;
          border-radius: 50%;
          border: 1px solid rgba(63,63,70,0.8);
          display: flex; align-items: center; justify-content: center;
          transition: all 0.18s ease;
          color: #71717a;
        }
        .carousel-nav-btn:hover:not(:disabled) { border-color: rgba(225,29,72,0.5); color: #E11D48; }
        .carousel-nav-btn:disabled { opacity: 0.25; cursor: not-allowed; }
      `}</style>

      {/* ── Hero — Full Bleed Banner ── */}
      <div className="relative w-full overflow-hidden" style={{ height: '220px' }}>
        <img
          src={heroBannerSrc}
          alt=""
          className="w-full h-full object-cover"
          style={{ filter: 'brightness(0.38) saturate(1.2)' }}
          aria-hidden="true"
        />
        {/* Gradient to page bg at bottom */}
        <div className="absolute inset-0" style={{
          background: 'linear-gradient(to bottom, transparent 30%, #0d0d10 100%)'
        }} />
        {/* Rose accent tint, left-heavy */}
        <div className="absolute inset-0" style={{
          background: 'linear-gradient(120deg, rgba(225,29,72,0.18) 0%, transparent 55%)'
        }} />
      </div>

      {/* ── Avatar row — bleeds over banner bottom edge ── */}
      <div className="px-4 sm:px-6 -mt-11 relative z-10 flex items-end justify-between">
        {/* Avatar */}
        <div className="relative shrink-0">
          <img
            src={avatarUrl}
            alt={artistName}
            className="w-[88px] h-[88px] rounded-full object-cover"
            style={{ border: '2.5px solid rgba(225,29,72,0.65)' }}
          />
          {/* Outer diffuse ring */}
          <div className="absolute inset-[-3px] rounded-full border border-rose-500/25 pointer-events-none" />
          {/* Verified badge */}
          <div className="absolute bottom-[3px] right-[3px] w-[22px] h-[22px] rounded-full bg-rose-500 border-2 border-[#0d0d10] flex items-center justify-center">
            <Shield className="h-3 w-3 text-white fill-white" />
          </div>
        </div>

        {/* Share button + toast */}
        <div className="relative mb-1">
          <button
            onClick={() => handleShare(artistName)}
            className="w-9 h-9 rounded-full border border-zinc-700/70 flex items-center justify-center text-zinc-500 hover:border-rose-500/40 hover:text-zinc-300 transition-all"
            aria-label="Share artist"
          >
            <Share2 className="h-3.5 w-3.5" />
          </button>
          {shareToast && (
            <div
              className="absolute right-0 bottom-[calc(100%+8px)] whitespace-nowrap px-3 py-1.5 rounded-lg text-[11px] font-display font-bold uppercase tracking-wider"
              style={{ background: 'rgba(24,24,27,0.95)', border: '1px solid rgba(225,29,72,0.3)', color: '#e4e4e7' }}
            >
              {shareToast === "copied" ? "Link copied ✓" : "Shared ✓"}
            </div>
          )}
        </div>
      </div>

      {/* ── Name & Meta ── */}
      <div className="px-4 sm:px-6 mt-3 space-y-1">
        <h1 className="font-display font-black text-[44px] sm:text-[52px] uppercase tracking-tight leading-[0.95] text-zinc-100">
          {artistName}
        </h1>
        <p className="font-body text-[11px] text-zinc-500 font-light">
          {age ? `${age} yrs` : ""}
          {age && birthDate ? " · " : ""}
          Mumbai · India
        </p>
      </div>

      {/* ── Fetch Error Banner ── */}
      {fetchError && (
        <div className="mx-4 sm:mx-6 mt-4 px-4 py-2.5 rounded-lg bg-amber-500/8 border border-amber-500/20 flex items-center gap-2.5 text-amber-400 text-xs font-body">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          Showing cached data — some info may be outdated.
        </div>
      )}

      {/* ── Stats Strip ── */}
      <div className="mx-4 sm:mx-6 mt-4 grid grid-cols-3 divide-x divide-zinc-800/70 rounded-xl border border-zinc-800/60 overflow-hidden">
        {[
          { val: stats.subscribers, lbl: 'Subscribers', isLabel: false },
          { val: stats.views, lbl: 'Views', isLabel: false },
          { val: stats.label, lbl: 'Label', isLabel: true },
        ].map(({ val, lbl, isLabel }) => (
          <div key={lbl} className="flex flex-col items-center py-3 px-2 gap-0.5 overflow-hidden">
            <span
              className="font-display font-black tracking-wide text-zinc-100 text-center w-full leading-tight"
              style={{
                fontSize: isLabel ? 'clamp(9px, 2.5vw, 13px)' : '17px',
                whiteSpace: isLabel ? 'nowrap' : 'normal',
                overflow: isLabel ? 'hidden' : 'visible',
                textOverflow: isLabel ? 'ellipsis' : 'clip',
                letterSpacing: isLabel ? '0.03em' : undefined,
              }}
              title={isLabel ? val : undefined}
            >{val}</span>
            <span className="font-body text-[9px] uppercase tracking-[0.1em] text-zinc-500">{lbl}</span>
          </div>
        ))}
      </div>

      {/* ── Description ── */}
      <p className="px-4 sm:px-6 mt-4 font-body text-[13px] text-zinc-400 font-light leading-relaxed max-w-xl">
        {artistDesc}
      </p>

      {/* ── Streaming Links ── */}
      {streamEntries.length > 0 && (
        <div className="px-4 sm:px-6 mt-6 space-y-2">
          <p className="section-label flex items-center gap-2 mb-3">
            <Music2 className="h-3 w-3" /> Stream Now
          </p>
          {streamEntries.map(({ key, url, label, icon: Icon, color }) => (
            <a
              key={key}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="stream-row flex items-center gap-3 px-4 py-3 rounded-xl border mb-2"
              style={{
                background: `${color}10`,
                borderColor: `${color}30`,
              }}
            >
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                style={{ background: `${color}18` }}
              >
                <Icon className="h-3.5 w-3.5" style={{ color }} />
              </div>
              <span
                className="font-display font-bold text-[13px] uppercase tracking-[0.08em] flex-1"
                style={{ color }}
              >
                {label}
              </span>
              <span className="text-zinc-600 text-sm">→</span>
            </a>
          ))}
        </div>
      )}

      {/* ── Socials ── */}
      {socialEntries.length > 0 && (
        <div className="px-4 sm:px-6 mt-5 space-y-2">
          <p className="section-label flex items-center gap-2 mb-3">
            <Share2 className="h-3 w-3" /> Socials
          </p>
          <div className="flex flex-wrap gap-2">
            {socialEntries.map(({ key, url, label, icon: Icon, pill }) => (
              <a key={key} href={url} target="_blank" rel="noopener noreferrer"
                className={`social-btn ${pill}`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {label}
              </a>
            ))}
          </div>
        </div>
      )}

      {/* ── Content Sections ── */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-14">

        {/* ── Upcoming Shows ── */}
        {artist?.show_upcoming_shows && (
          <section className="space-y-5">
            <SectionHeader icon={<Calendar className="h-4 w-4 text-rose-500" />} title="Upcoming Shows" />
            <div className="flex gap-4 overflow-x-auto scroll-hide pb-2 snap-x snap-mandatory">
              {shows.map((show, idx) => (
                <motion.div
                  key={show.$id || idx}
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.08 }}
                  className="hub-card min-w-[240px] snap-start flex flex-col shrink-0 group overflow-hidden"
                >
                  <div className="h-36 overflow-hidden relative bg-zinc-900">
                    <img src={show.image_url} alt={show.title} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    <span className={`show-status-chip absolute top-2.5 right-2.5 px-2 py-0.5 rounded ${show.status === "Selling Fast" ? "bg-amber-500 text-black" : "bg-zinc-800/90 text-zinc-300 border border-zinc-700"}`}>
                      {show.status}
                    </span>
                  </div>
                  <div className="p-4 flex flex-col gap-3 flex-1">
                    <div>
                      <h3 className="font-display font-black text-base uppercase tracking-tight text-zinc-100 group-hover:text-rose-400 transition-colors line-clamp-1">{show.title}</h3>
                      <p className="font-body text-xs text-zinc-500 font-light mt-0.5">{show.location}</p>
                      <p className="font-display font-bold text-[11px] text-rose-500 tracking-wider mt-1.5">
                        {new Date(show.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                      </p>
                    </div>
                    <a href={show.ticket_url} target="_blank" rel="noopener noreferrer"
                      className="block w-full text-center py-2 rounded-lg border border-rose-500/25 bg-rose-500/8 text-rose-400 text-[11px] font-display font-bold uppercase tracking-wider hover:bg-rose-500/15 transition-colors mt-auto"
                    >
                      Get Tickets →
                    </a>
                  </div>
                </motion.div>
              ))}
            </div>
          </section>
        )}

        {/* ── Latest Releases ── */}
        <ReleasesCarousel releases={releases} autoPlay={artist?.carousel_autoplay !== false} />

        {/* ── Merch carousels ── */}
        {artist?.show_merch !== false && ebMerch.length > 0 && (
          <MerchCarousel title="EB Merchandise" items={ebMerch} autoPlay={artist?.carousel_autoplay !== false} />
        )}
        {artist?.show_merch !== false && drvnMerch.length > 0 && (
          <MerchCarousel title="DRVN" items={drvnMerch} accentColor="#E11D48" autoPlay={artist?.carousel_autoplay !== false} />
        )}

        {/* ── Community Links ── */}
        <div className="grid md:grid-cols-2 gap-10">
          <LinkSection title="Fan Communities" links={fanCommunities} emptyText="No fan communities yet." />
          <LinkSection title="Team & Developers" links={developerTeam} emptyText="No team links yet." />
        </div>
      </div>
    </div>
  );
}

/* ─── SectionHeader ─────────────────────────────────────────── */
function SectionHeader({ icon, title, right }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-2">
        {icon}
        <h2 className="font-display font-black text-[22px] sm:text-[26px] uppercase tracking-tight text-zinc-100 leading-none">
          {title}
        </h2>
      </div>
      {right}
    </div>
  );
}

/* ─── Carousel nav buttons ──────────────────────────────────── */
function NavButtons({ canLeft, canRight, onLeft, onRight }) {
  return (
    <div className="flex items-center gap-1.5">
      <button onClick={onLeft} disabled={!canLeft} className="carousel-nav-btn" aria-label="Previous">
        <ChevronLeft className="h-4 w-4" />
      </button>
      <button onClick={onRight} disabled={!canRight} className="carousel-nav-btn" aria-label="Next">
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

/* ─── Shared carousel hook — accepts dynamic cardWidth ─────── */
function useCarousel(items, autoPlay, intervalMs = 3000, cardWidth = 260) {
  const scrollRef = useRef(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(true);
  const [activeIdx, setActiveIdx] = useState(0);
  const isDragging = useRef(false);
  const isPaused = useRef(false);
  const startX = useRef(0);
  const scrollStart = useRef(0);

  const check = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 4);
    setActiveIdx(Math.round(el.scrollLeft / cardWidth));
  }, [cardWidth]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.addEventListener("scroll", check, { passive: true });
    check();
    return () => el.removeEventListener("scroll", check);
  }, [check, items]);

  useEffect(() => {
    if (!autoPlay) return;
    const tick = setInterval(() => {
      const el = scrollRef.current;
      if (!el || isPaused.current || isDragging.current) return;
      const atEnd = el.scrollLeft >= el.scrollWidth - el.clientWidth - 8;
      if (atEnd) {
        el.style.scrollBehavior = "auto";
        el.scrollLeft = 0;
        void el.offsetWidth;
        el.style.scrollBehavior = "";
      } else {
        el.scrollBy({ left: cardWidth, behavior: "smooth" });
      }
    }, intervalMs);
    return () => clearInterval(tick);
  }, [items, autoPlay, intervalMs, cardWidth]);

  const scrollBy = (dir) => scrollRef.current?.scrollBy({ left: dir * cardWidth, behavior: "smooth" });
  const scrollTo = (i) => scrollRef.current?.scrollTo({ left: i * cardWidth, behavior: "smooth" });

  const onMouseDown = (e) => { isDragging.current = true; startX.current = e.pageX; scrollStart.current = scrollRef.current.scrollLeft; scrollRef.current.style.cursor = "grabbing"; };
  const onMouseMove = (e) => { if (!isDragging.current) return; scrollRef.current.scrollLeft = scrollStart.current - (e.pageX - startX.current); };
  const onMouseUp = () => { isDragging.current = false; if (scrollRef.current) scrollRef.current.style.cursor = "grab"; };

  const totalDots = Math.max(1, Math.ceil(items.length - 2));

  return { scrollRef, canLeft, canRight, activeIdx, totalDots, scrollBy, scrollTo, onMouseDown, onMouseMove, onMouseUp, isPaused };
}

/* ─── MerchCarousel ──────────────────────────────────────────── */
function MerchCarousel({ title, items, accentColor, autoPlay = true }) {
  const { scrollRef, canLeft, canRight, activeIdx, totalDots, scrollBy, scrollTo, onMouseDown, onMouseMove, onMouseUp, isPaused } = useCarousel(items, autoPlay, 3200, 210);

  return (
    <section className="space-y-4">
      <SectionHeader
        icon={<ShoppingBag className="h-4 w-4 text-rose-500" />}
        title={title}
        right={<NavButtons canLeft={canLeft} canRight={canRight} onLeft={() => scrollBy(-1)} onRight={() => scrollBy(1)} />}
      />
      <div ref={scrollRef}
        onMouseDown={onMouseDown} onMouseMove={onMouseMove} onMouseUp={onMouseUp}
        onMouseEnter={() => { isPaused.current = true; }}
        onMouseLeave={() => { isPaused.current = false; onMouseUp(); }}
        className="flex overflow-x-auto gap-4 pb-2 snap-x snap-mandatory select-none scroll-hide"
        style={{ cursor: "grab" }}
      >
        {items.map((item, idx) => (
          <motion.div key={item.$id || idx}
            initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: Math.min(idx * 0.05, 0.35) }}
            className="hub-card min-w-[200px] sm:min-w-[220px] snap-start shrink-0 flex flex-col group overflow-hidden"
          >
            <div className="h-44 bg-zinc-900 relative shrink-0 overflow-hidden">
              <img src={item.image_url} alt={item.name} draggable={false}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
              {!item.in_stock && (
                <div className="absolute inset-0 bg-zinc-950/65 backdrop-blur-sm flex items-center justify-center">
                  <span className="font-display font-bold text-[10px] uppercase tracking-[0.15em] text-zinc-300 border border-zinc-600 px-3 py-1 rounded">Sold Out</span>
                </div>
              )}
            </div>
            <div className="p-4 flex flex-col flex-1 gap-3">
              <div className="flex-1">
                <h3 className="font-display font-black text-sm uppercase tracking-tight text-zinc-100 group-hover:text-rose-400 transition-colors line-clamp-2">{item.name}</h3>
                <p className="font-body text-xs text-zinc-600 font-light mt-0.5">Apparel</p>
                <p className="font-display font-black text-base mt-2" style={accentColor ? { color: accentColor } : { color: "#e4e4e7" }}>
                  ₹{item.price?.toLocaleString("en-IN")}
                </p>
              </div>
              <a href={item.url} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}
                className="block w-full text-center py-2.5 rounded-lg text-[11px] font-display font-bold uppercase tracking-wider transition-all active:scale-97"
                style={{ background: accentColor || "#fff", color: accentColor ? "#fff" : "#09090b" }}
              >
                Shop Now →
              </a>
            </div>
          </motion.div>
        ))}
      </div>
      <DotNav totalDots={totalDots} activeIdx={activeIdx} scrollTo={scrollTo} />
    </section>
  );
}

/* ─── ReleasesCarousel ───────────────────────────────────────── */
function ReleasesCarousel({ releases, autoPlay = true }) {
  const { scrollRef, canLeft, canRight, activeIdx, totalDots, scrollBy, scrollTo, onMouseDown, onMouseMove, onMouseUp, isPaused } = useCarousel(releases, autoPlay, 3500, 190);

  return (
    <section className="space-y-4">
      <SectionHeader
        icon={<Disc3 className="h-4 w-4 text-rose-500" />}
        title="Latest Releases"
        right={<NavButtons canLeft={canLeft} canRight={canRight} onLeft={() => scrollBy(-1)} onRight={() => scrollBy(1)} />}
      />
      <div ref={scrollRef}
        onMouseDown={onMouseDown} onMouseMove={onMouseMove} onMouseUp={onMouseUp}
        onMouseEnter={() => { isPaused.current = true; }}
        onMouseLeave={() => { isPaused.current = false; onMouseUp(); }}
        className="flex overflow-x-auto gap-4 pb-2 snap-x snap-mandatory select-none scroll-hide"
        style={{ cursor: "grab" }}
      >
        {releases.map((rel, idx) => (
          <motion.div key={rel.$id || idx}
            initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: Math.min(idx * 0.05, 0.35) }}
            className="hub-card min-w-[180px] sm:min-w-[200px] snap-start shrink-0 flex flex-col group overflow-hidden"
          >
            <a href={rel.listen_url} target="_blank" rel="noopener noreferrer"
              className="block h-44 overflow-hidden relative bg-zinc-900 shrink-0"
            >
              <img src={rel.cover_url} alt={rel.title} draggable={false}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
              <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity duration-300">
                <div className="w-10 h-10 rounded-full border border-white/30 bg-white/10 flex items-center justify-center">
                  <Music2 className="h-4 w-4 text-white" />
                </div>
              </div>
            </a>
            <div className="p-4 flex flex-col flex-1 gap-3">
              <div className="flex-1">
                <h3 className="font-display font-black text-sm uppercase tracking-tight text-zinc-100 group-hover:text-rose-400 transition-colors line-clamp-1">{rel.title}</h3>
                <p className="font-body text-xs text-zinc-600 font-light mt-0.5">{rel.type}</p>
                <p className="font-display font-bold text-[11px] text-rose-500 tracking-wider mt-1.5">{new Date(rel.release_date).getFullYear()}</p>
              </div>
              <a href={rel.listen_url} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}
                className="block w-full text-center py-2 rounded-lg border border-zinc-700/60 bg-zinc-800/50 text-zinc-300 text-[11px] font-display font-bold uppercase tracking-wider hover:border-rose-500/30 hover:text-rose-400 transition-colors"
              >
                Listen →
              </a>
            </div>
          </motion.div>
        ))}
      </div>
      <DotNav totalDots={totalDots} activeIdx={activeIdx} scrollTo={scrollTo} />
    </section>
  );
}

/* ─── DotNav ─────────────────────────────────────────────────── */
function DotNav({ totalDots, activeIdx, scrollTo }) {
  return (
    <div className="flex items-center justify-center gap-1.5 pt-1">
      {Array.from({ length: totalDots }).map((_, i) => (
        <button key={i} onClick={() => scrollTo(i)} aria-label={`Go to ${i + 1}`}
          className={`dot-indicator rounded-full ${activeIdx === i ? "w-5 h-1.5 bg-rose-500" : "w-1.5 h-1.5 bg-zinc-700 hover:bg-zinc-500"}`}
        />
      ))}
    </div>
  );
}

/* ─── LinkSection ────────────────────────────────────────────── */
function LinkSection({ title, links, emptyText }) {
  return (
    <section className="space-y-4">
      <h2 className="section-title text-zinc-100">{title}</h2>
      <div className="space-y-2.5">
        {links.length === 0 ? (
          <p className="font-body text-xs text-zinc-600 font-light py-4 italic">{emptyText}</p>
        ) : (
          links.map((link, i) => {
            const { Icon, color } = getPlatformConfig(link.platform);
            return (
              <motion.a key={link.$id}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className="link-row flex items-center justify-between p-3.5 rounded-xl border border-zinc-800/50 hover:border-rose-500/20 hover:bg-rose-500/[0.03] transition-all"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                    style={{ background: `${color}12`, border: `1px solid ${color}20` }}>
                    <Icon className="h-4 w-4" style={{ color }} />
                  </div>
                  <div>
                    <p className="link-title font-display font-bold text-[13px] uppercase tracking-tight text-zinc-200 leading-tight transition-colors">{link.title}</p>
                    <p className="font-body text-[11px] text-zinc-600 font-light mt-0.5">{link.description || "Open link"}</p>
                  </div>
                </div>
                <ExternalLink className="h-3.5 w-3.5 text-zinc-600 shrink-0 ml-2" />
              </motion.a>
            );
          })
        )}
      </div>
    </section>
  );
}