// Google Fonts: Bebas Neue (headings) + DM Sans (body)
// Add to your index.html or global CSS:
// @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap');

import { useParams, Link } from "react-router-dom";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey } from "@/lib/queryCache";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  ShieldAlert,
  Shield,
  Award,
  User,
  Calendar,
  Loader2,
  ArrowLeft,
  Flame,
  Zap,
} from "lucide-react";

// ─── Icon Components ──────────────────────────────────────────────────────────

function InstagramIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function TwitterIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
    </svg>
  );
}

function DiscordIcon({ className }) {
  return (
    <svg viewBox="0 0 127.14 96.36" fill="currentColor" className={className} aria-hidden="true">
      <path d="M107.7,8.07A105.15,105.15,0,0,0,77.26,0a77.19,77.19,0,0,0-3.3,6.83A96.67,96.67,0,0,0,53.22,6.83,77.19,77.19,0,0,0,49.88,0,105.15,105.15,0,0,0,19.44,8.07C3.66,31.58-1.95,54.65,1,77.53a107.84,107.84,0,0,0,32,16.15,86.39,86.39,0,0,0,6.85-11.11,68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.65-2a75.58,75.58,0,0,0,71,0c.85.68,1.74,1.36,2.65,2a68.28,68.28,0,0,1-10.85,5.18,86.78,86.78,0,0,0,6.85,11.11,107.84,107.84,0,0,0,32-16.15C129.66,48.24,123.63,25.41,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53S36.18,40.36,42.45,40.36,53.83,46,53.83,53,48.72,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.24,60,73.24,53S78.41,40.36,84.69,40.36,96.07,46,96.07,53,91,65.69,84.69,65.69Z" />
    </svg>
  );
}

function RedditIcon({ className }) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className={className} aria-hidden="true">
      <path d="M17.16,8.74a2.21,2.21,0,0,0-3.66-1.57,11.89,11.89,0,0,0-5.18-1.63l1.1-3.46,3,1a1.64,1.64,0,1,0,1.63-1.63,1.62,1.62,0,0,0-1.55,1.15l-3.26-1.07a.4.4,0,0,0-.49.25L7.49,6.07A11.9,11.9,0,0,0,2.5,7.17,2.21,2.21,0,0,0,1,10.74c0,.08,0,.16,0,.24a4.91,4.91,0,0,0,2.15,3.9c-.06.27-.1.55-.1.83C3,18.06,6.15,20,10,20s7-1.94,7-4.29c0-.28,0-.56-.1-.83A4.91,4.91,0,0,0,19,11c0-.08,0-.16,0-.24A2.22,2.22,0,0,0,17.16,8.74ZM6.67,11.39A1.33,1.33,0,1,1,8,12.72,1.33,1.33,0,0,1,6.67,11.39Zm7.19,3.78c-1.12,1.12-3.23,1.21-3.86,1.21s-2.74-.09-3.86-1.21a.34.34,0,1,1,.48-.48c.91.91,2.69,1,3.38,1s2.47-.09,3.38-1a.34.34,0,1,1,.48.48Zm-.52-2.45A1.33,1.33,0,1,1,14.67,11.39,1.33,1.33,0,0,1,13.34,12.72Z" />
    </svg>
  );
}

// ─── Constants ────────────────────────────────────────────────────────────────

const DATABASE_ID = "nakli_bkp_db";
const COLLECTION_ID = "users";

// ─── Role config ──────────────────────────────────────────────────────────────

function getRoleConfig(role) {
  switch (role) {
    case "super_admin":
      return {
        label: "Super Admin",
        colorClass: "bg-red-500/15 border-red-500/40 text-red-400",
        glowClass: "shadow-[0_0_20px_rgba(239,68,68,0.2)]",
        icon: <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />,
        avatarRing: "ring-red-500/50",
        accentColor: "#ef4444",
      };
    case "moderator":
      return {
        label: "Moderator",
        colorClass: "bg-purple-500/15 border-purple-500/40 text-purple-400",
        glowClass: "shadow-[0_0_20px_rgba(168,85,247,0.2)]",
        icon: <Shield className="h-3 w-3 shrink-0" aria-hidden="true" />,
        avatarRing: "ring-purple-500/50",
        accentColor: "#a855f7",
      };
    case "contributor":
      return {
        label: "Contributor",
        colorClass: "bg-amber-500/15 border-amber-500/40 text-amber-400",
        glowClass: "shadow-[0_0_20px_rgba(245,158,11,0.2)]",
        icon: <Award className="h-3 w-3 shrink-0" aria-hidden="true" />,
        avatarRing: "ring-amber-500/50",
        accentColor: "#f59e0b",
      };
    default:
      return {
        label: "BKP Member",
        colorClass: "bg-zinc-800 border-zinc-700 text-zinc-400",
        glowClass: "",
        icon: <User className="h-3 w-3 shrink-0" aria-hidden="true" />,
        avatarRing: "ring-zinc-700",
        accentColor: "#71717a",
      };
  }
}

// ─── Social Link Button ───────────────────────────────────────────────────────

function SocialButton({ href, icon: Icon, label, activeStyle, inactiveStyle }) {
  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Visit ${label} profile`}
        className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl border flex items-center justify-center transition-all duration-200 group ${activeStyle}`}
      >
        <Icon className="h-4 w-4 sm:h-5 sm:w-5 group-hover:scale-110 transition-transform duration-200" />
      </a>
    );
  }
  return (
    <div
      role="img"
      aria-label={`${label} (not connected)`}
      className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl border flex items-center justify-center cursor-not-allowed ${inactiveStyle}`}
    >
      <Icon className="h-4 w-4 sm:h-5 sm:w-5 opacity-30" />
    </div>
  );
}

// ─── Stat Card ────────────────────────────────────────────────────────────────

function StatCard({ value, label, icon, valueClass }) {
  return (
    <div className="flex-1 min-w-0 p-4 sm:p-5 bg-zinc-900/60 border border-zinc-800 rounded-2xl flex flex-col items-center justify-center gap-1">
      <div className={`text-2xl sm:text-3xl font-black flex items-center gap-1.5 ${valueClass}`}
        style={{ fontFamily: "'Bebas Neue', cursive", letterSpacing: "0.04em" }}>
        {icon}
        {value}
      </div>
      <p className="text-[10px] sm:text-xs text-zinc-500 font-semibold uppercase tracking-widest mt-0.5">
        {label}
      </p>
    </div>
  );
}

// ─── Divider ─────────────────────────────────────────────────────────────────

function Divider() {
  return <div className="w-full h-px bg-zinc-800/80" aria-hidden="true" />;
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function UserProfile() {
  const { username } = useParams();

  const { data: profile, loading, error: fetchError } = useQuery(
    cacheKey("profile", username),
    async () => {
      const response = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [
        Query.equal("username", username.toLowerCase()),
      ]);
      if (response.documents.length === 0) throw new Error("User not found");
      return response.documents[0];
    },
    { ttl: 5 * 60 * 1000, enabled: !!username, deps: [username] }
  );

  const { data: badges } = useQuery(
    cacheKey("user_badges", profile?.user_id),
    async () => {
      if (!profile?.user_id) return [];
      const response = await databases.listDocuments(DATABASE_ID, "concert_proofs", [
        Query.equal("user_id", profile.user_id),
        Query.equal("status", "approved"),
        Query.limit(50),
      ]);
      return response.documents;
    },
    { ttl: 5 * 60 * 1000, enabled: !!profile?.user_id, deps: [profile?.user_id] }
  );

  // ── Loading ──
  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 text-red-500 animate-spin" />
        <p className="text-zinc-500 text-sm" style={{ fontFamily: "'DM Sans', sans-serif" }}>
          Loading profile…
        </p>
      </div>
    );
  }

  // ── Error / Not Found ──
  if (fetchError || !profile) {
    return (
      <div
        className="min-h-[70vh] flex flex-col items-center justify-center gap-5 text-center px-6"
        style={{ fontFamily: "'DM Sans', sans-serif" }}
      >
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/25 text-red-500">
          <ShieldAlert className="h-10 w-10" />
        </div>
        <div className="space-y-2">
          <h1
            className="text-4xl text-red-500"
            style={{ fontFamily: "'Bebas Neue', cursive", letterSpacing: "0.06em" }}
          >
            User Not Found
          </h1>
          <p className="text-zinc-400 max-w-sm text-sm leading-relaxed">
            The user <span className="text-zinc-200 font-semibold">@{username}</span> does not
            exist or hasn't initialized their profile yet.
          </p>
        </div>
        <Link to="/">
          <Button variant="outline" className="border-zinc-700 text-zinc-300 hover:bg-zinc-800 hover:text-white gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Button>
        </Link>
      </div>
    );
  }

  const roleConfig = getRoleConfig(profile.role);

  const formattedJoinDate = profile.join_date
    ? new Date(profile.join_date).toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
    })
    : null;

  const hasSocials =
    profile.instagram_link ||
    profile.twitter_link ||
    profile.discord_link ||
    profile.reddit_link;

  // ── Profile Card ──
  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4 py-12 relative overflow-hidden"
      style={{ fontFamily: "'DM Sans', sans-serif", background: "#0a0a0a" }}
    >
      {/* Background ambient glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 60% 50% at 50% 0%, ${roleConfig.accentColor}12 0%, transparent 70%)`,
        }}
        aria-hidden="true"
      />

      {/* Back button — top left */}
      <div className="w-full max-w-lg mb-4 px-1">
        <Link to="/">
          <Button
            variant="ghost"
            size="sm"
            className="text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800/60 gap-1.5 px-2 -ml-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="text-xs font-medium">Back</span>
          </Button>
        </Link>
      </div>

      <motion.article
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="w-full max-w-lg relative z-10"
        aria-label={`Profile of @${profile.username}`}
      >
        {/* Card */}
        <div className="bg-zinc-950 border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl">

          {/* ── Top accent bar ── */}
          <div
            className="h-1 w-full"
            style={{ background: `linear-gradient(90deg, ${roleConfig.accentColor}, #ef4444aa, transparent)` }}
            aria-hidden="true"
          />

          {/* ── Header section ── */}
          <div className="px-6 sm:px-8 pt-8 pb-6 flex flex-col items-center text-center gap-4">

            {/* Avatar */}
            <div className={`relative ring-2 ${roleConfig.avatarRing} ring-offset-2 ring-offset-zinc-950 rounded-full`}>
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden bg-zinc-800">
                {profile.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={`Avatar of @${profile.username}`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <User className="h-10 w-10 text-zinc-600" aria-hidden="true" />
                  </div>
                )}
              </div>
              {/* Super admin badge overlay */}
              {profile.role === "super_admin" && (
                <div
                  className="absolute -bottom-1 -right-1 bg-red-500 p-1.5 rounded-full border-2 border-zinc-950"
                  aria-label="Super Admin"
                >
                  <ShieldAlert className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                </div>
              )}
            </div>

            {/* Username */}
            <div className="space-y-2">
              <h1
                className="text-4xl sm:text-5xl text-white leading-none"
                style={{ fontFamily: "'Bebas Neue', cursive", letterSpacing: "0.06em" }}
              >
                @{profile.username}
              </h1>

              {/* Role badge */}
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${roleConfig.colorClass} ${roleConfig.glowClass}`}
              >
                {roleConfig.icon}
                {roleConfig.label}
              </span>
            </div>

            {/* Join date */}
            {formattedJoinDate && (
              <p className="text-xs text-zinc-500 flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
                Joined {formattedJoinDate}
              </p>
            )}
          </div>

          <Divider />

          {/* ── Stats ── */}
          <div className="px-6 sm:px-8 py-5 flex gap-3">
            <StatCard
              value={profile.xp ?? 0}
              label="XP Points"
              icon={<Zap className="h-5 w-5 text-red-500" aria-hidden="true" />}
              valueClass="text-red-400"
            />
            <StatCard
              value={profile.streak_days ?? 0}
              label="Day Streak"
              icon={<Flame className="h-5 w-5 text-orange-400" aria-hidden="true" />}
              valueClass="text-orange-400"
            />
          </div>

          {/* ── Bio ── */}
          {profile.bio && (
            <>
              <Divider />
              <div className="px-6 sm:px-8 py-5">
                <blockquote className="text-sm text-zinc-300 leading-relaxed italic border-l-2 border-red-500/50 pl-4">
                  {profile.bio}
                </blockquote>
              </div>
            </>
          )}

          {/* ── Concert Badges ── */}
          {badges?.length > 0 && (
            <>
              <Divider />
              <div className="px-6 sm:px-8 py-5">
                <h2 className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                  <Award className="h-3.5 w-3.5 text-red-500" aria-hidden="true" />
                  Verified Concert Memories
                </h2>
                <div className="flex flex-wrap gap-2">
                  {badges.map((badge) => (
                    <div
                      key={badge.$id}
                      title={`Verified attendee of ${badge.show_name}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-500/8 border border-red-500/20 hover:border-red-500/40 hover:bg-red-500/12 rounded-xl text-red-400 text-xs font-semibold transition-all duration-200 cursor-default max-w-[180px]"
                    >
                      <span
                        className="w-1.5 h-1.5 bg-red-500 rounded-full flex-shrink-0"
                        aria-hidden="true"
                      />
                      <span className="truncate">{badge.show_name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* ── Social Links ── */}
          <Divider />
          <div className="px-6 sm:px-8 py-5">
            <h2 className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-4 text-center">
              Connect
            </h2>
            <div className="flex justify-center gap-3">
              <SocialButton
                href={profile.instagram_link}
                icon={InstagramIcon}
                label="Instagram"
                activeStyle="bg-pink-500/10 border-pink-500/25 text-pink-400 hover:bg-pink-500 hover:text-white hover:border-pink-500"
                inactiveStyle="bg-zinc-900 border-zinc-800 text-zinc-600"
              />
              <SocialButton
                href={profile.twitter_link}
                icon={TwitterIcon}
                label="Twitter / X"
                activeStyle="bg-sky-500/10 border-sky-500/25 text-sky-400 hover:bg-sky-500 hover:text-white hover:border-sky-500"
                inactiveStyle="bg-zinc-900 border-zinc-800 text-zinc-600"
              />
              <SocialButton
                href={profile.discord_link}
                icon={DiscordIcon}
                label="Discord"
                activeStyle="bg-indigo-500/10 border-indigo-500/25 text-indigo-400 hover:bg-indigo-500 hover:text-white hover:border-indigo-500"
                inactiveStyle="bg-zinc-900 border-zinc-800 text-zinc-600"
              />
              <SocialButton
                href={profile.reddit_link}
                icon={RedditIcon}
                label="Reddit"
                activeStyle="bg-orange-500/10 border-orange-500/25 text-orange-400 hover:bg-orange-500 hover:text-white hover:border-orange-500"
                inactiveStyle="bg-zinc-900 border-zinc-800 text-zinc-600"
              />
            </div>
            {!hasSocials && (
              <p className="text-center text-xs text-zinc-600 mt-3">No socials connected yet.</p>
            )}
          </div>

          {/* ── Bottom accent ── */}
          <div
            className="h-px w-full"
            style={{ background: `linear-gradient(90deg, transparent, ${roleConfig.accentColor}30, transparent)` }}
            aria-hidden="true"
          />
        </div>
      </motion.article>
    </div>
  );
}