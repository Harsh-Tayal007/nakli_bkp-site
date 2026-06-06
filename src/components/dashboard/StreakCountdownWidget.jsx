import { useEffect, useState } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { Flame, Clock, Shield } from "lucide-react";
import { motion } from "framer-motion";

export function StreakCountdownWidget() {
  const { profile } = useAuthStore();
  const [timeLeft, setTimeLeft] = useState("");

  useEffect(() => {
    const calculateTimeLeft = () => {
      const now = new Date();
      const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      const diff = endOfDay - now;

      if (diff <= 0) {
        return "00h 00m 00s";
      }

      const h = Math.floor(diff / 3600000).toString().padStart(2, "0");
      const m = Math.floor((diff % 3600000) / 60000).toString().padStart(2, "0");
      const s = Math.floor((diff % 60000) / 1000).toString().padStart(2, "0");

      return `${h}h ${m}m ${s}s`;
    };

    setTimeLeft(calculateTimeLeft());
    const interval = setInterval(() => {
      setTimeLeft(calculateTimeLeft());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  if (!profile) return null;

  const streakDays = profile.streak_days || 0;
  const freezeCount = profile.streak_freeze_count || 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="relative overflow-hidden rounded-2xl border border-orange-500/20 bg-gradient-to-r from-orange-500/[0.04] to-transparent p-5 md:p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Left Side: Streak & Flame */}
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-orange-500/10 border border-orange-500/25 flex items-center justify-center text-orange-500 shrink-0 shadow-lg shadow-orange-500/5 animate-pulse">
            <Flame className="w-6 h-6 fill-current" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-heading font-black text-xl text-white">{streakDays} Day Streak</span>
              <span className="bg-orange-500/10 text-orange-500 text-[9px] font-black px-1.5 py-0.5 rounded font-mono uppercase tracking-wider">
                Active
              </span>
            </div>
            <p className="text-xs text-white/40 leading-relaxed mt-0.5">
              Keep checking in daily to maintain your community status.
            </p>
          </div>
        </div>

        {/* Right Side: Resets/Freeze Countdown */}
        <div className="flex items-center gap-4">
          <div className="flex flex-col text-left sm:text-right">
            <div className="flex items-center sm:justify-end gap-1.5 text-white/60 text-xs font-semibold">
              <Clock className="w-3.5 h-3.5 text-orange-400" />
              <span>Resets in:</span>
            </div>
            <span className="font-mono text-sm font-black text-[#f97316] mt-0.5">{timeLeft}</span>
          </div>

          <div className="w-px h-8 bg-white/10 hidden sm:block" />

          {/* Freeze indicator */}
          <div className="flex items-center gap-2 bg-white/[0.02] border border-white/5 rounded-xl px-3 py-2 shrink-0">
            <Shield className="w-4 h-4 text-blue-400" />
            <div className="text-left">
              <p className="text-[9px] font-mono uppercase tracking-widest text-white/35">Freezes</p>
              <p className="text-xs font-black text-white">{freezeCount}</p>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
