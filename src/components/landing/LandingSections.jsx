/**
 * LandingSections.jsx — Production Grade Dynamic v3
 */

import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import BounceCards from "./BounceCards";
import * as LucideIcons from "lucide-react";
import {
    ArrowRight, Trophy, MessageSquare, Palette,
    CheckSquare, Flame, Users, Heart,
    Award, Shield, Zap, ChevronRight, TrendingUp,
    Quote, Smartphone, X, Star, ChevronDown, HelpCircle
} from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { Capacitor } from "@capacitor/core";
import { useStreakToastStore } from "@/store/useStreakToastStore";

/* ─── Shared utilities ─── */
function getIconComponent(name) {
    if (!name) return HelpCircle;
    const lower = name.toLowerCase();
    if (lower === "trophy") return Trophy;
    if (lower === "star") return Star;
    if (lower === "heart") return Heart;
    if (lower === "award") return Award;
    if (lower === "shield" || lower === "shieldcheck") return Shield;
    if (lower === "zap") return Zap;
    if (lower === "users") return Users;
    if (lower === "message" || lower === "messages" || lower === "messagesquare") return MessageSquare;
    if (lower === "quote") return Quote;
    if (lower === "palette") return Palette;
    if (lower === "check" || lower === "checksquare") return CheckSquare;
    if (lower === "flame") return Flame;
    if (lower === "smartphone") return Smartphone;
    if (lower === "trending" || lower === "trendingup") return TrendingUp;

    // Case-insensitive fallback
    const foundKey = Object.keys(LucideIcons).find(k => k.toLowerCase() === lower);
    return foundKey ? LucideIcons[foundKey] : HelpCircle;
}

function FadeUp({ children, delay = 0, className = "", animEnabled = true }) {
    if (!animEnabled) {
        return <div className={className}>{children}</div>;
    }
    return (
        <motion.div
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
            className={className}
        >
            {children}
        </motion.div>
    );
}

function SectionLabel({ icon: Icon, text, color = "#E11D48" }) {
    return (
        <span
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest border"
            style={{ color, borderColor: `${color}30`, background: `${color}10` }}
        >
            <Icon className="h-3 w-3" />
            {text}
        </span>
    );
}

function SectionNumber({ n }) {
    return (
        <span
            className="absolute -top-4 right-0 font-black select-none pointer-events-none hidden lg:block"
            style={{
                fontSize: "7rem",
                lineHeight: 1,
                color: "rgba(255,255,255,0.03)",
                letterSpacing: "-0.05em",
                fontFamily: "system-ui",
            }}
        >
            {String(n).padStart(2, "0")}
        </span>
    );
}

function PrimaryCtaLink({ to, children }) {
    return (
        <Link
            to={to}
            className="inline-flex items-center gap-2 px-6 h-11 rounded-xl font-bold text-sm transition-all duration-200 bg-[#E11D48] text-white hover:bg-[#c0153b] shadow-md shadow-rose-500/15 hover:shadow-rose-500/25 hover:scale-[1.02] active:scale-[0.98]"
        >
            {children}
            <ArrowRight className="h-4 w-4 shrink-0" />
        </Link>
    );
}

function SecondaryLink({ to, children }) {
    return (
        <Link
            to={to}
            className="inline-flex items-center gap-1 text-xs text-white/35 hover:text-white/60 transition-colors underline underline-offset-4 decoration-white/15 hover:decoration-white/30"
        >
            {children}
            <ChevronRight className="h-3 w-3 shrink-0" />
        </Link>
    );
}

/* ─── Defaults for Fallbacks ─── */
const MOCK_MILESTONES = [
    { id: "m1", date: "Mar 2024", title: "100 Million YouTube Subscribers", desc: "Bantai Ki Public crossed the historic 100M mark on YouTube, making Emiway one of the most subscribed independent artists in Asia.", icon: "trophy", color: "#facc15", tag: "Record" },
    { id: "m2", date: "Jan 2024", title: "Spotify Billion Stream Club", desc: "Total streams across all platforms exceeded 1 billion, placing him among India's biggest independent music acts.", icon: "star", color: "#E8B84B", tag: "Stream Milestone" },
    { id: "m3", date: "Dec 2023", title: "Charity Drive — 500 Families Supported", desc: "During winter, Emiway ran a verified charity campaign that helped 500 families across Mumbai and Pune.", icon: "heart", color: "#E11D48", tag: "Charity" },
];

const MOCK_THREADS = [
    { id: "t1", flair: "Discussion", flairColor: "#E8B84B", title: "Emiway's journey from underground to mainstream — what changed?", author: "bantai_og", replies: 47, hot: true },
    { id: "t2", flair: "Fan Theory", flairColor: "#a855f7", title: "Hidden meanings in the Machayenge lyrics that nobody talks about", author: "lyric_decoder", replies: 31, hot: false },
    { id: "t3", flair: "Milestone", flairColor: "#22c55e", title: "100M streams on Spotify — let us celebrate this properly", author: "streamcount_fan", replies: 88, hot: true },
];

const MOCK_LEADERS = [
    { rank: 1, username: "bantai_king", xp: 18450, streak: 42, initial: "B", color: "#facc15" },
    { rank: 2, username: "emiway_og99", xp: 15200, streak: 28, initial: "E", color: "#94a3b8" },
    { rank: 3, username: "bkp_verified", xp: 12800, streak: 19, initial: "V", color: "#f97316" },
    { rank: 4, username: "streetfan007", xp: 9600, streak: 7, initial: "S", color: "#71717a" },
    { rank: 5, username: "lyric_master", xp: 7400, streak: 3, initial: "L", color: "#71717a" },
];

const GALLERY_ITEMS = [
    { id: "g1", img: "https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?q=80&w=400&auto=format&fit=crop", title: "Street Legend", artist: "@bantai_arts", likes: 284, height: "tall" },
    { id: "g2", img: "https://images.unsplash.com/photo-1513364776144-60967b0f800f?q=80&w=400&auto=format&fit=crop", title: "Gold Era", artist: "@ink_drop", likes: 197, height: "short" },
    { id: "g3", img: "https://images.unsplash.com/photo-1498038432885-c6f3f1b912ee?q=80&w=400&auto=format&fit=crop", title: "BKP Forever", artist: "@fan_pixel", likes: 341, height: "short" },
    { id: "g4", img: "https://images.unsplash.com/photo-1549490349-8643362247b5?q=80&w=400&auto=format&fit=crop", title: "Mic Drop", artist: "@riser_art", likes: 156, height: "short" },
    { id: "g5", img: "https://images.unsplash.com/photo-1541701494587-cb58502866ab?q=80&w=400&auto=format&fit=crop", title: "Mumbai Nights", artist: "@desi_draw", likes: 223, height: "tall" },
];

const MOCK_POSTS = [
    { id: "p1", user: "bantai_kid", text: "Just got BKP merch delivered. The quality is insane. Respect!", likes: 34, time: "2h ago" },
    { id: "p2", user: "emiway_forever", text: "Machayenge literally changed how I look at life. No cap.", likes: 87, time: "4h ago" },
    { id: "p3", user: "street_archive", text: "Fact checking every claim on this platform is such a great idea. Love this community.", likes: 21, time: "6h ago" },
    { id: "p4", user: "fan_from_pune", text: "Attended the concert last night. Unbelievable energy. BKP for life!", likes: 112, time: "1d ago" },
];

/* ─── Sub-components ─── */
function MilestonesPreview({ items = MOCK_MILESTONES, animEnabled = true }) {
    return (
        <div className="flex flex-col gap-3">
            {items.map((m, i) => {
                const Icon = getIconComponent(m.icon);
                return (
                    <FadeUp
                        key={m.id || i}
                        delay={i * 0.08}
                        animEnabled={animEnabled}
                        className="flex items-start gap-4 p-4 rounded-xl border border-white/5 hover:border-white/10 transition-all duration-200 group bg-white/[0.018]"
                    >
                        <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105"
                            style={{ background: `${m.color || "#E11D48"}15`, border: `1px solid ${m.color || "#E11D48"}25` }}
                        >
                            <Icon className="h-5 w-5" style={{ color: m.color || "#E11D48" }} />
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                                <span
                                    className="text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full"
                                    style={{ color: m.color || "#E11D48", background: `${m.color || "#E11D48"}12`, border: `1px solid ${m.color || "#E11D48"}20` }}
                                >
                                    {m.tag}
                                </span>
                                <span className="text-[10px] text-white/25 font-mono">{m.date}</span>
                            </div>
                            <p className="text-sm font-bold text-white/85 leading-snug mb-1">{m.title}</p>
                            <p className="text-xs text-white/35 leading-relaxed line-clamp-2">{m.desc}</p>
                        </div>
                    </FadeUp>
                );
            })}
        </div>
    );
}

function ForumPreview({ threads = MOCK_THREADS, animEnabled = true }) {
    return (
        <div className="flex flex-col gap-2">
            {threads.map((thread, i) => (
                <FadeUp
                    key={thread.id || i}
                    delay={i * 0.08}
                    animEnabled={animEnabled}
                    className="flex items-start gap-3 p-3 sm:p-4 rounded-xl border border-white/5 hover:border-white/10 hover:bg-white/[0.03] transition-all duration-200 group cursor-pointer bg-white/[0.018]"
                >
                    <div
                        className="text-[8px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider whitespace-nowrap mt-0.5 shrink-0"
                        style={{ color: thread.flairColor || "#E8B84B", background: `${thread.flairColor || "#E8B84B"}15`, border: `1px solid ${thread.flairColor || "#E8B84B"}30` }}
                    >
                        {thread.flair}
                    </div>
                    <div className="flex-1 min-w-0">
                        <div className="flex items-start gap-2">
                            {thread.hot && <Flame className="h-3.5 w-3.5 text-orange-400 fill-orange-400 shrink-0 mt-0.5" />}
                            <p className="text-sm font-semibold text-white/80 leading-snug group-hover:text-white transition-colors line-clamp-2">
                                {thread.title}
                            </p>
                        </div>
                        <div className="flex items-center gap-3 mt-1.5">
                            <span className="text-[10px] text-white/30">@{thread.author}</span>
                            <span className="text-[10px] text-white/25">{thread.replies} replies</span>
                        </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-white/20 group-hover:text-white/40 transition-colors shrink-0 mt-1" />
                </FadeUp>
            ))}
        </div>
    );
}

function QuizPreview({ question, animEnabled = true }) {
    const [selected, setSelected] = useState(null);
    const qData = question || {
        question: "Which year did Emiway Bantai release his debut album Pata Nahi?",
        options: ["2016", "2018", "2020", "2022"],
        correct: 1,
    };

    return (
        <div className="rounded-2xl border border-white/8 p-5 sm:p-6 bg-white/[0.018]">
            <div className="flex items-center gap-2 mb-4">
                <div className="w-6 h-6 rounded-full bg-[#E11D48]/20 border border-[#E11D48]/30 flex items-center justify-center shrink-0">
                    <span className="text-[10px] font-black text-[#E11D48]">Q</span>
                </div>
                <span className="text-[10px] font-bold text-[#E11D48] uppercase tracking-widest">Try a Question</span>
            </div>

            <p className="text-sm sm:text-base font-semibold text-white leading-snug mb-4">
                {qData.question}
            </p>

            <div className="grid grid-cols-2 gap-2">
                {qData.options.map((opt, i) => {
                    const isSelected = selected === i;
                    const isCorrect = i === qData.correct;
                    const showResult = selected !== null;

                    return (
                        <button
                            key={i}
                            onClick={() => selected === null && setSelected(i)}
                            disabled={selected !== null}
                            aria-pressed={isSelected}
                            className="text-left px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200"
                            style={{
                                border: showResult
                                    ? isCorrect ? "1px solid rgba(34,197,94,0.5)" : isSelected ? "1px solid rgba(239,68,68,0.4)" : "1px solid rgba(255,255,255,0.06)"
                                    : isSelected ? "1px solid rgba(225,29,72,0.5)" : "1px solid rgba(255,255,255,0.06)",
                                background: showResult
                                    ? isCorrect ? "rgba(34,197,94,0.08)" : isSelected ? "rgba(239,68,68,0.06)" : "rgba(255,255,255,0.01)"
                                    : isSelected ? "rgba(225,29,72,0.08)" : "rgba(255,255,255,0.02)",
                                color: showResult
                                    ? isCorrect ? "#4ade80" : isSelected ? "#f87171" : "rgba(255,255,255,0.3)"
                                    : "rgba(255,255,255,0.75)",
                            }}
                        >
                            <span className="font-mono text-[10px] mr-1.5 opacity-50">{String.fromCharCode(65 + i)}.</span>
                            {opt}
                        </button>
                    );
                })}
            </div>

            {selected !== null && (
                <div className="text-[11px] mt-3 font-semibold" style={{ color: selected === qData.correct ? "#4ade80" : "#f87171" }}>
                    {selected === qData.correct
                        ? "Correct! You know your BKP history."
                        : `Not quite — the correct answer is ${qData.options[qData.correct]}.`}
                </div>
            )}

            <p className="text-[10px] text-white/25 mt-3">
                100+ questions covering discography, milestones, lyrics and more.
            </p>
        </div>
    );
}

function LeaderboardPreview({ ranks = MOCK_LEADERS, animEnabled = true }) {
    const MEDALS = ["🥇", "🥈", "🥉"];
    return (
        <div className="rounded-2xl border border-white/8 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/5" style={{ background: "rgba(255,255,255,0.015)" }}>
                <span className="text-[10px] font-bold uppercase tracking-widest text-white/30">Top Fans This Week</span>
                <span className="text-[10px] text-white/20 font-mono">XP Ranked</span>
            </div>
            {ranks.map((user, i) => (
                <FadeUp
                    key={user.rank || i}
                    delay={i * 0.05}
                    animEnabled={animEnabled}
                    className="flex items-center gap-3 px-4 py-3 border-b border-white/[0.03] last:border-0 hover:bg-white/[0.02] transition-colors"
                >
                    <div className="w-7 text-center shrink-0">
                        {i < 3 ? <span className="text-base">{MEDALS[i]}</span> : <span className="text-xs font-bold text-white/25">#{user.rank}</span>}
                    </div>
                    <div
                        className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 border"
                        style={{ background: `${user.color || "#71717a"}18`, borderColor: `${user.color || "#71717a"}35`, color: user.color || "#fafafa" }}
                    >
                        {user.initial || "@"}
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-white/80 truncate">@{user.username}</p>
                    </div>
                    {user.streak > 0 && (
                        <div className="flex items-center gap-1 shrink-0">
                            <Flame className="h-3 w-3 text-orange-400 fill-orange-400" />
                            <span className="text-[10px] font-bold text-orange-400">{user.streak}d</span>
                        </div>
                    )}
                    <div className="text-right shrink-0">
                        <span className="text-sm font-bold tabular-nums" style={{ color: user.color || "#fafafa" }}>{user.xp.toLocaleString()}</span>
                        <span className="text-[9px] text-white/25 ml-0.5">XP</span>
                    </div>
                </FadeUp>
            ))}
        </div>
    );
}

function GalleryCard({ item, delay = 0, animEnabled = true }) {
    const isSquare = item.height === "short";
    const body = (
        <div className="relative w-full h-full">
            {/* Image */}
            <img
                src={item.img}
                alt={item.title}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.06]"
            />

            {/* Dark gradients at bottom - pure CSS group hover */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent transition-opacity duration-300 group-hover:opacity-0" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

            {/* Info — always visible at bottom */}
            <div className="absolute bottom-0 left-0 right-0 p-3 z-10">
                <p className="text-[11px] font-bold text-white leading-tight truncate">{item.title}</p>
                <p className="text-[9px] text-white/50 truncate">{item.artist}</p>
            </div>

            {/* Like badge */}
            <div
                className="absolute top-2 right-2 flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold z-10"
                style={{ background: "rgba(0,0,0,0.55)", border: "1px solid rgba(255,255,255,0.08)" }}
            >
                <Heart className="h-2.5 w-2.5 text-red-400 fill-red-400" />
                <span className="text-white/70">{item.likes}</span>
            </div>
        </div>
    );

    if (!animEnabled) {
        return (
            <div className="relative rounded-xl overflow-hidden cursor-pointer group" style={{ height: isSquare ? "160px" : "260px" }}>
                {body}
            </div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay, duration: 0.45 }}
            className="relative rounded-xl overflow-hidden cursor-pointer group"
            style={{ height: isSquare ? "160px" : "260px" }}
        >
            {body}
        </motion.div>
    );
}

function GalleryPreview({ cards = GALLERY_ITEMS, animEnabled = true }) {
    const col1 = cards.filter((_, idx) => idx % 3 === 0);
    const col2 = cards.filter((_, idx) => idx % 3 === 1);
    const col3 = cards.filter((_, idx) => idx % 3 === 2);

    return (
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {/* Column 1 */}
            <div className="flex flex-col gap-2 sm:gap-3">
                {col1.map((item, i) => <GalleryCard key={item.id || i} item={item} delay={i * 0.07} animEnabled={animEnabled} />)}
            </div>
            {/* Column 2 */}
            <div className="flex flex-col gap-2 sm:gap-3 mt-6">
                {col2.map((item, i) => <GalleryCard key={item.id || i} item={item} delay={i * 0.07 + 0.05} animEnabled={animEnabled} />)}
            </div>
            {/* Column 3 */}
            <div className="flex flex-col gap-2 sm:gap-3">
                {col3.map((item, i) => <GalleryCard key={item.id || i} item={item} delay={i * 0.07 + 0.1} animEnabled={animEnabled} />)}
            </div>
        </div>
    );
}

function FanWallPreview({ posts = MOCK_POSTS, animEnabled = true }) {
    return (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
            {posts.map((post, i) => {
                const body = (
                    <div className="p-4 rounded-xl border border-white/5 flex flex-col gap-3 hover:border-white/10 transition-all duration-200 bg-white/[0.018] h-full">
                        <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#E8B84B]/30 to-rose-500/20 flex items-center justify-center text-xs font-bold text-white shrink-0 border border-white/10">
                                {post.user ? post.user.charAt(0).toUpperCase() : "?"}
                            </div>
                            <p className="text-xs font-semibold text-white/70 flex-1 truncate">@{post.user}</p>
                            <span className="text-[9px] text-white/20 font-mono shrink-0">{post.time}</span>
                        </div>
                        <div className="flex items-start gap-1.5 flex-1">
                            <Quote className="h-3 w-3 text-[#E8B84B]/40 shrink-0 mt-0.5" />
                            <p className="text-xs text-white/55 leading-relaxed italic">{post.text}</p>
                        </div>
                        <div className="flex items-center gap-1 pt-1 border-t border-white/[0.04]">
                            <Heart className="h-3 w-3 text-red-400/60 fill-red-400/40" />
                            <span className="text-[10px] text-white/30 font-semibold">{post.likes}</span>
                        </div>
                    </div>
                );

                if (!animEnabled) return <div key={post.id || i}>{body}</div>;

                return (
                    <motion.div
                        key={post.id || i}
                        initial={{ opacity: 0, scale: 0.95 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        viewport={{ once: true }}
                        transition={{ delay: i * 0.08 }}
                    >
                        {body}
                    </motion.div>
                );
            })}
        </div>
    );
}

/* ════════════════════════════════════════════════════
   MAIN EXPORT — All Landing Sections
   ════════════════════════════════════════════════════ */
export function LandingSections({ config }) {
    const activeCfg = config || {};
    const animEnabled = activeCfg.animations !== false;
    const { user } = useAuthStore();

    // Visibility flags
    const sMilestones = activeCfg.sections?.milestones !== false;
    const sForum = activeCfg.sections?.forum !== false;
    const sQuiz = activeCfg.sections?.quiz !== false;
    const sLeaderboard = activeCfg.sections?.leaderboard !== false;
    const sGallery = activeCfg.sections?.gallery !== false;
    const sFanwall = activeCfg.sections?.fanwall !== false;
    const sClosingCta = activeCfg.sections?.closingCta !== false && !user;

    // Content overrides
    const milestonesCfg = activeCfg.milestones || {};
    const forumCfg = activeCfg.forum || {};
    const quizCfg = activeCfg.quiz || {};
    const leaderboardCfg = activeCfg.leaderboard || {};
    const galleryCfg = activeCfg.gallery || {};
    const fanwallCfg = activeCfg.fanwall || {};
    const closingCtaCfg = activeCfg.closingCta || {};

    return (
        <div className="flex flex-col w-full">

            {/* ── 01. VERIFIED MILESTONES ── */}
            {sMilestones && (
                <>
                    <div className="w-full h-px" style={{ background: "linear-gradient(to right, transparent, rgba(225,29,72,0.15), transparent)" }} />
                    <section className="py-10 sm:py-20 px-6">
                        <div className="max-w-5xl mx-auto">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-10 lg:gap-16 items-start">
                                <div className="relative flex flex-col gap-4 sm:gap-5 lg:sticky lg:top-24">
                                    <SectionNumber n={1} />
                                    <SectionLabel icon={Trophy} text={milestonesCfg.badge || "Verified Milestones"} color="#E11D48" />
                                    <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight leading-tight">
                                        {milestonesCfg.headingPrefix || "Real achievements,"}<br />
                                        <span className="text-[#E11D48]">{milestonesCfg.headingRed || "fact checked"}</span> {milestonesCfg.headingSuffix || "by the community."}
                                    </h2>
                                    <p className="text-sm text-white/45 leading-relaxed max-w-md">
                                        {milestonesCfg.subheading || "Every milestone here is verified. No rumors, no exaggerated claims. Just documented proof of Emiway's journey from underground battles to record-breaking numbers."}
                                    </p>
                                    <div className="flex flex-wrap gap-2">
                                        {(milestonesCfg.tags || ["Stream Records", "Chart Positions", "Charity Work", "Awards", "Concert Milestones"]).map(tag => (
                                            <span key={tag} className="text-[10px] font-semibold px-3 py-1 rounded-full bg-white/[0.04] border border-white/8 text-white/40">{tag}</span>
                                        ))}
                                    </div>
                                    <div className="flex flex-col gap-1.5 pt-2">
                                        <PrimaryCtaLink to={milestonesCfg.cta?.href || "/archive"}>
                                            {milestonesCfg.cta?.text || "Browse the Archive"}
                                        </PrimaryCtaLink>
                                    </div>
                                </div>
                                <MilestonesPreview items={milestonesCfg.items} animEnabled={animEnabled} />
                            </div>
                        </div>
                    </section>
                </>
            )}

            {/* ── 02. COMMUNITY FORUM ── */}
            {sForum && (
                <>
                    <div className="w-full h-px" style={{ background: "linear-gradient(to right, transparent, rgba(225,29,72,0.15), transparent)" }} />
                    <section className="py-10 sm:py-20 px-6" style={{ background: "rgba(255,255,255,0.01)" }}>
                        <div className="max-w-5xl mx-auto">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-10 lg:gap-16 items-start">
                                <ForumPreview threads={forumCfg.threads} animEnabled={animEnabled} />
                                <div className="relative flex flex-col gap-4 sm:gap-5 lg:sticky lg:top-24 order-1 lg:order-2">
                                    <SectionNumber n={2} />
                                    <SectionLabel icon={MessageSquare} text={forumCfg.badge || "Community Forum"} color="#E11D48" />
                                    <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight leading-tight">
                                        {forumCfg.headingPrefix || "Talk to fans who"}<br />
                                        <span className="text-[#E11D48]">{forumCfg.headingRed || "actually know"}</span> {forumCfg.headingSuffix || "the facts."}
                                    </h2>
                                    <p className="text-sm text-white/45 leading-relaxed max-w-md">
                                        {forumCfg.subheading || "The BKP Forum is where real conversations happen. Discuss lyrics, share theories, debate milestones and connect with fans worldwide — all in one place."}
                                    </p>
                                    <div className="grid grid-cols-2 gap-3">
                                        {(forumCfg.stats || [
                                            { icon: "users", label: "Active Members", val: "10k+" },
                                            { icon: "messages", label: "Discussions", val: "2k+" },
                                            { icon: "flame", label: "Hot Topics Daily", val: "50+" },
                                            { icon: "award", label: "Verified Contributors", val: "200+" },
                                        ]).map(({ icon, label, val }) => {
                                            const IconComponent = getIconComponent(icon);
                                            return (
                                                <div key={label} className="p-3 rounded-xl border border-white/5 bg-white/[0.02]">
                                                    <div className="flex items-center gap-1.5 mb-1">
                                                        <IconComponent className="h-3 w-3 text-[#E11D48]/60" />
                                                        <span className="text-[9px] text-white/30 uppercase tracking-wider font-semibold">{label}</span>
                                                    </div>
                                                    <p className="text-lg font-black text-white">{val}</p>
                                                </div>
                                            );
                                        })}
                                    </div>
                                    <div className="flex flex-col gap-1.5 pt-1">
                                        <PrimaryCtaLink to={forumCfg.cta?.href || "/forum"}>{forumCfg.cta?.text || "Browse the Forum"}</PrimaryCtaLink>
                                        <SecondaryLink to={forumCfg.secondaryCta?.href || "/login"}>{forumCfg.secondaryCta?.text || "Create a free account to post"}</SecondaryLink>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>
                </>
            )}

            {/* ── 03. BKP QUIZ ── */}
            {sQuiz && (
                <>
                    <div className="w-full h-px" style={{ background: "linear-gradient(to right, transparent, rgba(225,29,72,0.15), transparent)" }} />
                    <section className="py-10 sm:py-20 px-6">
                        <div className="max-w-5xl mx-auto">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-10 lg:gap-16 items-center">
                                <div className="relative flex flex-col gap-4 sm:gap-5">
                                    <SectionNumber n={3} />
                                    <SectionLabel icon={CheckSquare} text={quizCfg.badge || "BKP Quiz"} color="#E11D48" />
                                    <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight leading-tight">
                                        {quizCfg.headingPrefix || "How well do you"}<br />
                                        {quizCfg.headingSuffix || "really know"} <span className="text-[#E11D48]">{quizCfg.headingRed || "Emiway?"}</span>
                                    </h2>
                                    <p className="text-sm text-white/45 leading-relaxed max-w-md">
                                        {quizCfg.subheading || "Test your knowledge with 100+ questions covering his full discography, lyrics, career moments, live shows and charity work. Earn XP and climb the leaderboard."}
                                    </p>
                                    <div className="flex flex-col gap-2 pt-1">
                                        {(quizCfg.stats || [
                                            { label: "100+ Questions", desc: "Across multiple categories" },
                                            { label: "+50 XP Per Answer", desc: "Contributes to your rank" },
                                            { label: "3 Difficulty Levels", desc: "Beginner to Hardcore fan" },
                                        ]).map(({ label, desc }) => (
                                            <div key={label} className="flex items-center gap-3 py-2 border-b border-white/[0.04] last:border-0">
                                                <div className="w-1.5 h-1.5 rounded-full bg-[#E11D48]/60 shrink-0" />
                                                <div>
                                                    <p className="text-xs font-bold text-white/70">{label}</p>
                                                    <p className="text-[10px] text-white/30">{desc}</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="flex flex-col gap-1.5 pt-2">
                                        <PrimaryCtaLink to={quizCfg.cta?.href || "/quiz"}>{quizCfg.cta?.text || "Start the Quiz"}</PrimaryCtaLink>
                                        <SecondaryLink to={quizCfg.secondaryCta?.href || "/leaderboard"}>{quizCfg.secondaryCta?.text || "See top scorers"}</SecondaryLink>
                                    </div>
                                </div>
                                <QuizPreview question={quizCfg.sampleQuestion} animEnabled={animEnabled} />
                            </div>
                        </div>
                    </section>
                </>
            )}

            {/* ── 04. LEADERBOARD ── */}
            {sLeaderboard && (
                <>
                    <div className="w-full h-px" style={{ background: "linear-gradient(to right, transparent, rgba(225,29,72,0.15), transparent)" }} />
                    <section className="py-10 sm:py-20 px-6" style={{ background: "rgba(255,255,255,0.01)" }}>
                        <div className="max-w-5xl mx-auto">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-10 lg:gap-16 items-start">
                                <LeaderboardPreview ranks={leaderboardCfg.ranks} animEnabled={animEnabled} />
                                <div className="relative flex flex-col gap-4 sm:gap-5 lg:sticky lg:top-24 order-1 lg:order-2">
                                    <SectionNumber n={4} />
                                    <SectionLabel icon={TrendingUp} text={leaderboardCfg.badge || "Leaderboard"} color="#E11D48" />
                                    <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight leading-tight">
                                        {leaderboardCfg.headingPrefix || "Earn your rank among"}<br />
                                        <span className="text-[#E11D48]">{leaderboardCfg.headingRed || "the top fans."}</span> {leaderboardCfg.headingSuffix || ""}
                                    </h2>
                                    <p className="text-sm text-white/45 leading-relaxed max-w-md">
                                        {leaderboardCfg.subheading || "Every quiz you complete, every post you make, every streak you keep adds to your XP. Rise through the ranks and show the community who the real BKP fans are."}
                                    </p>
                                    <div className="flex flex-col gap-2 pt-1">
                                        {(leaderboardCfg.badgeLevels || [
                                            { label: "Newcomer", color: "#71717a", xp: "0 XP" },
                                            { label: "Street Fan", color: "#3b82f6", xp: "1,000 XP" },
                                            { label: "BKP Member", color: "#a855f7", xp: "5,000 XP" },
                                            { label: "Bantai Elite", color: "#E11D48", xp: "15,000 XP" },
                                        ]).map(({ label, color, xp }) => (
                                            <div key={label} className="flex items-center gap-3">
                                                <div className="w-2 h-2 rounded-full shrink-0" style={{ background: color }} />
                                                <span className="text-xs font-semibold" style={{ color }}>{label}</span>
                                                <div className="flex-1 h-px" style={{ background: `${color}20` }} />
                                                <span className="text-[10px] font-mono text-white/25">{xp}</span>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="flex flex-col gap-1.5 pt-2">
                                        <PrimaryCtaLink to={leaderboardCfg.cta?.href || "/leaderboard"}>{leaderboardCfg.cta?.text || "View Leaderboard"}</PrimaryCtaLink>
                                        <SecondaryLink to={leaderboardCfg.secondaryCta?.href || "/quiz"}>{leaderboardCfg.secondaryCta?.text || "Earn XP now"}</SecondaryLink>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>
                </>
            )}

            {/* ── 05. ARTWORK GALLERY ── */}
            {sGallery && (
                <>
                    <div className="w-full h-px" style={{ background: "linear-gradient(to right, transparent, rgba(225,29,72,0.15), transparent)" }} />
                    <section className="py-10 sm:py-20 px-6">
                        <div className="max-w-5xl mx-auto">
                            <div className="text-center mb-6 sm:mb-10">
                                <div className="relative flex flex-col items-center gap-4">
                                    <SectionNumber n={5} />
                                    <SectionLabel icon={Palette} text={galleryCfg.badge || "Artwork Gallery"} color="#E11D48" />
                                    <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight leading-tight text-center">
                                        {galleryCfg.headingPrefix || "Fan art that captures the"}<br />
                                        <span className="text-[#E11D48]">{galleryCfg.headingRed || "BKP spirit."}</span> {galleryCfg.headingSuffix || ""}
                                    </h2>
                                    <p className="text-sm text-white/40 leading-relaxed max-w-lg">
                                        {galleryCfg.subheading || "A growing collection of original fan art from the community. Every piece is reviewed, credited and archived."}
                                    </p>
                                </div>
                            </div>

                            <FadeUp delay={0.1} animEnabled={animEnabled} className="flex justify-center items-center w-full py-2 sm:py-8 overflow-visible">
                                <div className="scale-[0.65] xs:scale-75 sm:scale-100 origin-center flex items-center justify-center h-[180px] xs:h-[210px] sm:h-[280px]">
                                    <BounceCards
                                        className="custom-bounceCards"
                                        images={(() => {
                                            const FALLBACKS = [
                                                "https://picsum.photos/seed/bkp1/400/400?grayscale",
                                                "https://picsum.photos/seed/bkp2/400/400?grayscale",
                                                "https://picsum.photos/seed/bkp3/400/400?grayscale",
                                                "https://picsum.photos/seed/bkp4/400/400?grayscale",
                                                "https://picsum.photos/seed/bkp5/400/400?grayscale",
                                            ];
                                            const uploaded = (galleryCfg.cards || [])
                                                .map(c => c.img)
                                                .filter(url => url && url.startsWith("http"));
                                            return Array.from({ length: 5 }, (_, i) => uploaded[i] || FALLBACKS[i]);
                                        })()}
                                        cardData={(() => {
                                            const cards = galleryCfg.cards || GALLERY_ITEMS;
                                            return Array.from({ length: 5 }, (_, i) => {
                                                const c = cards[i];
                                                if (!c) return {};
                                                return {
                                                    title: c.title,
                                                    artist: c.artist,
                                                    tag: c.tag ? c.tag : (c.height === "tall" ? "Featured" : undefined),
                                                    tagColor: c.tagColor || "#E8B84B",
                                                    likes: c.likes,
                                                };
                                            });
                                        })()}
                                        containerWidth={500}
                                        containerHeight={280}
                                        animationDelay={0.5}
                                        animationStagger={0.08}
                                        easeType="elastic.out(1, 0.5)"
                                        transformStyles={[
                                            "rotate(5deg) translate(-150px)",
                                            "rotate(0deg) translate(-70px)",
                                            "rotate(-5deg)",
                                            "rotate(5deg) translate(70px)",
                                            "rotate(-5deg) translate(150px)"
                                        ]}
                                        enableHover={true}
                                    />
                                </div>
                            </FadeUp>

                            <div className="flex flex-col items-center gap-2 mt-4 sm:mt-8">
                                <PrimaryCtaLink to={galleryCfg.cta?.href || "/gallery"}>{galleryCfg.cta?.text || "Browse the Gallery"}</PrimaryCtaLink>
                                <SecondaryLink to={galleryCfg.secondaryCta?.href || "/gallery"}>{galleryCfg.secondaryCta?.text || "Submit your own artwork"}</SecondaryLink>
                            </div>
                        </div>
                    </section>
                </>
            )}

            {/* ── 06. FAN WALL ── */}
            {sFanwall && (
                <>
                    <div className="w-full h-px" style={{ background: "linear-gradient(to right, transparent, rgba(225,29,72,0.15), transparent)" }} />
                    <section className="py-10 sm:py-20 px-6" style={{ background: "rgba(255,255,255,0.01)" }}>
                        <div className="max-w-5xl mx-auto">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-10 lg:gap-16 items-start">
                                <div className="relative flex flex-col gap-4 sm:gap-5 lg:sticky lg:top-24">
                                    <SectionNumber n={6} />
                                    <SectionLabel icon={Quote} text={fanwallCfg.badge || "Fan Wall"} color="#E11D48" />
                                    <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight leading-tight">
                                        {fanwallCfg.headingPrefix || "A wall built by"}<br />
                                        <span className="text-[#E11D48]">{fanwallCfg.headingRed || "fans, for fans."}</span> {fanwallCfg.headingSuffix || ""}
                                    </h2>
                                    <p className="text-sm text-white/45 leading-relaxed max-w-md">
                                        {fanwallCfg.subheading || "Share your thoughts, concert experiences, favorite lyrics and anything Emiway-related. The Fan Wall is a real-time space where the community speaks freely."}
                                    </p>
                                    <div className="flex flex-col gap-3 pt-2">
                                        {(fanwallCfg.features || [
                                            { icon: "users", text: "Open to all registered members" },
                                            { icon: "heart", text: "Like and reply to posts from other fans" },
                                            { icon: "shield", text: "Moderated to keep conversations respectful" },
                                            { icon: "zap", text: "Real-time updates as new posts come in" },
                                        ]).map(({ icon, text }) => {
                                            const IconComponent = getIconComponent(icon);
                                            return (
                                                <div key={text} className="flex items-center gap-3">
                                                    <div className="w-7 h-7 rounded-lg bg-[#E11D48]/10 border border-[#E11D48]/15 flex items-center justify-center shrink-0">
                                                        <IconComponent className="h-3.5 w-3.5 text-[#E11D48]/70" />
                                                    </div>
                                                    <p className="text-sm text-white/50">{text}</p>
                                                </div>
                                            );
                                        })}
                                    </div>
                                    <div className="flex flex-col gap-1.5 pt-2">
                                        <PrimaryCtaLink to={fanwallCfg.cta?.href || "/fan-wall"}>{fanwallCfg.cta?.text || "Visit the Fan Wall"}</PrimaryCtaLink>
                                    </div>
                                </div>
                                <FanWallPreview posts={fanwallCfg.posts} animEnabled={animEnabled} />
                            </div>
                        </div>
                    </section>
                </>
            )}

            {/* ── CLOSING CTA BANNER ── */}
            {sClosingCta && (
                <>
                    <div className="w-full h-px" style={{ background: "linear-gradient(to right, transparent, rgba(225,29,72,0.15), transparent)" }} />
                    <section className="py-10 sm:py-24 px-6">
                        <div className="max-w-3xl mx-auto text-center">
                            <div
                                className="relative rounded-3xl border border-white/8 p-8 sm:p-12 overflow-hidden"
                                style={{ background: "linear-gradient(135deg, rgba(225,29,72,0.04) 0%, rgba(255,255,255,0.01) 50%, rgba(225,29,72,0.03) 100%)" }}
                            >
                                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-32 rounded-full pointer-events-none" style={{ background: "radial-gradient(circle, rgba(225,29,72,0.1) 0%, transparent 70%)" }} />

                                <div className="relative z-10 flex flex-col items-center gap-4 sm:gap-5">
                                    <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#E11D48]/10 border border-[#E11D48]/20">
                                        <span className="relative flex h-1.5 w-1.5">
                                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E11D48] opacity-75" />
                                            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#E11D48]" />
                                        </span>
                                        <span className="text-[10px] font-bold uppercase tracking-widest text-[#E11D48]">{closingCtaCfg.badge || "Active Community"}</span>
                                    </div>

                                    <h2 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-tight text-center">
                                        {closingCtaCfg.headingPrefix || "Become part of"}<br />
                                        <span className="text-[#E11D48]">{closingCtaCfg.headingRed || "Bantai Ki Public."}</span> {closingCtaCfg.headingSuffix || ""}
                                    </h2>

                                    <p className="text-sm sm:text-base text-white/40 max-w-md leading-relaxed text-center">
                                        {closingCtaCfg.subheading || "Join thousands of fans who archive the truth, celebrate milestones and keep the BKP culture alive. Create a free account and start contributing today."}
                                    </p>

                                    <div className="flex flex-col sm:flex-row items-center gap-3 pt-2 w-full sm:w-auto justify-center">
                                        <Link
                                            to={closingCtaCfg.cta?.href || "/login"}
                                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 h-12 rounded-xl bg-[#E11D48] text-white font-black text-sm hover:bg-[#c0153b] transition-colors shadow-lg shadow-rose-500/15"
                                        >
                                            {closingCtaCfg.cta?.text || "Create Free Account"}
                                            <ArrowRight className="h-4 w-4" />
                                        </Link>
                                        <Link
                                            to={closingCtaCfg.secondaryCta?.href || "/archive"}
                                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 h-12 rounded-xl border border-white/10 bg-white/[0.03] text-white font-semibold text-sm hover:bg-white/[0.07] transition-colors"
                                        >
                                            {closingCtaCfg.secondaryCta?.text || "Explore Without Account"}
                                            <ChevronRight className="h-4 w-4" />
                                        </Link>
                                    </div>

                                    <p className="text-[11px] text-white/20">Free forever. No ads. Built by fans.</p>
                                </div>
                            </div>
                        </div>
                    </section>
                </>
            )}
        </div>
    );
}

/* ════════════════════════════════════════════════════
   PAGE BACKGROUND wrapper component
   ════════════════════════════════════════════════════ */
export function PageBackground({ children }) {
    return (
        <div className="min-h-screen bg-[#09090B] text-white relative overflow-x-clip selection:bg-[#E11D48]/30 selection:text-white">
            {/* Ambient visual overlay grids/glows */}
            <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none z-0"
                style={{
                    background: `
                        radial-gradient(ellipse 80% 50% at 50% -10%, rgba(225,29,72,0.12) 0%, transparent 60%),
                        radial-gradient(ellipse 50% 50% at 90% 80%, rgba(225,29,72,0.06) 0%, transparent 50%),
                        radial-gradient(ellipse 40% 40% at 10% 40%, rgba(225,29,72,0.04) 0%, transparent 40%)
                    `
                }}
            />
            {/* Ambient noise layer */}
            <div
                aria-hidden="true"
                className="absolute inset-0 opacity-[0.02] pointer-events-none z-0"
                style={{
                    backgroundImage: "radial-gradient(rgba(255,255,255,.4) 1px, transparent 1px)",
                    backgroundSize: "20px 20px"
                }}
            />
            <div className="relative z-10 w-full">
                {children}
            </div>
        </div>
    );
}

import { createPortal } from "react-dom";

/* ════════════════════════════════════════════════════
   ANDROID APP ALERT — Floating sticky banner
   Pass downloadRef pointing to your APK section div
   ════════════════════════════════════════════════════ */
export function AndroidAppAlert({ downloadRef }) {
    const isNative = Capacitor.isNativePlatform();
    const [visible, setVisible] = useState(!isNative);
    const [dismissed, setDismissed] = useState(false);
    const dismissedRef = useRef(false);
    const { toast: streakToast } = useStreakToastStore();
    const isStreakVisible = !!streakToast;

    // Track dismissed state via ref to avoid stale closure in useEffect
    useEffect(() => {
        dismissedRef.current = dismissed;
    }, [dismissed]);

    // Scroll and resize listener to hide the banner once the download section is in view
    useEffect(() => {
        if (isNative) return;

        const checkVisibility = () => {
            if (dismissedRef.current) {
                setVisible(false);
                return;
            }

            const target = downloadRef?.current;
            if (!target) {
                setVisible(true);
                return;
            }

            const rect = target.getBoundingClientRect();
            const isInView = rect.top < window.innerHeight * 0.9 && rect.bottom > 0;
            const isNearTop = window.scrollY < 300;

            if (isInView && !isNearTop) {
                setVisible(false);
            } else {
                setVisible(true);
            }
        };

        // Run initially after layout settles
        const timer = setTimeout(checkVisibility, 200);

        window.addEventListener("scroll", checkVisibility, { passive: true });
        window.addEventListener("resize", checkVisibility, { passive: true });

        return () => {
            clearTimeout(timer);
            window.removeEventListener("scroll", checkVisibility);
            window.removeEventListener("resize", checkVisibility);
        };
    }, [downloadRef, isNative]);

    const handleDismiss = (e) => {
        e.stopPropagation();
        setDismissed(true);
        setVisible(false);
    };

    const handleScrollToDownload = () => {
        if (downloadRef?.current) {
            downloadRef.current.scrollIntoView({ behavior: "smooth" });
            setDismissed(true);
            setVisible(false);
        }
    };

    if (typeof document === "undefined") return null;

    return createPortal(
        <AnimatePresence>
            {visible && !dismissed && !isStreakVisible && (
                <motion.div
                    initial={{ y: 50, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: 50, opacity: 0 }}
                    className="fixed bottom-6 left-6 right-6 sm:left-auto sm:right-6 sm:w-96 z-[9999] pointer-events-auto"
                >
                    <div
                        onClick={handleScrollToDownload}
                        onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                                handleScrollToDownload();
                            }
                        }}
                        role="button"
                        tabIndex={0}
                        aria-label="View android app download section"
                        className="group relative p-4 rounded-2xl border border-white/10 bg-zinc-950/45 backdrop-blur-xl shadow-[0_8px_32px_0_rgba(0,0,0,0.5)] flex gap-3.5 items-center cursor-pointer hover:border-[#E8B84B]/40 hover:-translate-y-1.5 hover:shadow-[0_12px_40px_rgba(232,184,75,0.12)] hover:bg-zinc-900/60 transition-all duration-300 text-left outline-none focus-visible:border-[#E8B84B]/50 overflow-hidden"
                    >
                        {/* Subtle background glow sweep on hover */}
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#E8B84B]/5 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out" />

                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#E8B84B]/20 to-rose-500/10 border border-white/10 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6">
                            <Smartphone className="h-5 w-5 text-[#E8B84B]" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-white/90 leading-tight mb-0.5 transition-colors group-hover:text-[#E8B84B]">HailBantai Android App</p>
                            <p className="text-[10px] text-white/50 leading-snug">Download the official app for verified lyrics, live forum feeds & instant push notifications.</p>
                        </div>
                        <button
                            type="button"
                            onClick={handleDismiss}
                            aria-label="Dismiss alert"
                            className="w-6 h-6 rounded-full flex items-center justify-center bg-white/5 border border-white/10 hover:bg-rose-500/20 hover:border-rose-500/30 text-white/50 hover:text-rose-400 hover:rotate-90 transition-all duration-300 shrink-0 outline-none relative z-10"
                        >
                            <X className="h-3 w-3" />
                        </button>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>,
        document.body
    );
}