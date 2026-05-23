import { Link } from "react-router-dom";
import { Query } from "appwrite";
import { databases } from "@/lib/appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey } from "@/lib/queryCache";
import { PageSpinner } from "@/components/ui/PageSpinner";
import { getRank } from "@/lib/xp";
import { motion } from "framer-motion";
import { Trophy, Medal, Award } from "lucide-react";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLLECTION_USERS = import.meta.env.VITE_APPWRITE_COLLECTION_USERS || "users";

export function Leaderboard() {
  // 2-min TTL: leaderboard changes more often than static content
  const { data, loading, error } = useQuery(
    cacheKey("leaderboard", "users"),
    async () => {
      const response = await databases.listDocuments(
        DATABASE_ID,
        COLLECTION_USERS,
        [Query.orderDesc("xp"), Query.limit(100)]
      );
      return response.documents;
    },
    { ttl: 2 * 60 * 1000 }
  );

  const users = data ?? [];

  if (loading) return <PageSpinner />;

  if (error) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <p className="text-red-500 font-bold">{error}</p>
      </div>
    );
  }

  const top3 = users.slice(0, 3);
  const rest = users.slice(3);

  const renderPodiumAvatar = (user, place) => {
    if (!user) return null;
    const rank = getRank(user.xp || 0);
    const placeStyles = {
      1: "w-24 h-24 border-yellow-400 ring-yellow-400/50",
      2: "w-20 h-20 border-slate-300 ring-slate-300/50",
      3: "w-16 h-16 border-amber-700 ring-amber-700/50",
    };

    return (
      <motion.div 
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: place * 0.1, type: "spring" }}
        className="flex flex-col items-center gap-2"
      >
        <div className="relative">
          <Link to={`/profile/${user.username}`}>
            <div className={`rounded-full overflow-hidden border-4 ring-4 transition-transform hover:scale-105 ${placeStyles[place]}`}>
              {user.avatar_url ? (
                <img src={user.avatar_url} alt={user.username} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-primary/20 text-primary flex items-center justify-center font-black text-2xl">
                  {user.name?.charAt(0).toUpperCase()}
                </div>
              )}
            </div>
          </Link>
          <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-background border border-border rounded-full p-1.5 shadow-xl">
            {place === 1 && <Trophy className="h-5 w-5 text-yellow-400" />}
            {place === 2 && <Medal className="h-4 w-4 text-slate-300" />}
            {place === 3 && <Award className="h-4 w-4 text-amber-700" />}
          </div>
        </div>
        <div className="text-center mt-3">
          <Link to={`/profile/${user.username}`} className="font-bold hover:text-primary transition-colors">
            {user.username || user.name}
          </Link>
          <p className="text-xs text-muted-foreground font-medium flex items-center justify-center gap-1 mt-0.5">
            <span style={{ color: rank.color }}>{rank.label}</span> • {user.xp || 0} XP
          </p>
        </div>
      </motion.div>
    );
  };

  return (
    <div className="max-w-4xl mx-auto py-12 px-4 space-y-12">
      <div className="text-center space-y-3">
        <h1 className="text-4xl md:text-5xl font-heading font-black tracking-tight uppercase">
          BKP <span className="text-primary">Leaderboard</span>
        </h1>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          The most active and dedicated members of the BKP community. Earn XP by logging in daily, playing quizzes, and contributing!
        </p>
      </div>

      {/* Podium */}
      <div className="flex items-end justify-center gap-4 md:gap-8 pt-8 pb-12 border-b border-border">
        {/* 2nd Place */}
        <div className="pb-4">{renderPodiumAvatar(top3[1], 2)}</div>
        {/* 1st Place */}
        <div className="pb-12">{renderPodiumAvatar(top3[0], 1)}</div>
        {/* 3rd Place */}
        <div>{renderPodiumAvatar(top3[2], 3)}</div>
      </div>

      {/* List */}
      <div className="space-y-3">
        {rest.map((user, idx) => {
          const rank = getRank(user.xp || 0);
          const pos = idx + 4;
          return (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + (idx * 0.05) }}
              key={user.$id}
              className="flex items-center justify-between p-4 bg-card border border-border rounded-xl hover:border-primary/50 transition-colors group"
            >
              <div className="flex items-center gap-4">
                <div className="w-8 text-center font-bold text-muted-foreground group-hover:text-foreground">
                  #{pos}
                </div>
                <Link to={`/profile/${user.username}`}>
                  <div className="w-10 h-10 rounded-full overflow-hidden border border-border shrink-0">
                    {user.avatar_url ? (
                      <img src={user.avatar_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-primary/20 text-primary flex items-center justify-center font-bold">
                        {user.name?.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                </Link>
                <div>
                  <Link to={`/profile/${user.username}`} className="font-bold text-sm md:text-base hover:text-primary transition-colors">
                    {user.username || user.name}
                  </Link>
                  <div className="text-xs text-muted-foreground" style={{ color: rank.color }}>
                    {rank.label}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="font-bold text-lg">{user.xp || 0} <span className="text-xs text-muted-foreground uppercase font-normal tracking-widest">XP</span></div>
                {user.streak_days > 1 && (
                  <div className="text-xs text-orange-500 font-medium">🔥 {user.streak_days} days</div>
                )}
              </div>
            </motion.div>
          );
        })}

        {users.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            No users found on the leaderboard.
          </div>
        )}
      </div>
    </div>
  );
}
