import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
    ArrowRight,
    LayoutDashboard,
    LogIn,
    Brush,
    UserPlus,
} from "lucide-react";

/* ── Animation variants ── */
const FADE_UP = {
    hidden: { opacity: 0, y: 32 },
    show: (delay = 0, enabled = true) => {
        if (!enabled) return { opacity: 1, y: 0 };
        return {
            opacity: 1,
            y: 0,
            transition: { duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] },
        };
    },
};

/* ── CTA Button ── */
function CTA({ primary, to, icon: Icon, children }) {
    return (
        <Link
            to={to}
            className="group inline-flex items-center justify-between gap-4 px-5 h-12 rounded-2xl w-full sm:w-auto transition-all duration-200"
            style={
                primary
                    ? {
                        background: "#E11D48",
                        color: "#ffffff",
                        fontFamily: "inherit",
                        fontSize: "13px",
                        fontWeight: 700,
                        letterSpacing: ".04em",
                        boxShadow: "0 4px 20px rgba(225, 29, 72, 0.25)",
                    }
                    : {
                        border: "1px solid rgba(225,29,72,0.2)",
                        background: "rgba(255,255,255,0.03)",
                        color: "#E11D48",
                        fontFamily: "inherit",
                        fontSize: "13px",
                        fontWeight: 600,
                        letterSpacing: ".04em",
                        backdropFilter: "blur(12px)",
                    }
            }
        >
            <span className="flex items-center gap-2">
                {Icon && <Icon className="h-4 w-4 shrink-0" />}
                {children}
            </span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1 shrink-0" />
        </Link>
    );
}

/* ── Stat pill ── */
function Stat({ value, label }) {
    return (
        <div className="flex flex-col gap-1">
            <span className="text-2xl sm:text-3xl font-black text-white tabular-nums">
                {value}
            </span>
            <span
                className="text-[10px] uppercase tracking-[.18em] font-semibold"
                style={{ color: "rgba(255,255,255,0.40)" }}
            >
                {label}
            </span>
        </div>
    );
}

const DEFAULT_STATS = [
    { value: "500+", label: "Verified Proofs" },
    { value: "10K+", label: "Community Members" },
    { value: "50M+", label: "Streams Tracked" },
    { value: "100+", label: "Quiz Questions" },
];

export function HeroSection({ hero, user, animations = true }) {
    const activeStats = hero?.stats && hero.stats.length > 0 ? hero.stats : DEFAULT_STATS;
    const isAnimEnabled = animations !== false;
    const showStats = hero?.showStats !== false;

    return (
        <section
            style={{
                position: "relative",
                width: "100%",
                minHeight: "auto",
                background: "#09090B",
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
            }}
        >
            {/* ── Full-viewport ambient glow ── */}
            <div
                aria-hidden="true"
                style={{
                    position: "absolute",
                    inset: 0,
                    pointerEvents: "none",
                    background: `
                        radial-gradient(ellipse 90% 60% at 50% 0%,  rgba(225,29,72,0.13) 0%, transparent 65%),
                        radial-gradient(ellipse 60% 50% at 80% 100%, rgba(225,29,72,0.07) 0%, transparent 55%),
                        radial-gradient(ellipse 50% 40% at 10% 60%,  rgba(225,29,72,0.05) 0%, transparent 50%),
                        linear-gradient(160deg, #09090b 0%, #0d0607 50%, #09090b 100%)
                    `,
                }}
            />

            {/* ── Noise grain ── */}
            <div
                aria-hidden="true"
                style={{
                    position: "absolute",
                    inset: 0,
                    opacity: 0.035,
                    pointerEvents: "none",
                    backgroundImage:
                        "radial-gradient(rgba(255,255,255,.4) 1px, transparent 1px)",
                    backgroundSize: "18px 18px",
                }}
            />

            {/* ── Horizontal light streak at top ── */}
            <div
                aria-hidden="true"
                style={{
                    position: "absolute",
                    top: 0,
                    left: "10%",
                    right: "10%",
                    height: "1px",
                    background:
                        "linear-gradient(to right, transparent, rgba(225,29,72,0.35), transparent)",
                    pointerEvents: "none",
                }}
            />

            {/* ── Content ── */}
            <div
                style={{
                    position: "relative",
                    zIndex: 2,
                    maxWidth: "1180px",
                    margin: "0 auto",
                    padding:
                        "clamp(48px, 6vh, 64px) clamp(20px, 4vw, 32px)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "20px",
                    width: "100%",
                }}
            >
                {/* Title — animated reveal */}
                <div style={{ maxWidth: "850px", overflow: "hidden" }}>
                    {isAnimEnabled ? (
                        <motion.span
                            initial={{ opacity: 0, y: -20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.5 }}
                            style={{
                                display: "inline-block",
                                fontFamily: "'DM Mono', monospace",
                                fontSize: "10px",
                                letterSpacing: "0.2em",
                                textTransform: "uppercase",
                                color: "#E11D48",
                                fontWeight: "bold",
                                marginBottom: "12px"
                            }}
                        >
                            {hero?.badge || "Archiving Community Truth"}
                        </motion.span>
                    ) : (
                        <span
                            style={{
                                display: "inline-block",
                                fontFamily: "'DM Mono', monospace",
                                fontSize: "10px",
                                letterSpacing: "0.2em",
                                textTransform: "uppercase",
                                color: "#E11D48",
                                fontWeight: "bold",
                                marginBottom: "12px"
                            }}
                        >
                            {hero?.badge || "Archiving Community Truth"}
                        </span>
                    )}

                    <h1
                        style={{
                            fontWeight: 900,
                            fontSize: "clamp(52px,10vw,118px)",
                            lineHeight: 0.88,
                            letterSpacing: "-.04em",
                            color: "#FFFFFF",
                            margin: 0,
                            fontFamily: "inherit",
                        }}
                    >
                        <span>{hero?.heading ? hero.heading.split(" ")[0] : "WELCOME"} </span>
                        <span className="bg-gradient-to-r from-[#E11D48] via-[#EF4444] to-[#E11D48] bg-clip-text text-transparent">
                            {hero?.heading ? hero.heading.split(" ").slice(1).join(" ") || "TO" : "TO"}
                        </span>
                    </h1>

                    {isAnimEnabled ? (
                        <motion.p
                            variants={FADE_UP}
                            initial="hidden"
                            animate={FADE_UP.show(0.18, true)}
                            style={{
                                marginTop: "20px",
                                maxWidth: "600px",
                                fontSize: "clamp(14px,1.4vw,17px)",
                                lineHeight: "1.75",
                                color: "rgba(255,255,255,0.6)",
                            }}
                        >
                            {hero?.subheading ||
                                "Verified archives, milestones, quiz streaks and community history — all in one place, built by the fans."}
                        </motion.p>
                    ) : (
                        <p
                            style={{
                                marginTop: "20px",
                                maxWidth: "600px",
                                fontSize: "clamp(14px,1.4vw,17px)",
                                lineHeight: "1.75",
                                color: "rgba(255,255,255,0.6)",
                            }}
                        >
                            {hero?.subheading ||
                                "Verified archives, milestones, quiz streaks and community history — all in one place, built by the fans."}
                        </p>
                    )}
                </div>

                {/* CTA buttons */}
                {isAnimEnabled ? (
                    <motion.div
                        className="flex flex-col sm:flex-row gap-3"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.55, delay: 0.3 }}
                    >
                        {user ? (
                            <>
                                <CTA primary to="/dashboard" icon={LayoutDashboard}>
                                    My Dashboard
                                </CTA>
                                <CTA to="/hub" icon={Brush}>
                                    Community Hub
                                </CTA>
                            </>
                        ) : (
                            <>
                                <CTA primary to={hero?.ctaPrimary?.href || "/register"} icon={UserPlus}>
                                    {hero?.ctaPrimary?.text || "Join For Free"}
                                </CTA>
                                <CTA to={hero?.ctaSecondary?.href || "/archive"} icon={LogIn}>
                                    {hero?.ctaSecondary?.text || "Explore Archive"}
                                </CTA>
                            </>
                        )}
                    </motion.div>
                ) : (
                    <div className="flex flex-col sm:flex-row gap-3">
                        {user ? (
                            <>
                                <CTA primary to="/dashboard" icon={LayoutDashboard}>
                                    My Dashboard
                                </CTA>
                                <CTA to="/hub" icon={Brush}>
                                    Community Hub
                                </CTA>
                            </>
                        ) : (
                            <>
                                <CTA primary to={hero?.ctaPrimary?.href || "/register"} icon={UserPlus}>
                                    {hero?.ctaPrimary?.text || "Join For Free"}
                                </CTA>
                                <CTA to={hero?.ctaSecondary?.href || "/archive"} icon={LogIn}>
                                    {hero?.ctaSecondary?.text || "Explore Archive"}
                                </CTA>
                            </>
                        )}
                    </div>
                )}

                {/* Stats grid */}
                {showStats && (isAnimEnabled ? (
                    <motion.div
                        initial={{ opacity: 0, y: 24 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6, delay: 0.42 }}
                        style={{
                            marginTop: "12px",
                            maxWidth: "640px",
                        }}
                    >
                        <div className="grid gap-6" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))" }}>
                            {activeStats.map((s, idx) => (
                                <Stat key={idx} {...s} />
                            ))}
                        </div>
                    </motion.div>
                ) : (
                    <div
                        style={{
                            marginTop: "12px",
                            maxWidth: "640px",
                        }}
                    >
                        <div className="grid gap-6" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))" }}>
                            {activeStats.map((s, idx) => (
                                <Stat key={idx} {...s} />
                            ))}
                        </div>
                    </div>
                ))}
            </div>

            {/* ── Bottom fade into next section ── */}
            <div
                aria-hidden="true"
                style={{
                    position: "absolute",
                    bottom: 0,
                    left: 0,
                    right: 0,
                    height: "120px",
                    background:
                        "linear-gradient(to bottom, transparent, #09090b)",
                    pointerEvents: "none",
                }}
            />
        </section>
    );
}