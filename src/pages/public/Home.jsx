import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { databases } from "@/lib/appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey } from "@/lib/queryCache";
import { useAuthStore } from "@/store/useAuthStore";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  ArrowRight, ChevronRight, Shield, Award, Users, Zap,
  ImageIcon, Loader2, LayoutDashboard, LogIn, Database,
  MessageSquare, Trophy, CheckSquare, Flame
} from "lucide-react";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const PROOFS_COLL = import.meta.env.VITE_APPWRITE_COLLECTION_PROOFS || "proofs";

/* ─── Config ─────────────────────────────────────────────────── */
const DEFAULT_CONFIG = {
  hero: {
    badge: "Archiving Community Truth",
    heading: "WELCOME TO",
    subheading: "Showcasing milestones, achievements, charity work, and verified facts. Built by the fans, for the culture.",
    ctaPrimary: { text: "Explore Archive", href: "/archive" },
    ctaSecondary: { text: "Take the Quiz", href: "/quiz" },
  },
  stats: [
    { id: "s1", value: "500+", label: "Verified Milestones", icon: "shield" },
    { id: "s2", value: "50M+", label: "Streams Tracked", icon: "award" },
    { id: "s3", value: "10k+", label: "Community Members", icon: "users" },
  ],
  sections: { hero: true, stats: true, featured: true, quiz_cta: true },
};

function loadConfig() {
  try {
    const raw = localStorage.getItem("hb_homepage_config");
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return DEFAULT_CONFIG;
}

/* ─── Icons & palette ─────────────────────────────────────────── */
function StatIcon({ name, className }) {
  if (name === "shield") return <Shield className={className} />;
  if (name === "award") return <Award className={className} />;
  if (name === "users") return <Users className={className} />;
  if (name === "zap") return <Zap className={className} />;
  return <Shield className={className} />;
}

const STAT_COLORS = ["text-primary", "text-amber-400", "text-sky-400", "text-emerald-400"];
const STAT_BG = ["bg-primary/10", "bg-amber-400/10", "bg-sky-400/10", "bg-emerald-400/10"];

/* ─── Feature pills for "what's inside" strip ───────────────── */
const FEATURES = [
  { icon: Database, label: "Verified Collection" },
  { icon: Trophy, label: "Leaderboard" },
  { icon: CheckSquare, label: "BKP Quiz" },
  { icon: MessageSquare, label: "Fan Wall" },
  { icon: ImageIcon, label: "Fan Gallery" },
  { icon: Users, label: "Community" },
];

/* ─── Animation variants ──────────────────────────────────────── */
const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.08 } } };
const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" } },
};
const fadeIn = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.4 } },
};

/* ═══════════════════════════════════════════════════════════════ */
export function Home() {
  const [cfg, setCfg] = useState(loadConfig);
  const { user, profile } = useAuthStore();

  const { data: dbCfg } = useQuery(
    cacheKey("home", "config"),
    async () => {
      try {
        const doc = await databases.getDocument(DATABASE_ID, "homepage_config", "settings");
        if (doc && doc.config) {
          const parsed = JSON.parse(doc.config);
          return {
            hero: {
              ...DEFAULT_CONFIG.hero,
              ...parsed.hero,
              ctaPrimary: { ...DEFAULT_CONFIG.hero.ctaPrimary, ...parsed.hero?.ctaPrimary },
              ctaSecondary: { ...DEFAULT_CONFIG.hero.ctaSecondary, ...parsed.hero?.ctaSecondary }
            },
            stats: parsed.stats ?? DEFAULT_CONFIG.stats,
            sections: { ...DEFAULT_CONFIG.sections, ...parsed.sections },
          };
        }
      } catch (e) {
        console.error("Error loading homepage config from database:", e);
      }
      return null;
    },
    { ttl: 5 * 60 * 1000 }
  );

  useEffect(() => {
    if (dbCfg) {
      setCfg(dbCfg);
    }
  }, [dbCfg]);

  useEffect(() => {
    const onStorage = () => setCfg(loadConfig());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const { data: proofsRaw, loading: loadingProofs } = useQuery(
    cacheKey("home", "proofs"),
    async () => {
      const res = await databases.listDocuments(DATABASE_ID, PROOFS_COLL);
      return res.documents.filter(p => !p.status || p.status === "published").slice(0, 3);
    },
    { ttl: 5 * 60 * 1000 }
  );

  const proofs = proofsRaw ?? [];
  const { hero, stats, sections } = cfg;

  return (
    <div className="flex flex-col gap-0">

      {/* ══ HERO ══════════════════════════════════════════════════ */}
      {sections.hero !== false && (
        <section className="relative min-h-[80vh] flex items-center justify-center overflow-hidden py-16">
          {/* Subtle ambient glow */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/10 blur-[120px] rounded-full pointer-events-none" />
          <div className="absolute top-0 right-1/4 w-[300px] h-[300px] bg-amber-500/6 blur-[80px] rounded-full pointer-events-none" />

          <div className="relative z-10 w-full max-w-3xl mx-auto px-6 text-center">
            <motion.div variants={stagger} initial="hidden" animate="show" className="flex flex-col items-center gap-5">

              {/* Live badge */}
              <motion.div variants={fadeUp}
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-card border border-border text-xs font-semibold text-muted-foreground shadow-sm"
              >
                <span className="relative flex h-1.5 w-1.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-primary" />
                </span>
                {hero.badge}
              </motion.div>

              {/* Heading — tightened from 9rem to responsive 3–5rem */}
              <motion.div variants={fadeUp} className="space-y-1">
                <p className="text-sm font-bold uppercase tracking-[0.2em] text-muted-foreground">
                  {hero.heading}
                </p>
                <h1 className="text-5xl sm:text-6xl md:text-7xl font-black font-heading tracking-tighter leading-[0.95]">
                  <span className="text-primary">H</span>ail
                  <span className="text-primary">B</span>antai
                </h1>
              </motion.div>

              {/* Sub */}
              <motion.p variants={fadeUp}
                className="text-sm sm:text-base text-muted-foreground max-w-xl mx-auto leading-relaxed"
              >
                {hero.subheading}
              </motion.p>

              {/* ── Auth-aware CTAs ── */}
              <motion.div variants={fadeUp} className="flex flex-col sm:flex-row items-center gap-3 pt-1 w-full sm:w-auto">
                {user ? (
                  /* Logged-in: Dashboard + Explore */
                  <>
                    <Link
                      to="/dashboard"
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 h-10 rounded-xl bg-primary text-primary-foreground font-bold text-sm shadow-md shadow-primary/20 hover:bg-primary/90 transition-colors"
                    >
                      <LayoutDashboard className="h-4 w-4 shrink-0" />
                      Go to Dashboard
                      <ArrowRight className="h-4 w-4 shrink-0" />
                    </Link>
                    <Link
                      to={hero.ctaPrimary.href}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 h-10 rounded-xl border border-border bg-background text-foreground font-semibold text-sm hover:bg-muted/60 transition-colors"
                    >
                      {hero.ctaPrimary.text}
                      <ChevronRight className="h-4 w-4 shrink-0" />
                    </Link>
                  </>
                ) : (
                  /* Guest: Login + Explore */
                  <>
                    <Link
                      to={hero.ctaPrimary.href}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 h-10 rounded-xl bg-primary text-primary-foreground font-bold text-sm shadow-md shadow-primary/20 hover:bg-primary/90 transition-colors"
                    >
                      {hero.ctaPrimary.text}
                      <ArrowRight className="h-4 w-4 shrink-0" />
                    </Link>
                    <Link
                      to="/login"
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 h-10 rounded-xl border border-border bg-background text-foreground font-semibold text-sm hover:bg-muted/60 transition-colors"
                    >
                      <LogIn className="h-4 w-4 shrink-0" />
                      Sign In
                    </Link>
                  </>
                )}
              </motion.div>

              {/* ── Logged-in welcome strip ── */}
              {user && (
                <motion.div variants={fadeIn}
                  className="flex items-center gap-2.5 px-4 py-2 rounded-xl bg-primary/8 border border-primary/15 text-xs font-medium text-primary"
                >
                  {profile?.avatar_url ? (
                    <img src={profile.avatar_url} alt="" className="w-5 h-5 rounded-full object-cover border border-primary/20" />
                  ) : (
                    <div className="w-5 h-5 rounded-full bg-primary/20 flex items-center justify-center text-[10px] font-bold">
                      {user?.name?.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <span>Welcome back, <strong>{profile?.username || user?.name}</strong></span>
                  {profile?.streak_days > 0 && (
                    <span className="flex items-center gap-1 text-orange-500 font-bold ml-1">
                      <Flame className="h-3 w-3 fill-orange-500" /> {profile.streak_days}
                    </span>
                  )}
                </motion.div>
              )}
            </motion.div>
          </div>

          {/* Bottom fade */}
          <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-background to-transparent pointer-events-none" />
        </section>
      )}

      {/* ══ FEATURE PILLS STRIP ═══════════════════════════════════ */}
      <section className="py-6 border-y border-border/50 bg-card/20 overflow-x-auto">
        <div className="flex items-center justify-start sm:justify-center gap-2 px-6 min-w-max sm:min-w-0 mx-auto">
          {FEATURES.map(({ icon: Icon, label }) => (
            <span key={label}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-muted/60 border border-border/50 text-xs font-medium text-muted-foreground whitespace-nowrap"
            >
              <Icon className="h-3 w-3 shrink-0 text-primary" />
              {label}
            </span>
          ))}
        </div>
      </section>

      {/* ══ STATS ═════════════════════════════════════════════════ */}
      {sections.stats !== false && stats?.length > 0 && (
        <section className="py-12 border-b border-border bg-card/30">
          <div className="max-w-4xl mx-auto px-6">
            <motion.div
              initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.3 }}
              variants={stagger}
              className={`grid grid-cols-1 gap-4 ${stats.length === 2 ? "sm:grid-cols-2 max-w-sm mx-auto" :
                stats.length === 3 ? "sm:grid-cols-3" :
                  "sm:grid-cols-2 lg:grid-cols-4"
                }`}
            >
              {stats.map((stat, i) => (
                <motion.div key={stat.id} variants={fadeUp}
                  className="flex items-center gap-4 p-5 rounded-2xl bg-card border border-border hover:border-primary/30 transition-colors group"
                >
                  <div className={`w-11 h-11 rounded-xl ${STAT_BG[i % STAT_BG.length]} flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform`}>
                    <StatIcon name={stat.icon} className={`h-5 w-5 ${STAT_COLORS[i % STAT_COLORS.length]}`} />
                  </div>
                  <div>
                    <p className="text-2xl font-black font-heading leading-none">{stat.value}</p>
                    <p className="text-xs text-muted-foreground font-medium mt-0.5">{stat.label}</p>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          </div>
        </section>
      )}

      {/* ══ FEATURED PROOFS ═══════════════════════════════════════ */}
      {sections.featured !== false && (
        <section className="py-14">
          <div className="max-w-5xl mx-auto px-6">

            {/* Section header */}
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 mb-8">
              <motion.div initial={{ opacity: 0, x: -12 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}>
                <h2 className="text-2xl md:text-3xl font-black font-heading">Latest Additions</h2>
                <p className="text-sm text-muted-foreground mt-0.5">Recently verified community milestones.</p>
              </motion.div>
              <Button variant="ghost" size="sm" asChild className="self-start sm:self-auto shrink-0 text-xs font-semibold">
                <Link to="/archive" className="inline-flex items-center gap-1">
                  View All <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>

            {/* Proof cards */}
            {loadingProofs ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 text-primary animate-spin" />
              </div>
            ) : proofs.length === 0 ? (
              <div className="py-16 text-center border border-dashed border-border rounded-2xl text-muted-foreground space-y-3">
                <ImageIcon className="h-8 w-8 mx-auto opacity-25" />
                <p className="text-sm">No milestones published yet.</p>
                <Button asChild variant="outline" size="sm" className="rounded-xl">
                  <Link to="/archive">Browse Archive</Link>
                </Button>
              </div>
            ) : (
              <motion.div
                initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.15 }}
                variants={stagger}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
              >
                {proofs.map((proof) => {
                  const thumb = Array.isArray(proof.image_urls) && proof.image_urls[0];
                  const tag = Array.isArray(proof.tags) && proof.tags[0];
                  const date = proof.created_at
                    ? new Date(proof.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
                    : null;
                  return (
                    <motion.div key={proof.$id} variants={fadeUp}>
                      <Link
                        to={`/archive/${proof.$id}`}
                        className="group flex flex-col rounded-2xl border border-border bg-card overflow-hidden hover:border-primary/40 hover:shadow-lg hover:shadow-primary/6 transition-all duration-250"
                      >
                        {/* Thumbnail */}
                        <div className="relative h-44 bg-muted overflow-hidden">
                          {thumb ? (
                            <img src={thumb} alt={proof.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-400"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-muted">
                              <ImageIcon className="h-8 w-8 text-muted-foreground/20" />
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-card/80 via-transparent to-transparent" />
                          {tag && (
                            <div className="absolute bottom-3 left-3">
                              <span className="px-2.5 py-1 bg-primary text-primary-foreground text-[10px] font-bold uppercase tracking-wider rounded-full">
                                {tag}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Body */}
                        <div className="p-4 flex-1 flex flex-col gap-2">
                          <h3 className="text-sm font-bold leading-snug group-hover:text-primary transition-colors line-clamp-2">
                            {proof.title}
                          </h3>
                          {proof.description && (
                            <p className="text-muted-foreground text-xs line-clamp-2 leading-relaxed">
                              {proof.description}
                            </p>
                          )}
                          {date && (
                            <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground mt-auto pt-1">
                              <Shield className="h-3 w-3 text-primary shrink-0" />
                              Verified {date}
                            </div>
                          )}
                        </div>
                      </Link>
                    </motion.div>
                  );
                })}
              </motion.div>
            )}
          </div>
        </section>
      )}

      {/* ══ QUIZ CTA BANNER ═══════════════════════════════════════ */}
      {sections.quiz_cta !== false && (
        <section className="py-12 px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            className="max-w-2xl mx-auto"
          >
            <div className="relative overflow-hidden rounded-2xl border border-border bg-card/60 backdrop-blur-md p-8 text-center shadow-sm">
              {/* Glow */}
              <div className="absolute inset-0 bg-gradient-to-br from-primary/8 via-transparent to-amber-500/5 pointer-events-none" />

              <div className="relative z-10 space-y-4">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-[10px] font-bold uppercase tracking-widest">
                  <Zap className="h-3 w-3" /> Test Your Knowledge
                </div>
                <h2 className="text-2xl md:text-3xl font-black font-heading leading-tight">
                  Are You a Real <span className="text-primary">Bantai</span>?
                </h2>
                <p className="text-muted-foreground text-sm leading-relaxed max-w-md mx-auto">
                  Take the official BKP knowledge quiz and earn your badge. Prove you&apos;re not nakli.
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                  <Button size="default" asChild className="px-7 rounded-xl font-bold shadow-md shadow-primary/20">
                    <Link to="/quiz" className="inline-flex items-center gap-2">
                      Take the Quiz <ArrowRight className="h-4 w-4 shrink-0" />
                    </Link>
                  </Button>
                  {!user && (
                    <Button size="default" variant="outline" asChild className="px-6 rounded-xl font-semibold border-border">
                      <Link to="/register" className="inline-flex items-center gap-2">
                        Create Account
                      </Link>
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </section>
      )}

      {/* ══ GUEST-ONLY JOIN SECTION ════════════════════════════════ */}
      {!user && (
        <section className="py-12 px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            className="max-w-2xl mx-auto"
          >
            <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-8 text-center">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent pointer-events-none" />
              <div className="relative z-10 space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto">
                  <Users className="h-5 w-5 text-primary" />
                </div>
                <h2 className="text-xl font-black font-heading">Join the Community</h2>
                <p className="text-sm text-muted-foreground max-w-sm mx-auto leading-relaxed">
                  Sign up free to take quizzes, post on the Fan Wall, climb the leaderboard, and unlock the full HailBantai experience.
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                  <Button size="default" asChild className="px-7 rounded-xl font-bold">
                    <Link to="/register" className="inline-flex items-center gap-2">
                      Create Free Account <ArrowRight className="h-4 w-4 shrink-0" />
                    </Link>
                  </Button>
                  <Button size="default" variant="ghost" asChild className="px-5 rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground">
                    <Link to="/login" className="inline-flex items-center gap-2">
                      <LogIn className="h-4 w-4 shrink-0" /> Already have an account
                    </Link>
                  </Button>
                </div>
                {/* Trust row */}
                <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
                  {["Free forever", "No ads", "Fan-built", "Open archive"].map(t => (
                    <span key={t} className="flex items-center gap-1.5 text-[10px] text-muted-foreground font-medium">
                      <span className="w-1 h-1 rounded-full bg-primary/60" />
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </section>
      )}

      {/* ══ LOGGED-IN: QUICK LINKS CARD ═══════════════════════════ */}
      {user && (
        <section className="py-12 px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            className="max-w-2xl mx-auto"
          >
            <div className="rounded-2xl border border-border bg-card p-6">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                  <LayoutDashboard className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-bold">Your Hub</p>
                  <p className="text-xs text-muted-foreground">Jump back in, {profile?.username || user?.name}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
                  { label: "Take Quiz", href: "/quiz", icon: CheckSquare },
                  { label: "Leaderboard", href: "/leaderboard", icon: Trophy },
                  { label: "Fan Wall", href: "/wall", icon: MessageSquare },
                  { label: "Gallery", href: "/gallery", icon: ImageIcon },
                  { label: "Archive", href: "/archive", icon: Database },
                ].map(({ label, href, icon: Icon }) => (
                  <Link key={href} to={href}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-border bg-muted/30 hover:bg-muted/60 hover:border-primary/30 transition-colors text-xs font-semibold text-muted-foreground hover:text-foreground group"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-primary transition-colors" />
                    {label}
                  </Link>
                ))}
              </div>
            </div>
          </motion.div>
        </section>
      )}

    </div>
  );
}