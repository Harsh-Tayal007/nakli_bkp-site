import { useState, useEffect } from "react";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { PageSpinner } from "@/components/ui/PageSpinner";
import { useToast } from "@/context/ToastContext";
import { getRank } from "@/lib/xp";
import { Search, Trophy, Users, Flame, Star } from "lucide-react";
import { motion } from "framer-motion";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLLECTION_USERS = import.meta.env.VITE_APPWRITE_COLLECTION_USERS || "users";

/* ── Rank pill — always readable regardless of rank color ── */
function RankPill({ label, color }) {
  return (
    <span
      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap"
      style={{
        color: color ?? "#a1a1aa",
        borderColor: `${color ?? "#a1a1aa"}40`,
        backgroundColor: `${color ?? "#a1a1aa"}18`,
      }}
    >
      {label}
    </span>
  );
}

/* ── SVG Podium ladder ── */
function PodiumLadder({ top3 }) {
  const [gold, silver, bronze] = top3;

  /*
   * Layout approach:
   *   - All three avatars sit at the SAME y baseline (avatarY = 100)
   *   - Steps start at stepY = 200 for all three, with different heights going downward
   *   - Name + XP labels are INSIDE their step block, near the top of the step
   *   - viewBox is tall enough (360) to contain everything
   *
   *   Silver  cx=110  avatar r=26  step: y=200 h=140  name y=224  xp y=240  num y=310
   *   Gold    cx=260  avatar r=30  step: y=200 h=160  name y=224  xp y=240  num y=326
   *   Bronze  cx=410  avatar r=24  step: y=200 h=120  name y=224  xp y=240  num y=290
   */

  const AV = 100; // avatar centre Y (all three share this)
  const SY = 190; // step top Y

  return (
    <svg
      viewBox="0 0 520 360"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full max-w-lg mx-auto"
      aria-label="Top 3 podium"
    >
      <defs>
        <linearGradient id="podGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#facc15" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#facc15" stopOpacity="0.05" />
        </linearGradient>
        <linearGradient id="podSilver" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.05" />
        </linearGradient>
        <linearGradient id="podBronze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f97316" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#f97316" stopOpacity="0.05" />
        </linearGradient>
        <clipPath id="cgold">   <circle cx="260" cy={AV} r="30" /></clipPath>
        <clipPath id="csilver"> <circle cx="110" cy={AV} r="26" /></clipPath>
        <clipPath id="cbronze"> <circle cx="410" cy={AV} r="24" /></clipPath>
      </defs>

      {/* ── Step blocks ──
          Silver  left:   top=SY        bottom=360  (170px)
          Gold    center: top=SY-30     bottom=360  (200px) — tallest
          Bronze  right:  top=SY+20     bottom=360  (150px)
      */}
      <rect x="15" y={SY} width="160" height={360 - SY} rx="10" fill="url(#podSilver)" stroke="#94a3b8" strokeOpacity="0.3" strokeWidth="1" />
      <rect x="180" y={SY - 30} width="160" height={360 - SY + 30} rx="10" fill="url(#podGold)" stroke="#facc15" strokeOpacity="0.45" strokeWidth="1.5" />
      <rect x="345" y={SY + 20} width="160" height={360 - SY - 20} rx="10" fill="url(#podBronze)" stroke="#f97316" strokeOpacity="0.3" strokeWidth="1" />

      {/* ── Dashed connector: avatar bottom → step top ── */}
      <line x1="110" y1={SY} x2="110" y2={AV + 26} stroke="#94a3b8" strokeOpacity="0.25" strokeWidth="1" strokeDasharray="3 3" />
      <line x1="260" y1={SY - 30} x2="260" y2={AV + 30} stroke="#facc15" strokeOpacity="0.25" strokeWidth="1" strokeDasharray="3 3" />
      <line x1="410" y1={SY + 20} x2="410" y2={AV + 24} stroke="#f97316" strokeOpacity="0.25" strokeWidth="1" strokeDasharray="3 3" />

      {/* ── Name + XP labels inside steps ── */}
      {/* Silver */}
      <text x="95" y={SY + 22} textAnchor="middle" fontSize="11" fontWeight="700" fill="#94a3b8">🥈 {silver?.username || silver?.name}</text>
      <text x="95" y={SY + 38} textAnchor="middle" fontSize="10" fill="#71717a">{(silver?.xp || 0).toLocaleString()} XP</text>
      {/* Gold */}
      <text x="260" y={SY - 8} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#facc15">👑 {gold?.username || gold?.name}</text>
      <text x="260" y={SY + 9} textAnchor="middle" fontSize="10" fill="#71717a">{(gold?.xp || 0).toLocaleString()} XP</text>
      {/* Bronze */}
      <text x="425" y={SY + 42} textAnchor="middle" fontSize="11" fontWeight="700" fill="#f97316">🥉 {bronze?.username || bronze?.name}</text>
      <text x="425" y={SY + 58} textAnchor="middle" fontSize="10" fill="#71717a">{(bronze?.xp || 0).toLocaleString()} XP</text>

      {/* ── Big position numbers at the bottom of each step ── */}
      <text x="95" y="330" textAnchor="middle" fontSize="28" fontWeight="800" fill="#94a3b8" opacity="0.4">2</text>
      <text x="260" y="340" textAnchor="middle" fontSize="28" fontWeight="800" fill="#facc15" opacity="0.5">1</text>
      <text x="425" y="320" textAnchor="middle" fontSize="28" fontWeight="800" fill="#f97316" opacity="0.4">3</text>

      {/* ── Silver avatar ── */}
      <circle cx="110" cy={AV} r="28" fill="#111" stroke="#94a3b8" strokeWidth="2" />
      {silver?.avatar_url
        ? <image href={silver.avatar_url} x="84" y={AV - 26} width="52" height="52" clipPath="url(#csilver)" preserveAspectRatio="xMidYMid slice" />
        : <text x="110" y={AV} textAnchor="middle" dominantBaseline="central" fontSize="18" fontWeight="700" fill="#fff">{silver?.name?.charAt(0)?.toUpperCase()}</text>
      }

      {/* ── Gold avatar ── */}
      <text x="260" y={AV - 42} textAnchor="middle" fontSize="15">👑</text>
      <circle cx="260" cy={AV} r="32" fill="#111" stroke="#facc15" strokeWidth="2.5" />
      {gold?.avatar_url
        ? <image href={gold.avatar_url} x="230" y={AV - 30} width="60" height="60" clipPath="url(#cgold)" preserveAspectRatio="xMidYMid slice" />
        : <text x="260" y={AV} textAnchor="middle" dominantBaseline="central" fontSize="22" fontWeight="700" fill="#fff">{gold?.name?.charAt(0)?.toUpperCase()}</text>
      }

      {/* ── Bronze avatar ── */}
      <circle cx="410" cy={AV} r="26" fill="#111" stroke="#f97316" strokeWidth="2" />
      {bronze?.avatar_url
        ? <image href={bronze.avatar_url} x="386" y={AV - 24} width="48" height="48" clipPath="url(#cbronze)" preserveAspectRatio="xMidYMid slice" />
        : <text x="410" y={AV} textAnchor="middle" dominantBaseline="central" fontSize="16" fontWeight="700" fill="#fff">{bronze?.name?.charAt(0)?.toUpperCase()}</text>
      }
    </svg>
  );
}

export function AdminLeaderboard() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const { showError } = useToast();

  useEffect(() => {
    (async () => {
      try {
        const res = await databases.listDocuments(DATABASE_ID, COLLECTION_USERS, [
          Query.orderDesc("xp"),
          Query.limit(100),
        ]);
        setUsers(res.documents);
      } catch {
        showError("Failed to load leaderboard.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = users.filter(u =>
    [u.name, u.username, u.email].some(v =>
      v?.toLowerCase().includes(search.toLowerCase())
    )
  );

  const top3 = users.slice(0, 3);
  const totalXp = users.reduce((s, u) => s + (u.xp || 0), 0);
  const avgXp = users.length ? Math.round(totalXp / users.length) : 0;
  const activeUsers = users.filter(u => (u.streak_days || 0) > 0).length;

  if (loading) return <PageSpinner />;

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-10">

      {/* ── Header ── */}
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-primary" />
          <span className="text-xs font-bold text-primary uppercase tracking-widest">Admin</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight">Leaderboard</h1>
        <p className="text-sm text-muted-foreground">Top 100 users ranked by XP.</p>
      </div>

      {/* ── Stats row ── */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { icon: Users, label: "Total users", value: users.length },
          { icon: Star, label: "Average XP", value: avgXp.toLocaleString() },
          { icon: Flame, label: "On a streak", value: activeUsers },
        ].map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex flex-col gap-2 p-4 rounded-2xl border border-border/50 bg-card">
            <div className="flex items-center gap-1.5">
              <Icon className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</span>
            </div>
            <p className="text-2xl font-bold tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      {/* ── SVG Podium ── */}
      {!search && top3.length === 3 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="rounded-2xl border border-border/50 bg-card px-4 pt-5 pb-3"
        >
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground text-center mb-2">
            Top Performers
          </p>
          <PodiumLadder top3={top3} />
        </motion.div>
      )}

      {/* ── Table ── */}
      <div className="rounded-2xl border border-border/60 bg-card overflow-hidden">
        {/* Search bar */}
        <div className="px-4 py-3 border-b border-border/50">
          <div className="relative max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search users…"
              className="w-full pl-9 pr-3 h-8 rounded-lg border border-border/60 bg-background text-sm outline-none focus:border-primary transition-colors placeholder:text-muted-foreground/50"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="w-12 h-12 rounded-xl bg-muted/50 border border-border/50 flex items-center justify-center">
              <Search className="h-5 w-5 text-muted-foreground/40" />
            </div>
            <p className="text-sm text-muted-foreground">
              No users match <span className="font-semibold">"{search}"</span>
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-border/50 bg-muted/20">
                  {["#", "User", "Rank", "Streak", "XP"].map((h, i) => (
                    <th
                      key={h}
                      className={`px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70
                        ${i === 0 ? "w-14 pl-5" : ""}
                        ${i >= 3 ? "text-right" : ""}
                        ${i === 4 ? "pr-5" : ""}`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((user, idx) => {
                  const rankObj = getRank(user.xp || 0);
                  const isTop = idx < 3 && !search;
                  const medals = ["🥇", "🥈", "🥉"];

                  return (
                    <motion.tr
                      key={user.$id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: Math.min(idx * 0.015, 0.25) }}
                      className="border-b border-border/30 last:border-0 hover:bg-muted/20 transition-colors"
                    >
                      {/* Position */}
                      <td className="pl-5 py-3.5 w-14">
                        {isTop
                          ? <span className="text-lg leading-none">{medals[idx]}</span>
                          : <span className="text-xs font-bold text-muted-foreground/50 tabular-nums">#{idx + 1}</span>
                        }
                      </td>

                      {/* User */}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full border border-border/50 overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                            {user.avatar_url
                              ? <img src={user.avatar_url} alt="" className="w-full h-full object-cover" />
                              : <span className="text-sm font-bold text-primary">{user.name?.charAt(0)?.toUpperCase()}</span>
                            }
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-sm truncate">{user.username || user.name}</p>
                            <p className="text-[10px] text-muted-foreground truncate">{user.email}</p>
                          </div>
                        </div>
                      </td>

                      {/* Rank */}
                      <td className="px-4 py-3.5">
                        <RankPill label={user.rank || rankObj.label} color={rankObj.color} />
                      </td>

                      {/* Streak */}
                      <td className="px-4 py-3.5 text-right">
                        {(user.streak_days || 0) > 0 ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-orange-400">
                            <Flame className="h-3 w-3" />
                            {user.streak_days}d
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground/30">-</span>
                        )}
                      </td>

                      {/* XP */}
                      <td className="pr-5 px-4 py-3.5 text-right">
                        <span className="text-sm font-bold tabular-nums">{(user.xp || 0).toLocaleString()}</span>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-center text-xs text-muted-foreground">
        Showing {filtered.length} of {users.length} users
      </p>
    </div>
  );
}