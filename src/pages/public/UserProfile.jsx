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
  ArrowLeft 
} from "lucide-react";

// Custom SVG components for brand/social icons
function InstagramIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={props.className}>
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function TwitterIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={props.className}>
      <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
    </svg>
  );
}

function DiscordIcon(props) {
  return (
    <svg viewBox="0 0 127.14 96.36" fill="currentColor" className={props.className}>
      <path d="M107.7,8.07A105.15,105.15,0,0,0,77.26,0a77.19,77.19,0,0,0-3.3,6.83A96.67,96.67,0,0,0,53.22,6.83,77.19,77.19,0,0,0,49.88,0,105.15,105.15,0,0,0,19.44,8.07C3.66,31.58-1.95,54.65,1,77.53a107.84,107.84,0,0,0,32,16.15,86.39,86.39,0,0,0,6.85-11.11,68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.65-2a75.58,75.58,0,0,0,71,0c.85.68,1.74,1.36,2.65,2a68.28,68.28,0,0,1-10.85,5.18,86.78,86.78,0,0,0,6.85,11.11,107.84,107.84,0,0,0,32-16.15C129.66,48.24,123.63,25.41,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53S36.18,40.36,42.45,40.36,53.83,46,53.83,53,48.72,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.24,60,73.24,53S78.41,40.36,84.69,40.36,96.07,46,96.07,53,91,65.69,84.69,65.69Z"/>
    </svg>
  );
}

function RedditIcon(props) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className={props.className}>
      <path d="M17.16,8.74a2.21,2.21,0,0,0-3.66-1.57,11.89,11.89,0,0,0-5.18-1.63l1.1-3.46,3,1a1.64,1.64,0,1,0,1.63-1.63,1.62,1.62,0,0,0-1.55,1.15l-3.26-1.07a.4.4,0,0,0-.49.25L7.49,6.07A11.9,11.9,0,0,0,2.5,7.17,2.21,2.21,0,0,0,1,10.74c0,.08,0,.16,0,.24a4.91,4.91,0,0,0,2.15,3.9c-.06.27-.1.55-.1.83C3,18.06,6.15,20,10,20s7-1.94,7-4.29c0-.28,0-.56-.1-.83A4.91,4.91,0,0,0,19,11c0-.08,0-.16,0-.24A2.22,2.22,0,0,0,17.16,8.74ZM6.67,11.39A1.33,1.33,0,1,1,8,12.72,1.33,1.33,0,0,1,6.67,11.39Zm7.19,3.78c-1.12,1.12-3.23,1.21-3.86,1.21s-2.74-.09-3.86-1.21a.34.34,0,1,1,.48-.48c.91.91,2.69,1,3.38,1s2.47-.09,3.38-1a.34.34,0,1,1,.48.48Zm-.52-2.45A1.33,1.33,0,1,1,14.67,11.39,1.33,1.33,0,0,1,13.34,12.72Z" />
    </svg>
  );
}

const DATABASE_ID = "nakli_bkp_db";
const COLLECTION_ID = "users";

export function UserProfile() {
  const { username } = useParams();

  // Cache per-username — distinct entries for different profiles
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

  const error = fetchError ?? "";

  // Fetch approved concert proofs (badges)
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

  if (loading) {
    return (
      <div className="min-h-[70vh] flex justify-center items-center">
        <Loader2 className="h-8 w-8 text-primary animate-spin" />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center space-y-4 text-center px-4">
        <div className="p-4 rounded-full bg-red-500/10 border border-red-500/30 text-red-500">
          <ShieldAlert className="h-12 w-12" />
        </div>
        <h1 className="text-3xl font-black font-heading text-destructive">User Not Found</h1>
        <p className="text-muted-foreground max-w-md">
          The user <strong>@{username}</strong> does not exist or has not initialized their profile yet.
        </p>
        <Link to="/">
          <Button variant="outline" className="mt-4">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Home
          </Button>
        </Link>
      </div>
    );
  }

  const getRoleBadge = (role) => {
    switch (role) {
      case "super_admin":
        return {
          label: "Super Admin",
          class: "bg-red-500/10 border-red-500/30 text-red-400 shadow-[0_0_15px_rgba(239,68,68,0.15)]",
          icon: <ShieldAlert className="h-3 w-3 mr-1 shrink-0" />,
        };
      case "moderator":
        return {
          label: "Moderator",
          class: "bg-purple-500/10 border-purple-500/30 text-purple-400 shadow-[0_0_15px_rgba(168,85,247,0.15)]",
          icon: <Shield className="h-3 w-3 mr-1 shrink-0" />,
        };
      case "contributor":
        return {
          label: "Contributor",
          class: "bg-amber-500/10 border-amber-500/30 text-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.15)]",
          icon: <Award className="h-3 w-3 mr-1 shrink-0" />,
        };
      default:
        return {
          label: "BKP Member",
          class: "bg-muted border-border text-muted-foreground",
          icon: <User className="h-3 w-3 mr-1 shrink-0" />,
        };
    }
  };

  const badgeConfig = getRoleBadge(profile.role);
  const formattedJoinDate = profile.join_date 
    ? new Date(profile.join_date).toLocaleDateString(undefined, { year: "numeric", month: "long" })
    : "Unknown Date";

  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Glow Effects */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-primary/5 blur-[120px] rounded-full pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-lg bg-card border border-border rounded-3xl p-8 shadow-2xl relative z-10 overflow-hidden"
      >
        {/* Glow border line on top */}
        <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-primary to-amber-500" />

        <div className="flex flex-col items-center text-center space-y-6">
          {/* Avatar Area */}
          <div className="relative">
            <div className="w-32 h-32 rounded-full overflow-hidden border-2 border-primary/30 p-1 bg-background/50">
              {profile.avatar_url ? (
                <img src={profile.avatar_url} alt={profile.username} className="w-full h-full object-cover rounded-full" />
              ) : (
                <div className="w-full h-full rounded-full bg-muted flex items-center justify-center">
                  <User className="h-12 w-12 text-muted-foreground" />
                </div>
              )}
            </div>
            {profile.role === "super_admin" && (
              <div className="absolute -bottom-1 -right-1 bg-red-500 text-white p-1.5 rounded-full shadow border-2 border-card">
                <ShieldAlert className="h-4 w-4" />
              </div>
            )}
          </div>

          {/* User Names & Badges */}
          <div className="space-y-2">
            <h2 className="text-3xl font-black font-heading tracking-wide">@{profile.username}</h2>
            <div className="flex items-center justify-center gap-2">
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badgeConfig.class}`}>
                {badgeConfig.icon}
                {badgeConfig.label}
              </span>
            </div>
          </div>

          {/* Date Joined */}
          <p className="text-xs text-muted-foreground flex items-center gap-1.5 justify-center">
            <Calendar className="h-3.5 w-3.5" /> Joined {formattedJoinDate}
          </p>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 gap-4 w-full pt-2">
            <div className="p-4 bg-muted/20 border border-border rounded-2xl flex flex-col items-center justify-center">
              <span className="text-2xl font-black text-primary">{profile.xp || 0}</span>
              <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider mt-1">XP Points</span>
            </div>
            <div className="p-4 bg-muted/20 border border-border rounded-2xl flex flex-col items-center justify-center">
              <span className="text-2xl font-black text-orange-500 flex items-center gap-1">
                <span>🔥</span>
                <span>{profile.streak_days || 0}</span>
              </span>
              <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider mt-1">Day Streak</span>
            </div>
          </div>

          {/* Biography */}
          {profile.bio ? (
            <p className="text-sm text-foreground/80 bg-muted/30 border border-border/50 rounded-2xl p-4 w-full leading-relaxed italic">
              "{profile.bio}"
            </p>
          ) : (
            <p className="text-sm text-muted-foreground italic">No biography provided.</p>
          )}

          {/* Concert Badges section */}
          {badges && badges.length > 0 && (
            <div className="w-full pt-4 border-t border-border/50 text-center">
              <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3 flex items-center justify-center gap-1.5">
                <Award className="h-4 w-4 text-primary animate-pulse" /> Verified Concert Memories
              </h3>
              <div className="flex flex-wrap justify-center gap-2.5">
                {badges.map((badge) => (
                  <div
                    key={badge.$id}
                    className="relative px-3.5 py-1.5 bg-gradient-to-r from-primary/10 to-amber-500/10 border border-primary/20 hover:border-primary/40 hover:shadow-[0_0_15px_rgba(245,158,11,0.2)] text-primary text-xs font-black rounded-xl transition-all duration-300 flex items-center gap-1.5"
                    title={`Verified attendee of ${badge.show_name}`}
                  >
                    <span className="w-1.5 h-1.5 bg-primary rounded-full animate-ping shrink-0" />
                    <span className="truncate max-w-[150px]">{badge.show_name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Social icons Grid */}
          <div className="w-full pt-4 border-t border-border/50">
            <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-4">Connect With User</h3>
            
            <div className="flex justify-center gap-4">
              {profile.instagram_link ? (
                <a
                  href={profile.instagram_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-12 h-12 rounded-xl bg-pink-500/10 border border-pink-500/20 text-pink-500 hover:bg-pink-500 hover:text-white transition-all flex items-center justify-center group"
                  title="Instagram"
                >
                  <InstagramIcon className="h-5 w-5 group-hover:scale-110 transition-transform" />
                </a>
              ) : (
                <div className="w-12 h-12 rounded-xl bg-muted/40 border border-border/20 text-muted-foreground/30 flex items-center justify-center cursor-not-allowed" title="Instagram (Not connected)">
                  <InstagramIcon className="h-5 w-5" />
                </div>
              )}

              {profile.twitter_link ? (
                <a
                  href={profile.twitter_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-12 h-12 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-400 hover:bg-sky-500 hover:text-white transition-all flex items-center justify-center group"
                  title="Twitter / X"
                >
                  <TwitterIcon className="h-5 w-5 group-hover:scale-110 transition-transform" />
                </a>
              ) : (
                <div className="w-12 h-12 rounded-xl bg-muted/40 border border-border/20 text-muted-foreground/30 flex items-center justify-center cursor-not-allowed" title="Twitter / X (Not connected)">
                  <TwitterIcon className="h-5 w-5" />
                </div>
              )}

              {profile.discord_link ? (
                <a
                  href={profile.discord_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 hover:bg-indigo-500 hover:text-white transition-all flex items-center justify-center group"
                  title="Discord"
                >
                  <DiscordIcon className="h-5 w-5 group-hover:scale-110 transition-transform" />
                </a>
              ) : (
                <div className="w-12 h-12 rounded-xl bg-muted/40 border border-border/20 text-muted-foreground/30 flex items-center justify-center cursor-not-allowed" title="Discord (Not connected)">
                  <DiscordIcon className="h-5 w-5" />
                </div>
              )}

              {profile.reddit_link ? (
                <a
                  href={profile.reddit_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-12 h-12 rounded-xl bg-orange-500/10 border border-orange-500/20 text-orange-500 hover:bg-orange-500 hover:text-white transition-all flex items-center justify-center group"
                  title="Reddit"
                >
                  <RedditIcon className="h-5 w-5 group-hover:scale-110 transition-transform" />
                </a>
              ) : (
                <div className="w-12 h-12 rounded-xl bg-muted/40 border border-border/20 text-muted-foreground/30 flex items-center justify-center cursor-not-allowed" title="Reddit (Not connected)">
                  <RedditIcon className="h-5 w-5" />
                </div>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
