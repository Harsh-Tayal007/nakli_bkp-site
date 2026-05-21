import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { databases } from "@/lib/appwrite";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { ArrowRight, ChevronRight, Shield, Award, Users, Zap, ImageIcon, Loader2 } from "lucide-react";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const PROOFS_COLL = import.meta.env.VITE_APPWRITE_COLLECTION_PROOFS || "proofs";

/* ─── Defaults (overridden by HomepageBuilder settings) ── */
const DEFAULT_CONFIG = {
  hero: {
    badge: "Archiving Community Truth",
    heading: "WELCOME TO",
    subheading: "Showcasing milestones, achievements, charity work, and verified facts. Built by the fans, for the culture.",
    ctaPrimary: { text: "Explore Archive", href: "/archive" },
    ctaSecondary: { text: "Take the Quiz", href: "/quiz" },
  },
  stats: [
    { id: "s1", value: "500+", label: "Verified Proofs", icon: "shield" },
    { id: "s2", value: "50M+", label: "Streams Tracked", icon: "award" },
    { id: "s3", value: "10k+", label: "Community Members", icon: "users" },
  ],
  sections: {
    hero: true,
    stats: true,
    featured: true,
    quiz_cta: true,
  },
};

function loadConfig() {
  try {
    const raw = localStorage.getItem("hb_homepage_config");
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return DEFAULT_CONFIG;
}

function StatIcon({ name, className }) {
  if (name === "shield")  return <Shield className={className} />;
  if (name === "award")   return <Award className={className} />;
  if (name === "users")   return <Users className={className} />;
  if (name === "zap")     return <Zap className={className} />;
  return <Shield className={className} />;
}

const STAT_COLORS = ["text-primary", "text-amber-400", "text-sky-400", "text-emerald-400"];
const STAT_BG     = ["bg-primary/10", "bg-amber-400/10", "bg-sky-400/10", "bg-emerald-400/10"];

const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.1 } } };
const fadeUp  = { hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0, transition: { duration: 0.5 } } };

export function Home() {
  const [cfg, setCfg] = useState(loadConfig);
  const [proofs, setProofs] = useState([]);
  const [loadingProofs, setLoadingProofs] = useState(true);

  // Re-read config if builder saved a new version
  useEffect(() => {
    const onStorage = () => setCfg(loadConfig());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Fetch 3 featured (published) proofs
  useEffect(() => {
    const fetch3 = async () => {
      try {
        const res = await databases.listDocuments(DATABASE_ID, PROOFS_COLL);
        const published = res.documents.filter(p => !p.status || p.status === "published");
        setProofs(published.slice(0, 3));
      } catch (e) {
        console.warn("Could not load proofs for homepage:", e.message);
      } finally {
        setLoadingProofs(false);
      }
    };
    fetch3();
  }, []);

  const { hero, stats, sections } = cfg;

  return (
    <div className="flex flex-col">

      {/* ── Hero ── */}
      {sections.hero !== false && (
        <section className="relative min-h-[92vh] flex items-center justify-center overflow-hidden">
          {/* Radial glow */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[900px] bg-primary/15 blur-[140px] rounded-full pointer-events-none" />
          <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-amber-500/5 blur-[100px] rounded-full pointer-events-none" />

          <div className="container mx-auto px-6 relative z-10 text-center">
            <motion.div
              variants={stagger} initial="hidden" animate="show"
              className="flex flex-col items-center gap-6"
            >
              {/* Badge */}
              <motion.div variants={fadeUp}
                className="inline-flex items-center gap-2.5 px-5 py-2 rounded-full bg-card border border-border text-sm font-semibold text-muted-foreground shadow-sm"
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
                </span>
                {hero.badge}
              </motion.div>

              {/* Heading */}
              <motion.h1 variants={fadeUp}
                className="text-6xl md:text-8xl lg:text-[9rem] font-black font-heading tracking-tighter leading-none"
              >
                {hero.heading}<br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-amber-400 to-primary">
                  <span className="text-primary">H</span>ail<span className="text-primary">B</span>antai
                </span>
              </motion.h1>

              {/* Subheading */}
              <motion.p variants={fadeUp}
                className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed"
              >
                {hero.subheading}
              </motion.p>

              {/* CTAs */}
              <motion.div variants={fadeUp} className="flex flex-col sm:flex-row items-center gap-4 pt-2">
                <Button size="lg" asChild
                  className="w-full sm:w-auto h-13 px-8 text-base rounded-full shadow-lg shadow-primary/25 font-bold"
                >
                  <Link to={hero.ctaPrimary.href} className="inline-flex items-center gap-2">
                    {hero.ctaPrimary.text}
                    <ArrowRight className="h-5 w-5 shrink-0" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" asChild
                  className="w-full sm:w-auto h-13 px-8 text-base rounded-full bg-card/60 backdrop-blur-sm font-semibold"
                >
                  <Link to={hero.ctaSecondary.href} className="inline-flex items-center gap-2">
                    {hero.ctaSecondary.text}
                  </Link>
                </Button>
              </motion.div>
            </motion.div>
          </div>

          {/* Bottom fade */}
          <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-background to-transparent pointer-events-none" />
        </section>
      )}

      {/* ── Stats Bar ── */}
      {sections.stats !== false && stats?.length > 0 && (
        <section className="py-16 border-y border-border bg-card/40 backdrop-blur-sm">
          <div className="container mx-auto px-6">
            <motion.div
              initial="hidden" whileInView="show" viewport={{ once: true }}
              variants={stagger}
              className={`grid grid-cols-1 gap-8 ${
                stats.length === 2 ? "md:grid-cols-2 max-w-xl mx-auto" :
                stats.length === 3 ? "md:grid-cols-3" :
                "md:grid-cols-2 lg:grid-cols-4"
              }`}
            >
              {stats.map((stat, i) => (
                <motion.div key={stat.id} variants={fadeUp}
                  className="flex flex-col items-center text-center gap-4 p-6 rounded-2xl hover:bg-card transition-colors group"
                >
                  <div className={`w-14 h-14 rounded-2xl ${STAT_BG[i % STAT_BG.length]} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                    <StatIcon name={stat.icon} className={`h-7 w-7 ${STAT_COLORS[i % STAT_COLORS.length]}`} />
                  </div>
                  <div>
                    <p className="text-4xl font-black font-heading">{stat.value}</p>
                    <p className="text-muted-foreground font-medium mt-0.5">{stat.label}</p>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          </div>
        </section>
      )}

      {/* ── Featured Proofs ── */}
      {sections.featured !== false && (
        <section className="py-28">
          <div className="container mx-auto px-6">
            <div className="flex flex-col sm:flex-row justify-between sm:items-end gap-4 mb-12">
              <motion.div initial={{ opacity: 0, x: -20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}>
                <h2 className="text-4xl md:text-5xl font-black font-heading mb-3">Latest Additions</h2>
                <p className="text-lg text-muted-foreground">Recently verified community milestones.</p>
              </motion.div>
              <Button variant="ghost" asChild className="self-start sm:self-auto shrink-0">
                <Link to="/archive" className="inline-flex items-center gap-1.5 font-semibold">
                  View All <ChevronRight className="h-4 w-4 shrink-0" />
                </Link>
              </Button>
            </div>

            {loadingProofs ? (
              <div className="flex justify-center py-16">
                <Loader2 className="h-8 w-8 text-primary animate-spin" />
              </div>
            ) : proofs.length === 0 ? (
              <div className="py-20 text-center border border-dashed border-border rounded-3xl text-muted-foreground space-y-3">
                <ImageIcon className="h-10 w-10 mx-auto opacity-30" />
                <p className="text-lg">No proofs published yet.</p>
                <Button asChild variant="outline" size="sm">
                  <Link to="/archive">Browse Archive</Link>
                </Button>
              </div>
            ) : (
              <motion.div
                initial="hidden" whileInView="show" viewport={{ once: true }}
                variants={stagger}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
              >
                {proofs.map((proof) => {
                  const thumb = Array.isArray(proof.image_urls) && proof.image_urls[0];
                  const tag   = Array.isArray(proof.tags) && proof.tags[0];
                  const date  = proof.created_at
                    ? new Date(proof.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
                    : null;
                  return (
                    <motion.div key={proof.$id} variants={fadeUp}>
                      <Link
                        to={`/archive/${proof.$id}`}
                        className="group flex flex-col rounded-3xl border border-border bg-card overflow-hidden hover:border-primary/50 hover:shadow-xl hover:shadow-primary/8 transition-all duration-300"
                      >
                        {/* Thumbnail */}
                        <div className="relative h-52 bg-muted overflow-hidden">
                          {thumb ? (
                            <img src={thumb} alt={proof.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-muted to-card">
                              <ImageIcon className="h-10 w-10 text-muted-foreground/30" />
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-card/90 via-transparent to-transparent" />
                          {tag && (
                            <div className="absolute bottom-4 left-4">
                              <span className="px-3 py-1 bg-primary text-primary-foreground text-xs font-bold uppercase tracking-wider rounded-full">
                                {tag}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Content */}
                        <div className="p-6 flex-1 flex flex-col gap-3">
                          <h3 className="text-xl font-bold leading-snug group-hover:text-primary transition-colors line-clamp-2">
                            {proof.title}
                          </h3>
                          {proof.description && (
                            <p className="text-muted-foreground text-sm line-clamp-2 leading-relaxed">
                              {proof.description}
                            </p>
                          )}
                          {date && (
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-auto pt-2">
                              <Shield className="h-3.5 w-3.5 text-primary shrink-0" />
                              Verified on {date}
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

      {/* ── Quiz CTA Banner ── */}
      {sections.quiz_cta !== false && (
        <section className="py-24 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-background to-background pointer-events-none" />
          <div className="absolute top-0 left-1/4 w-[500px] h-[300px] bg-primary/8 blur-[100px] rounded-full pointer-events-none" />

          <motion.div
            initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            className="container mx-auto px-6 relative z-10"
          >
            <div className="max-w-3xl mx-auto text-center bg-card/60 backdrop-blur-md border border-border rounded-3xl p-12 shadow-xl">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold uppercase tracking-widest mb-6">
                <Zap className="h-3.5 w-3.5" /> Test Your Knowledge
              </div>
              <h2 className="text-4xl md:text-5xl font-black font-heading mb-4 leading-tight">
                Are You a Real <span className="text-primary">Bantai</span>?
              </h2>
              <p className="text-muted-foreground text-lg mb-8 leading-relaxed">
                Take the official BKP knowledge quiz and earn your badge. Prove you&apos;re not nakli.
              </p>
              <Button size="lg" asChild className="h-13 px-10 text-base rounded-full font-bold shadow-lg shadow-primary/25">
                <Link to="/quiz" className="inline-flex items-center gap-2">
                  Take the Quiz <ArrowRight className="h-5 w-5 shrink-0" />
                </Link>
              </Button>
            </div>
          </motion.div>
        </section>
      )}
    </div>
  );
}
