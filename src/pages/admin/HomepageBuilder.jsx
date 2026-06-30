import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence, Reorder } from "framer-motion";
import {
  GripVertical, Trash2, Eye, EyeOff, Save,
  Plus, CheckCircle2, RotateCcw,
  Shield, Award, Users, Zap, ChevronDown,
  Loader2, LayoutDashboard, Type, BarChart3,
  Smartphone, UploadCloud, ChevronLeft, ChevronRight, Sliders, Check, X, Sparkles, Flame, RefreshCcw,
  Pencil, Star, MessageSquare, CheckSquare, Quote, Palette, ArrowRight, ShieldCheck, HelpCircle, Trophy
} from "lucide-react";
import { useToast } from "@/context/ToastContext";
import { databases } from "@/lib/appwrite";
import { apkService } from "@/services/updates/apkService";
import { mockupService } from "@/services/updates/mockupService";
import { SmartphoneMockup } from "@/components/landing/SmartphoneMockup";
import { updateLogsService } from "@/services/updates/updateLogsService";

/* ─── Defaults ────────────────────────────────────────────── */
const DEFAULT_CONFIG = {
  animations: true,
  sections: {
    hero: true,
    milestones: true,
    forum: true,
    quiz: true,
    leaderboard: true,
    gallery: true,
    fanwall: true,
    closingCta: true,
  },
  hero: {
    badge: "THE BIGGEST INDIAN HIPHOP FAN COMMUNITY",
    heading: "HAIL BANTAI",
    subheading: "Showcasing milestones, achievements, charity work, and verified facts. Built by the fans, for the culture.",
    ctaPrimary: { text: "Explore Archive", href: "/archive" },
    ctaSecondary: { text: "Take the Quiz", href: "/quiz" },
    showStats: true,
    stats: [
      { value: "500+", label: "Verified Proofs" },
      { value: "10K+", label: "Community Members" },
      { value: "50M+", label: "Streams Tracked" },
      { value: "100+", label: "Quiz Questions" },
    ]
  },
  milestones: {
    badge: "Verified Milestones",
    headingRed: "fact checked",
    headingPrefix: "Real achievements,",
    headingSuffix: "by the community.",
    subheading: "Every milestone here is verified. No rumors, no exaggerated claims. Just documented proof of Emiway's journey from underground battles to record-breaking numbers.",
    cta: { text: "Browse the Archive", href: "/archive" },
    tags: ["Stream Records", "Chart Positions", "Charity Work", "Awards", "Concert Milestones"],
    items: [
      {
        id: "m1",
        date: "Mar 2024",
        title: "100 Million YouTube Subscribers",
        desc: "Bantai Ki Public crossed the historic 100M mark on YouTube, making Emiway one of the most subscribed independent artists in Asia.",
        icon: "trophy",
        color: "#facc15",
        tag: "Record",
      },
      {
        id: "m2",
        date: "Jan 2024",
        title: "Spotify Billion Stream Club",
        desc: "Total streams across all platforms exceeded 1 billion, placing him among India's biggest independent music acts.",
        icon: "star",
        color: "#E8B84B",
        tag: "Stream Milestone",
      },
      {
        id: "m3",
        date: "Dec 2023",
        title: "Charity Drive — 500 Families Supported",
        desc: "During winter, Emiway ran a verified charity campaign that helped 500 families across Mumbai and Pune.",
        icon: "heart",
        color: "#E11D48",
        tag: "Charity",
      },
    ]
  },
  forum: {
    badge: "Community Forum",
    headingRed: "actually know",
    headingPrefix: "Talk to fans who",
    headingSuffix: "the facts.",
    subheading: "The BKP Forum is where real conversations happen. Discuss lyrics, share theories, debate milestones and connect with fans worldwide — all in one place.",
    cta: { text: "Browse the Forum", href: "/forum" },
    secondaryCta: { text: "Create a free account to post", href: "/login" },
    stats: [
      { icon: "users", label: "Active Members", val: "10k+" },
      { icon: "messages", label: "Discussions", val: "2k+" },
      { icon: "flame", label: "Hot Topics Daily", val: "50+" },
      { icon: "award", label: "Verified Contributors", val: "200+" },
    ],
    threads: [
      {
        id: "t1",
        flair: "Discussion",
        flairColor: "#E8B84B",
        title: "Emiway's journey from underground to mainstream — what changed?",
        author: "bantai_og",
        replies: 47,
        hot: true,
      },
      {
        id: "t2",
        flair: "Fan Theory",
        flairColor: "#a855f7",
        title: "Hidden meanings in the Machayenge lyrics that nobody talks about",
        author: "lyric_decoder",
        replies: 31,
        hot: false,
      },
      {
        id: "t3",
        flair: "Milestone",
        flairColor: "#22c55e",
        title: "100M streams on Spotify — let us celebrate this properly",
        author: "streamcount_fan",
        replies: 88,
        hot: true,
      },
    ]
  },
  quiz: {
    badge: "BKP Quiz",
    headingRed: "Emiway?",
    headingPrefix: "How well do you",
    headingSuffix: "really know",
    subheading: "Test your knowledge with 100+ questions covering his full discography, lyrics, career moments, live shows and charity work. Earn XP and climb the leaderboard.",
    cta: { text: "Start the Quiz", href: "/quiz" },
    secondaryCta: { text: "See top scorers", href: "/leaderboard" },
    stats: [
      { label: "100+ Questions", desc: "Across multiple categories" },
      { label: "+50 XP Per Answer", desc: "Contributes to your rank" },
      { label: "3 Difficulty Levels", desc: "Beginner to Hardcore fan" },
    ],
    sampleQuestion: {
      question: "Which year did Emiway Bantai release his debut album Pata Nahi?",
      options: ["2016", "2018", "2020", "2022"],
      correct: 1,
    }
  },
  leaderboard: {
    badge: "Leaderboard",
    headingRed: "the top fans.",
    headingPrefix: "Earn your rank among",
    headingSuffix: "",
    subheading: "Every quiz you complete, every post you make, every streak you keep adds to your XP. Rise through the ranks and show the community who the real BKP fans are.",
    cta: { text: "View Leaderboard", href: "/leaderboard" },
    secondaryCta: { text: "Earn XP now", href: "/quiz" },
    badgeLevels: [
      { label: "Newcomer", color: "#71717a", xp: "0 XP" },
      { label: "Street Fan", color: "#3b82f6", xp: "1,000 XP" },
      { label: "BKP Member", color: "#a855f7", xp: "5,000 XP" },
      { label: "Bantai Elite", color: "#E11D48", xp: "15,000 XP" },
    ],
    ranks: [
      { rank: 1, username: "bantai_king", xp: 18450, streak: 42, initial: "B", color: "#facc15" },
      { rank: 2, username: "emiway_og99", xp: 15200, streak: 28, initial: "E", color: "#94a3b8" },
      { rank: 3, username: "bkp_verified", xp: 12800, streak: 19, initial: "V", color: "#f97316" },
      { rank: 4, username: "streetfan007", xp: 9600, streak: 7, initial: "S", color: "#71717a" },
      { rank: 5, username: "lyric_master", xp: 7400, streak: 3, initial: "L", color: "#71717a" },
    ]
  },
  gallery: {
    badge: "Artwork Gallery",
    headingRed: "BKP spirit.",
    headingPrefix: "Fan art that captures the",
    headingSuffix: "",
    subheading: "A growing collection of original fan art from the community. Every piece is reviewed, credited and archived.",
    cta: { text: "Browse the Gallery", href: "/gallery" },
    secondaryCta: { text: "Submit your own artwork", href: "/gallery" },
    cards: [
      { id: "g1", img: "https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?q=80&w=400&auto=format&fit=crop", title: "Street Legend", artist: "@bantai_arts", likes: 284, height: "tall" },
      { id: "g2", img: "https://images.unsplash.com/photo-1513364776144-60967b0f800f?q=80&w=400&auto=format&fit=crop", title: "Gold Era", artist: "@ink_drop", likes: 197, height: "short" },
      { id: "g3", img: "https://images.unsplash.com/photo-1498038432885-c6f3f1b912ee?q=80&w=400&auto=format&fit=crop", title: "BKP Forever", artist: "@fan_pixel", likes: 341, height: "short" },
      { id: "g4", img: "https://images.unsplash.com/photo-1549490349-8643362247b5?q=80&w=400&auto=format&fit=crop", title: "Mic Drop", artist: "@riser_art", likes: 156, height: "short" },
      { id: "g5", img: "https://images.unsplash.com/photo-1541701494587-cb58502866ab?q=80&w=400&auto=format&fit=crop", title: "Mumbai Nights", artist: "@desi_draw", likes: 223, height: "tall" },
    ]
  },
  fanwall: {
    badge: "Fan Wall",
    headingRed: "fans, for fans.",
    headingPrefix: "A wall built by",
    headingSuffix: "",
    subheading: "Share your thoughts, concert experiences, favorite lyrics and anything Emiway-related. The Fan Wall is a real-time space where the community speaks freely.",
    cta: { text: "Visit the Fan Wall", href: "/fan-wall" },
    features: [
      { icon: "users", text: "Open to all registered members" },
      { icon: "heart", text: "Like and reply to posts from other fans" },
      { icon: "shield", text: "Moderated to keep conversations respectful" },
      { icon: "zap", text: "Real-time updates as new posts come in" },
    ],
    posts: [
      { id: "p1", user: "bantai_kid", text: "Just got BKP merch delivered. The quality is insane. Respect!", likes: 34, time: "2h ago" },
      { id: "p2", user: "emiway_forever", text: "Machayenge literally changed how I look at life. No cap.", likes: 87, time: "4h ago" },
      { id: "p3", user: "street_archive", text: "Fact checking every claim on this platform is such a great idea. Love this community.", likes: 21, time: "6h ago" },
      { id: "p4", user: "fan_from_pune", text: "Attended the concert last night. Unbelievable energy. BKP for life!", likes: 112, time: "1d ago" },
    ]
  },
  closingCta: {
    badge: "Active Community",
    headingRed: "Bantai Ki Public.",
    headingPrefix: "Become part of",
    headingSuffix: "",
    subheading: "Join thousands of fans who archive the truth, celebrate milestones and keep the BKP culture alive. Create a free account and start contributing today.",
    cta: { text: "Create Free Account", href: "/login" },
    secondaryCta: { text: "Explore Without Account", href: "/archive" }
  }
};

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLLECTION_ID = import.meta.env.VITE_APPWRITE_COLLECTION_HOMEPAGE_CONFIG || "homepage_config";
const DOC_ID = "settings";

function FieldGroup({ label, children }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
      <label style={{
        fontFamily: "'DM Mono', monospace",
        fontSize: "10px",
        fontWeight: 500,
        textTransform: "uppercase",
        letterSpacing: "0.1em",
        color: "rgba(255, 255, 255, 0.35)",
        display: "block"
      }}>
        {label}
      </label>
      {children}
    </div>
  );
}

function StyledInput({ focusedField, setFocusedField, id, ...props }) {
  return (
    <input
      {...props}
      onFocus={() => setFocusedField && setFocusedField(id)}
      onBlur={() => setFocusedField && setFocusedField(null)}
      style={{
        height: "36px",
        width: "100%",
        boxSizing: "border-box",
        background: "rgba(255, 255, 255, 0.05)",
        border: focusedField === id ? "1px solid #E8B84B" : "1px solid rgba(255, 255, 255, 0.1)",
        borderRadius: "8px",
        padding: "8px 12px",
        color: "#fff",
        fontSize: "13px",
        outline: "none",
        transition: "border-color 0.15s ease",
        fontFamily: "'Inter', sans-serif"
      }}
    />
  );
}

const getPublicIdFromUrl = (url) => {
  if (!url || !url.includes("cloudinary.com")) return null;
  try {
    const parts = url.split("/");
    const idx = parts.indexOf("upload");
    if (idx === -1) return null;
    return parts.slice(idx + 2).join("/").replace(/\.[^/.]+$/, "");
  } catch { return null; }
};

const deleteFromCloudinary = async (publicId) => {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
  const apiKey = import.meta.env.VITE_CLOUDINARY_API_KEY;
  const apiSecret = import.meta.env.VITE_CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return;
  const timestamp = Math.round(Date.now() / 1000);
  try {
    const msgBuffer = new TextEncoder().encode(`public_id=${publicId}&timestamp=${timestamp}${apiSecret}`);
    const hashBuffer = await window.crypto.subtle.digest("SHA-1", msgBuffer);
    const signature = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, "0")).join("");
    const fd = new FormData();
    fd.append("public_id", publicId); fd.append("api_key", apiKey);
    fd.append("timestamp", String(timestamp)); fd.append("signature", signature);
    await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, { method: "POST", body: fd });
  } catch (err) {
    console.error("Cloudinary destroy error:", err);
  }
};

function TagEditor({ tags = [], onChange, placeholder }) {
  const [inputValue, setInputValue] = useState("");
  const [focused, setFocused] = useState(false);
  const inputRef = useRef(null);

  const addTag = (val) => {
    const trimmed = val.trim().replace(/,/g, "");
    if (trimmed && !tags.includes(trimmed)) {
      onChange([...tags, trimmed]);
    }
    setInputValue("");
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(inputValue);
    } else if (e.key === "Backspace" && !inputValue && tags.length > 0) {
      e.preventDefault();
      onChange(tags.slice(0, -1));
    }
  };

  const removeTag = (indexToRemove) => {
    onChange(tags.filter((_, idx) => idx !== indexToRemove));
  };

  return (
    <div 
      onClick={() => inputRef.current?.focus()}
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "6px",
        minHeight: "38px",
        width: "100%",
        boxSizing: "border-box",
        background: "rgba(255, 255, 255, 0.05)",
        border: focused ? "1px solid #E8B84B" : "1px solid rgba(255, 255, 255, 0.1)",
        borderRadius: "8px",
        padding: "6px 12px",
        cursor: "text",
        transition: "border-color 0.15s ease",
      }}
    >
      {tags.map((tag, idx) => (
        <span 
          key={idx}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            background: "rgba(232, 184, 75, 0.1)",
            border: "1px solid rgba(232, 184, 75, 0.2)",
            borderRadius: "6px",
            padding: "2px 8px",
            color: "#E8B84B",
            fontSize: "12px",
            fontWeight: 500,
            userSelect: "none"
          }}
        >
          {tag}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              removeTag(idx);
            }}
            style={{
              border: "none",
              background: "transparent",
              color: "#E8B84B",
              cursor: "pointer",
              fontSize: "10px",
              padding: "0 2px",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              opacity: 0.6
            }}
            onMouseEnter={e => e.currentTarget.style.opacity = 1}
            onMouseLeave={e => e.currentTarget.style.opacity = 0.6}
          >
            ✕
          </button>
        </span>
      ))}
      <input
        ref={inputRef}
        type="text"
        value={inputValue}
        onChange={(e) => {
          const val = e.target.value;
          if (val.includes(",") || val.includes("\n")) {
            const parts = val.split(/[,\n]+/).map(p => p.trim()).filter(Boolean);
            if (parts.length > 1) {
              const newTags = [...tags];
              parts.forEach(p => {
                if (!newTags.includes(p)) newTags.push(p);
              });
              onChange(newTags);
              setInputValue("");
              return;
            }
          }
          setInputValue(val);
        }}
        onKeyDown={handleKeyDown}
        onBlur={() => {
          setFocused(false);
          if (inputValue.trim()) {
            addTag(inputValue);
          }
        }}
        onFocus={() => setFocused(true)}
        placeholder={tags.length === 0 ? placeholder : ""}
        style={{
          flex: "1 1 60px",
          minWidth: "60px",
          background: "transparent",
          border: "none",
          outline: "none",
          color: "#fff",
          fontSize: "13px",
          padding: "4px 0",
          fontFamily: "'Inter', sans-serif"
        }}
      />
    </div>
  );
}

export function HomepageBuilder() {
  const topRef = useRef(null);
  const fileInputRef = useRef(null);
  const screenshotInputRef = useRef(null);

  const [cfg, setCfg] = useState(DEFAULT_CONFIG);
  const [savedCfg, setSavedCfg] = useState(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const { showSuccess, showError } = useToast();

  // Tab systems
  const [activeTab, setActiveTab] = useState("sections"); // "sections", "hero", "landing", "app"
  const [activeSubTab, setActiveSubTab] = useState("milestones"); // landing subtabs: milestones, forum, quiz, leaderboard, gallery, fanwall, closingCta

  /* ─── APK & Mockup States ─── */
  const [apkReleases, setApkReleases] = useState([]);
  const [totalApk, setTotalApk] = useState(0);
  const [apkPage, setApkPage] = useState(0);
  const [loadingApk, setLoadingApk] = useState(true);
  const [apkUploading, setApkUploading] = useState(false);
  const [apkUploadProgress, setApkUploadProgress] = useState(null);
  const [activeReleaseId, setActiveReleaseId] = useState(null);
  const [apkForm, setApkForm] = useState({
    name: "HailBantai Android App",
    version: "",
    releaseNotes: "",
    changelogBody: "",
    isActive: false,
    isMandatory: false
  });
  const [apkFile, setApkFile] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [editingApkId, setEditingApkId] = useState(null);
  const [editNotes, setEditNotes] = useState("");
  const [editIsMandatory, setEditIsMandatory] = useState(false);

  const [mockupConfig, setMockupConfig] = useState({
    slides: [],
    autoplayInterval: 4000,
    activeSlideIndex: 0,
    overlayEnabled: true
  });
  const [builderPreviewMode, setBuilderPreviewMode] = useState("fit");
  const [loadingMockup, setLoadingMockup] = useState(true);
  const [selectedSlideIndex, setSelectedSlideIndex] = useState(null);
  const [uploadingMockupSlide, setUploadingMockupSlide] = useState(false);
  const [mockupSlideProgress, setMockupSlideProgress] = useState(null);

  // Gallery Card Image Cloudinary Upload State
  const [uploadingGalleryCardId, setUploadingGalleryCardId] = useState(null);

  /* Detect unsaved changes (dirty check) */
  const isDirty = JSON.stringify(cfg) !== JSON.stringify(savedCfg);

  /* Load homepage configuration settings */
  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const doc = await databases.getDocument(DATABASE_ID, COLLECTION_ID, DOC_ID);
        if (doc?.config) {
          const parsed = JSON.parse(doc.config);
          
          // Deep merge loaded config with default parameters to prevent undefined properties
          const merged = {
            animations: parsed.animations !== false,
            sections: { ...DEFAULT_CONFIG.sections, ...parsed.sections },
            hero: {
              ...DEFAULT_CONFIG.hero, ...parsed.hero,
              ctaPrimary: { ...DEFAULT_CONFIG.hero.ctaPrimary, ...parsed.hero?.ctaPrimary },
              ctaSecondary: { ...DEFAULT_CONFIG.hero.ctaSecondary, ...parsed.hero?.ctaSecondary },
              stats: parsed.hero?.stats || DEFAULT_CONFIG.hero.stats,
              showStats: parsed.hero?.showStats !== false
            },
            milestones: {
              ...DEFAULT_CONFIG.milestones, ...parsed.milestones,
              cta: { ...DEFAULT_CONFIG.milestones.cta, ...parsed.milestones?.cta },
              tags: parsed.milestones?.tags || DEFAULT_CONFIG.milestones.tags,
              items: parsed.milestones?.items || DEFAULT_CONFIG.milestones.items
            },
            forum: {
              ...DEFAULT_CONFIG.forum, ...parsed.forum,
              cta: { ...DEFAULT_CONFIG.forum.cta, ...parsed.forum?.cta },
              secondaryCta: { ...DEFAULT_CONFIG.forum.secondaryCta, ...parsed.forum?.secondaryCta },
              stats: parsed.forum?.stats || DEFAULT_CONFIG.forum.stats,
              threads: parsed.forum?.threads || DEFAULT_CONFIG.forum.threads
            },
            quiz: {
              ...DEFAULT_CONFIG.quiz, ...parsed.quiz,
              cta: { ...DEFAULT_CONFIG.quiz.cta, ...parsed.quiz?.cta },
              secondaryCta: { ...DEFAULT_CONFIG.quiz.secondaryCta, ...parsed.quiz?.secondaryCta },
              stats: parsed.quiz?.stats || DEFAULT_CONFIG.quiz.stats,
              sampleQuestion: { ...DEFAULT_CONFIG.quiz.sampleQuestion, ...parsed.quiz?.sampleQuestion }
            },
            leaderboard: {
              ...DEFAULT_CONFIG.leaderboard, ...parsed.leaderboard,
              cta: { ...DEFAULT_CONFIG.leaderboard.cta, ...parsed.leaderboard?.cta },
              secondaryCta: { ...DEFAULT_CONFIG.leaderboard.secondaryCta, ...parsed.leaderboard?.secondaryCta },
              badgeLevels: parsed.leaderboard?.badgeLevels || DEFAULT_CONFIG.leaderboard.badgeLevels,
              ranks: parsed.leaderboard?.ranks || DEFAULT_CONFIG.leaderboard.ranks
            },
            gallery: {
              ...DEFAULT_CONFIG.gallery, ...parsed.gallery,
              cta: { ...DEFAULT_CONFIG.gallery.cta, ...parsed.gallery?.cta },
              secondaryCta: { ...DEFAULT_CONFIG.gallery.secondaryCta, ...parsed.gallery?.secondaryCta },
              cards: (parsed.gallery?.cards || DEFAULT_CONFIG.gallery.cards).slice(0, 5)
            },
            fanwall: {
              ...DEFAULT_CONFIG.fanwall, ...parsed.fanwall,
              cta: { ...DEFAULT_CONFIG.fanwall.cta, ...parsed.fanwall?.cta },
              features: parsed.fanwall?.features || DEFAULT_CONFIG.fanwall.features,
              posts: parsed.fanwall?.posts || DEFAULT_CONFIG.fanwall.posts
            },
            closingCta: {
              ...DEFAULT_CONFIG.closingCta, ...parsed.closingCta,
              cta: { ...DEFAULT_CONFIG.closingCta.cta, ...parsed.closingCta?.cta },
              secondaryCta: { ...DEFAULT_CONFIG.closingCta.secondaryCta, ...parsed.closingCta?.secondaryCta }
            },
            activeReleaseId: parsed.activeReleaseId ?? null
          };

          setCfg(merged);
          setSavedCfg(merged);
          setActiveReleaseId(merged.activeReleaseId);
        }
      } catch (err) {
        if (err.code === 404) {
          try {
            await databases.createDocument(DATABASE_ID, COLLECTION_ID, DOC_ID, {
              config: JSON.stringify(DEFAULT_CONFIG),
            });
            setCfg(DEFAULT_CONFIG);
            setSavedCfg(DEFAULT_CONFIG);
          } catch { /* ignore */ }
        } else {
          showError("Failed to fetch settings from Appwrite database.");
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  /* Load APK Releases & Mockup Customizations */
  useEffect(() => {
    (async () => {
      try {
        setLoadingApk(true);
        const res = await apkService.list(5, apkPage * 5);
        setApkReleases(res.documents);
        setTotalApk(res.total);
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingApk(false);
      }
    })();
  }, [apkPage]);

  useEffect(() => {
    (async () => {
      try {
        setLoadingMockup(true);
        const res = await mockupService.getConfig();
        setMockupConfig(res);
        if (res.slides && res.slides.length > 0) {
          setSelectedSlideIndex(0);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingMockup(false);
      }
    })();
  }, []);

  /* Save dynamic homepage configurations */
  const handleSave = async () => {
    setSaving(true);
    try {
      const finalCfg = { ...cfg, activeReleaseId };

      // Identify deleted or replaced Cloudinary images from savedCfg
      const oldCards = savedCfg.gallery?.cards || [];
      const newCards = cfg.gallery?.cards || [];
      
      for (let i = 0; i < oldCards.length; i++) {
        const oldImg = oldCards[i]?.img;
        const newImg = newCards[i]?.img;
        if (oldImg && oldImg !== newImg && oldImg.includes("cloudinary.com")) {
          const pid = getPublicIdFromUrl(oldImg);
          if (pid) {
            deleteFromCloudinary(pid).catch(e => console.error(e));
          }
        }
      }

      try {
        await databases.updateDocument(DATABASE_ID, COLLECTION_ID, DOC_ID, { config: JSON.stringify(finalCfg) });
      } catch (err) {
        if (err.code === 404) {
          await databases.createDocument(DATABASE_ID, COLLECTION_ID, DOC_ID, { config: JSON.stringify(finalCfg) });
        } else throw err;
      }

      localStorage.setItem("hb_homepage_config", JSON.stringify(finalCfg));
      window.dispatchEvent(new Event("storage"));

      setSavedCfg(finalCfg);
      setCfg(finalCfg);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      showSuccess("Dynamic homepage settings successfully saved and synced!");
      topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) {
      showError("Save error: " + e.message);
    } finally {
      setSaving(false);
    }
  };

  /* Reset database defaults */
  const handleReset = async () => {
    setSaving(true);
    try {
      // Delete any Cloudinary images from both cfg and savedCfg since they are being wiped out
      const uniqueUrls = new Set();
      cfg.gallery?.cards?.forEach(c => { if (c.img?.includes("cloudinary.com")) uniqueUrls.add(c.img); });
      savedCfg.gallery?.cards?.forEach(c => { if (c.img?.includes("cloudinary.com")) uniqueUrls.add(c.img); });
      
      uniqueUrls.forEach(url => {
        const pid = getPublicIdFromUrl(url);
        if (pid) deleteFromCloudinary(pid).catch(e => console.error(e));
      });

      await databases.updateDocument(DATABASE_ID, COLLECTION_ID, DOC_ID, { config: JSON.stringify(DEFAULT_CONFIG) });
      localStorage.setItem("hb_homepage_config", JSON.stringify(DEFAULT_CONFIG));
      window.dispatchEvent(new Event("storage"));
      
      setCfg(DEFAULT_CONFIG);
      setSavedCfg(DEFAULT_CONFIG);
      setActiveReleaseId(null);
      showSuccess("Dynamic configurations restored to original defaults.");
      topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) {
      showError("Reset error: " + e.message);
    } finally {
      setSaving(false);
    }
  };

  /* Discard unsaved changes */
  const handleDiscardChanges = async () => {
    // Identify newly uploaded (unsaved) Cloudinary images in cfg that are not in savedCfg
    const oldCards = savedCfg.gallery?.cards || [];
    const newCards = cfg.gallery?.cards || [];
    
    for (let i = 0; i < newCards.length; i++) {
      const oldImg = oldCards[i]?.img;
      const newImg = newCards[i]?.img;
      if (newImg && newImg !== oldImg && newImg.includes("cloudinary.com")) {
        const pid = getPublicIdFromUrl(newImg);
        if (pid) {
          deleteFromCloudinary(pid).catch(e => console.error(e));
        }
      }
    }
    
    setCfg(savedCfg);
    showSuccess("Unsaved changes discarded.");
  };

  /* ─── Cloudinary Image Upload Zone ─── */
  const handleGalleryImageUpload = async (e, cardIndex) => {
    const file = e.target.files[0];
    if (!file) return;

    const workerUrl = import.meta.env.VITE_WORKER_UPLOAD_URL;
    if (!workerUrl) {
      showError("Cloudinary backend worker VITE_WORKER_UPLOAD_URL environmental variable not set.");
      return;
    }

    setUploadingGalleryCardId(cardIndex);
    const fd = new FormData();
    fd.append("file", file);

    try {
      const res = await fetch(workerUrl, { method: "POST", body: fd });
      const data = await res.json();
      if (!data.secure_url) {
        throw new Error(data.error || "Missing secure_url parameter in response.");
      }

      // If there was a newly uploaded but unsaved image here, delete it from Cloudinary
      const currentImg = cfg.gallery?.cards?.[cardIndex]?.img;
      const savedImg = savedCfg.gallery?.cards?.[cardIndex]?.img;
      if (currentImg && currentImg !== savedImg && currentImg.includes("cloudinary.com")) {
        const pid = getPublicIdFromUrl(currentImg);
        if (pid) deleteFromCloudinary(pid).catch(e => console.error(e));
      }

      setCfg(c => {
        const updatedCards = [...c.gallery.cards];
        updatedCards[cardIndex] = { ...updatedCards[cardIndex], img: data.secure_url };
        return {
          ...c,
          gallery: { ...c.gallery, cards: updatedCards }
        };
      });

      showSuccess("Artwork card image successfully uploaded to Cloudinary!");
    } catch (err) {
      showError("Cloudinary Upload failed: " + err.message);
    } finally {
      setUploadingGalleryCardId(null);
    }
  };

  /* Delete gallery card image option */
  const handleGalleryImageDelete = async (cardIndex) => {
    const currentImg = cfg.gallery?.cards?.[cardIndex]?.img;
    const savedImg = savedCfg.gallery?.cards?.[cardIndex]?.img;
    
    // If it's a newly uploaded (unsaved) image, delete from Cloudinary immediately
    if (currentImg && currentImg !== savedImg && currentImg.includes("cloudinary.com")) {
      const pid = getPublicIdFromUrl(currentImg);
      if (pid) {
        await deleteFromCloudinary(pid);
      }
    }
    
    setCfg(c => {
      const updatedCards = [...c.gallery.cards];
      updatedCards[cardIndex] = { ...updatedCards[cardIndex], img: "" };
      return {
        ...c,
        gallery: { ...c.gallery, cards: updatedCards }
      };
    });
    showSuccess("Image removed from gallery card.");
  };

  /* ─── APK Packages manager CRUDs ─── */
  const handleCreateApk = async (e) => {
    e.preventDefault();
    if (!apkFile) {
      showError("Select package file binaries first.");
      return;
    }
    if (!apkForm.version.trim()) {
      showError("State package semantic version.");
      return;
    }

    setApkUploading(true);
    setApkUploadProgress(0);

    try {
      const prependedReleaseNotes = apkForm.isMandatory 
        ? `[MANDATORY] ${apkForm.releaseNotes.trim()}` 
        : apkForm.releaseNotes.trim();

      const doc = await apkService.create({
        name: apkForm.name.trim(),
        version: apkForm.version.trim(),
        file: apkFile,
        releaseNotes: prependedReleaseNotes,
        isActive: apkForm.isActive,
        onProgress: (p) => {
          setApkUploadProgress(Math.round(p.progress));
        }
      });

      // Automatically post a system updates log for this release if changelogBody is provided
      if (apkForm.changelogBody.trim()) {
        try {
          await updateLogsService.create({
            title: `App Update: v${apkForm.version.trim()}`,
            body: apkForm.changelogBody.trim(),
            version: `v${apkForm.version.trim()}`,
            tags: ["App", "Release"],
            isPublished: true,
            type: "app",
            shortSummary: apkForm.releaseNotes.trim(),
          });
        } catch (logErr) {
          console.warn("Failed to automatically create updates log for APK release:", logErr);
        }
      }

      showSuccess("APK uploaded successfully!");
      setApkForm({
        name: "HailBantai Android App",
        version: "",
        releaseNotes: "",
        changelogBody: "",
        isActive: false,
        isMandatory: false
      });
      setApkFile(null);
      setApkUploadProgress(null);
      setApkPage(0);
      
      const refreshedList = await apkService.list(5, 0);
      setApkReleases(refreshedList.documents);
      setTotalApk(refreshedList.total);

      if (apkForm.isActive) {
        setActiveReleaseId(doc.$id);
      }
    } catch (err) {
      showError(err.message || "Failed package binary creation.");
    } finally {
      setApkUploading(false);
    }
  };

  const handleToggleApkActive = async (releaseId, currentActive) => {
    const nextActiveId = currentActive ? null : releaseId;
    setActiveReleaseId(nextActiveId);
    try {
      await apkService.update(releaseId, {}, !currentActive);
      showSuccess(!currentActive ? "Release promoted to Active!" : "Release demoted.");
    } catch (err) {
      showError("Sync error active updates.");
    }
  };

  const handleDeleteApk = async (releaseId, fileId) => {
    setDeleteConfirmId(null);
    try {
      await apkService.delete(releaseId, fileId);
      showSuccess("Package deleted successfully.");
      const refreshedList = await apkService.list(5, apkPage * 5);
      setApkReleases(refreshedList.documents);
      setTotalApk(refreshedList.total);
    } catch (err) {
      showError("Delete package operation failed.");
    }
  };

  const handleSaveEditNotes = async (releaseId) => {
    try {
      const isCurrentActive = activeReleaseId === releaseId;
      const prepended = editIsMandatory ? `[MANDATORY] ${editNotes.trim()}` : editNotes.trim();
      await apkService.update(releaseId, { releaseNotes: prepended }, isCurrentActive);
      setApkReleases(prev => prev.map(r => r.$id === releaseId ? { ...r, releaseNotes: prepended } : r));
      setEditingApkId(null);
      showSuccess("Notes updated.");
    } catch (err) {
      showError("Edit changelogs notes failed.");
    }
  };

  /* ─── Smartphone Mockup slides CRUDs ─── */
  const handleUploadMockupSlide = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingMockupSlide(true);
    setMockupSlideProgress(0);

    try {
      const fileId = await mockupService.uploadSlide(file, (p) => {
        setMockupSlideProgress(Math.round(p.progress));
      });

      const newSlide = {
        fileId,
        label: file.name.split(".")[0].substring(0, 18),
        fitMode: "cover",
        offsetX: 0,
        offsetY: 0,
        scale: 1.0
      };

      const updatedSlides = [...mockupConfig.slides, newSlide];
      const updatedConfig = {
        ...mockupConfig,
        slides: updatedSlides,
        activeSlideIndex: mockupConfig.slides.length === 0 ? 0 : mockupConfig.activeSlideIndex
      };

      setMockupConfig(updatedConfig);
      setSelectedSlideIndex(updatedSlides.length - 1);
      await mockupService.saveConfig(updatedConfig);
      showSuccess("Mockup screenshot loaded successfully!");
    } catch (err) {
      showError("Failed adding slide screenshot.");
    } finally {
      setUploadingMockupSlide(false);
      setMockupSlideProgress(null);
    }
  };

  const handleDeleteMockupSlide = async (index, fileId) => {
    const updatedSlides = mockupConfig.slides.filter((_, i) => i !== index);
    const updatedConfig = {
      ...mockupConfig,
      slides: updatedSlides,
      activeSlideIndex: mockupConfig.activeSlideIndex >= updatedSlides.length ? 0 : mockupConfig.activeSlideIndex
    };

    setMockupConfig(updatedConfig);
    setSelectedSlideIndex(updatedSlides.length > 0 ? 0 : null);

    try {
      await mockupService.deleteSlide(fileId);
      await mockupService.saveConfig(updatedConfig);
      showSuccess("Slide screenshot removed.");
    } catch (err) {
      showError("Failed removing mockup screenshot slide.");
    }
  };

  const handleMoveSlide = async (index, direction) => {
    if (direction === "left" && index === 0) return;
    if (direction === "right" && index === mockupConfig.slides.length - 1) return;

    const newSlides = [...mockupConfig.slides];
    const swapTarget = direction === "left" ? index - 1 : index + 1;
    
    const temp = newSlides[index];
    newSlides[index] = newSlides[swapTarget];
    newSlides[swapTarget] = temp;

    const updatedConfig = { ...mockupConfig, slides: newSlides };
    setMockupConfig(updatedConfig);
    setSelectedSlideIndex(swapTarget);
    await mockupService.saveConfig(updatedConfig);
  };

  const updateActiveSlideFit = (key, value) => {
    if (selectedSlideIndex === null) return;
    const newSlides = [...mockupConfig.slides];
    newSlides[selectedSlideIndex] = { ...newSlides[selectedSlideIndex], [key]: value };
    setMockupConfig(prev => ({ ...prev, slides: newSlides }));
  };

  const handleSaveMockupConfig = async () => {
    setSaving(true);
    try {
      await mockupService.saveConfig(mockupConfig);
      showSuccess("Smart phone mockup layouts saved!");
    } catch (err) {
      showError(err.message || "Failed saving mockup config.");
    } finally {
      setSaving(false);
    }
  };

  if (loading || loadingApk || loadingMockup) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "360px", gap: "12px" }}>
        <Loader2 style={{ height: "28px", width: "28px", color: "#E8B84B", animation: "spin 1s linear infinite" }} />
        <p style={{ fontSize: "13px", color: "rgba(255,255,255,0.45)", fontFamily: "'DM Mono', monospace" }}>Retrieving Console Settings…</p>
      </div>
    );
  }

  const activeSlide = selectedSlideIndex !== null ? mockupConfig.slides[selectedSlideIndex] : null;

  return (
    <div ref={topRef} style={{ maxWidth: "760px", marginLeft: "auto", marginRight: "auto", display: "flex", flexDirection: "column", gap: "20px", paddingBottom: "120px" }}>
      
      {/* ── Page Header ── */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "16px", paddingTop: "4px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <LayoutDashboard style={{ height: "16px", width: "16px", color: "#E8B84B" }} />
            <span style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", letterSpacing: "0.1em", textTransform: "uppercase", color: "#E8B84B", fontWeight: "bold" }}>
              Admin Console
            </span>
          </div>
          <h1 style={{ fontFamily: "'Instrument Serif', serif", fontStyle: "italic", fontSize: "36px", fontWeight: 400, color: "#fff", margin: 0, lineHeight: 1.1 }}>
            Homepage Builder
          </h1>
          <p style={{ margin: 0, fontSize: "13px", color: "rgba(255,255,255,0.45)" }}>Manage sections copy, metrics, items, and assets dynamically.</p>
        </div>

        {/* Reset Button */}
        <div style={{ position: "relative" }}>
          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            disabled={saving}
            className="flex items-center gap-1.5 px-4.5 py-2.5 rounded-xl border border-white/10 text-white/45 bg-transparent hover:text-white hover:border-white/20 transition-all font-semibold text-xs shrink-0 cursor-pointer"
          >
            <RotateCcw style={{ height: "13px", width: "13px" }} />
            Reset Defaults
          </button>
          
          <AnimatePresence>
            {showResetConfirm && (
              <motion.div
                initial={{ opacity: 0, scale: 0.92, y: -6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.92 }}
                style={{
                  position: "absolute", top: "calc(100% + 8px)", right: 0, zIndex: 100,
                  background: "#121214", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "12px",
                  padding: "12px", width: "210px", boxShadow: "0 8px 32px rgba(0,0,0,0.6)"
                }}
              >
                <p style={{ margin: "0 0 10px", fontSize: "11px", color: "rgba(255,255,255,0.7)", lineHeight: "1.45" }}>
                  Reset homepage configurations to code default values? Your saved layout changes will be overwritten.
                </p>
                <div style={{ display: "flex", gap: "6px" }}>
                  <button type="button" onClick={() => setShowResetConfirm(false)} style={{ flex: 1, padding: "6px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.08)", background: "transparent", color: "rgba(255,255,255,0.6)", fontSize: "11px", fontWeight: 600, cursor: "pointer" }}>Cancel</button>
                  <button type="button" onClick={() => { setShowResetConfirm(false); handleReset(); }} style={{ flex: 1, padding: "6px", borderRadius: "8px", border: "1px solid rgba(239,68,68,0.4)", background: "rgba(239,68,68,0.15)", color: "#f87171", fontSize: "11px", fontWeight: "bold", cursor: "pointer" }}>Reset</button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* ── Console Tabs Switcher ── */}
      <div style={{ display: "flex", gap: "6px", padding: "4px", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: "14px", overflowX: "auto", scrollbarWidth: "none" }}>
        {[
          { id: "sections", label: "Sections Order & Animations", icon: LayoutDashboard },
          { id: "hero", label: "Hero & Key Stats", icon: Type },
          { id: "landing", label: "Landing Sections content", icon: Palette },
          { id: "app", label: "APK & Screenshots Mockups", icon: Smartphone }
        ].map(tab => {
          const TabIcon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: "inline-flex", alignItems: "center", gap: "8px", padding: "10px 16px", borderRadius: "10px",
                fontSize: "12px", fontWeight: 700, whiteSpace: "nowrap", border: "none", cursor: "pointer",
                background: isActive ? "#E8B84B" : "transparent",
                color: isActive ? "#111113" : "rgba(255,255,255,0.5)",
                transition: "all 0.18s cubic-bezier(0.4, 0, 0.2, 1)"
              }}
            >
              <TabIcon style={{ height: "14px", width: "14px" }} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ── Tab contents ── */}
      <div style={{ background: "rgba(255,255,255,0.015)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: "16px", padding: "20px", display: "flex", flexDirection: "column", gap: "20px" }}>
        
        {/* Tab 1: Sections Ordering, visibility and global animations */}
        {activeTab === "sections" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <span style={{ fontSize: "11px", fontWeight: "bold", color: "#E8B84B", textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: "'DM Mono', monospace" }}>Layout & Visibilities</span>
            
            {/* Global animations toggle */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", borderRadius: "12px", border: "1px solid rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.01)" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "14px", fontWeight: 600, color: "#fff" }}>Interactive Scroll Animations</span>
                <span style={{ fontSize: "12px", color: "rgba(255,255,255,0.35)" }}>Toggle dynamic GSAP/Framer Motion staggers and fades in viewports</span>
              </div>
              <button
                type="button"
                onClick={() => setCfg(c => ({ ...c, animations: !c.animations }))}
                style={{
                  padding: "6px 14px", borderRadius: "8px", fontSize: "11px", fontWeight: "bold", border: "none", cursor: "pointer",
                  background: cfg.animations ? "rgba(16,185,129,0.15)" : "rgba(255,255,255,0.05)",
                  color: cfg.animations ? "#10B981" : "rgba(255,255,255,0.4)"
                }}
              >
                {cfg.animations ? "Enabled" : "Disabled"}
              </button>
            </div>

            {/* List representing section details */}
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <span style={{ fontSize: "10px", fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.35)", textTransform: "uppercase" }}>Sections Visibility & Layout</span>
              {[
                { id: "hero", label: "Hero Banner", desc: "Main landing header containing visual banners and CTA links" },
                { id: "milestones", label: "Verified Milestones Timeline", desc: "Chronological lists of accomplishments verified by community members" },
                { id: "forum", label: "Community Forum Hot Threads", desc: "Live discussion threads, flair indicators, and metrics counter stats" },
                { id: "quiz", label: "BKP Quiz sample container", desc: "Interactive sample multiple choice question with immediate feedbacks" },
                { id: "leaderboard", label: "Top Weekly Fans Leaderboards", desc: "XP progress lists, streak indicators, and fan badge level categories" },
                { id: "gallery", label: "Fan Artwork Gallery Grid", desc: "Masonry preview cards of street arts and graffiti works with custom uploads" },
                { id: "fanwall", label: "Fan Real-time Quote Wall", desc: "Lists of concert impressions and comments left by community members" },
                { id: "closingCta", label: "Super Bantai Join Cta Banner", desc: "Final call-to-action wrapper offering free user signup triggers" }
              ].map(sec => {
                const isVisible = cfg.sections[sec.id] !== false;
                return (
                  <div
                    key={sec.id}
                    style={{
                      display: "flex", alignItems: "center", gap: "12px", padding: "12px 14px", borderRadius: "12px",
                      border: "1px solid rgba(255,255,255,0.05)", background: isVisible ? "rgba(255,255,255,0.015)" : "transparent",
                      opacity: isVisible ? 1 : 0.5, transition: "all 0.2s"
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ fontSize: "13px", fontWeight: 700, color: "#fff", display: "block" }}>{sec.label}</span>
                      <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.35)", display: "block", marginTop: "1px" }}>{sec.desc}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCfg(c => ({ ...c, sections: { ...c.sections, [sec.id]: !c.sections[sec.id] } }))}
                      style={{
                        display: "inline-flex", alignItems: "center", gap: "4px", padding: "5px 12px", borderRadius: "8px",
                        fontSize: "11px", fontWeight: "bold", border: isVisible ? "1px solid rgba(16,185,129,0.2)" : "1px solid rgba(255,255,255,0.08)",
                        background: isVisible ? "rgba(16,185,129,0.08)" : "transparent",
                        color: isVisible ? "#10B981" : "rgba(255,255,255,0.4)", cursor: "pointer"
                      }}
                    >
                      {isVisible ? <><Eye style={{ height: "13px", width: "13px" }} /><span>Show</span></> : <><EyeOff style={{ height: "13px", width: "13px" }} /><span>Hide</span></>}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 2: Hero Section & 4 Key Stats */}
        {activeTab === "hero" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <span style={{ fontSize: "11px", fontWeight: "bold", color: "#E8B84B", textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: "'DM Mono', monospace" }}>Hero Content Editor</span>
            
            <div style={{ display: "grid", gap: "14px", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
              <FieldGroup label="Badge Tagline text">
                <StyledInput id="hero-badge" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.hero.badge} onChange={e => setCfg(c => ({ ...c, hero: { ...c.hero, badge: e.target.value } }))} placeholder="Archiving Community Truth" />
              </FieldGroup>

              <FieldGroup label="Heading Banner main title (e.g. WELCOME TO)">
                <StyledInput id="hero-heading" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.hero.heading} onChange={e => setCfg(c => ({ ...c, hero: { ...c.hero, heading: e.target.value } }))} placeholder="WELCOME TO" />
              </FieldGroup>
            </div>

            <FieldGroup label="Subheading summary description text">
              <textarea
                value={cfg.hero.subheading}
                onChange={e => setCfg(c => ({ ...c, hero: { ...c.hero, subheading: e.target.value } }))}
                rows={3}
                onFocus={() => setFocusedField("hero-sub")}
                onBlur={() => setFocusedField(null)}
                style={{
                  width: "100%", boxSizing: "border-box", borderRadius: "8px", border: focusedField === "hero-sub" ? "1px solid #E8B84B" : "1px solid rgba(255,255,255,0.1)",
                  background: "rgba(255,255,255,0.05)", padding: "10px 12px", fontSize: "13px", color: "#fff", outline: "none", resize: "none", fontFamily: "inherit"
                }}
                placeholder="Brief welcome summary..."
              />
            </FieldGroup>

            {/* CTAs */}
            <div style={{ display: "grid", gap: "16px", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
              {[
                { key: "ctaPrimary", label: "Primary CTA Link details" },
                { key: "ctaSecondary", label: "Secondary CTA Link details" }
              ].map(({ key, label }) => (
                <div key={key} style={{ padding: "14px", borderRadius: "12px", border: "1px solid rgba(255,255,255,0.05)", background: "rgba(255,255,255,0.01)", display: "flex", flexDirection: "column", gap: "12px" }}>
                  <span style={{ fontSize: "10px", fontWeight: "bold", color: "#E8B84B", fontFamily: "'DM Mono', monospace", textTransform: "uppercase" }}>{label}</span>
                  <FieldGroup label="Button Label text">
                    <StyledInput id={`hero-${key}-text`} focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.hero[key].text} onChange={e => setCfg(c => {
                      const updated = { ...c.hero };
                      updated[key] = { ...updated[key], text: e.target.value };
                      return { ...c, hero: updated };
                    })} placeholder="Button label text" />
                  </FieldGroup>
                  <FieldGroup label="Redirect Link URL / Path">
                    <StyledInput id={`hero-${key}-href`} focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.hero[key].href} onChange={e => setCfg(c => {
                      const updated = { ...c.hero };
                      updated[key] = { ...updated[key], href: e.target.value };
                      return { ...c, hero: updated };
                    })} placeholder="/path-link" />
                  </FieldGroup>
                </div>
              ))}
            </div>

            {/* Stats Bar */}
            <div style={{ borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: "11px", fontWeight: "bold", color: "#E8B84B", textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: "'DM Mono', monospace" }}>Key Stats Bar (4 columns)</span>
                <button
                  type="button"
                  onClick={() => setCfg(c => ({ ...c, hero: { ...c.hero, showStats: c.hero.showStats !== false ? false : true } }))}
                  style={{
                    padding: "6px 14px", borderRadius: "8px", fontSize: "10px", fontWeight: "bold", border: "none", cursor: "pointer",
                    background: (cfg.hero.showStats !== false) ? "rgba(16,185,129,0.15)" : "rgba(255,255,255,0.05)",
                    color: (cfg.hero.showStats !== false) ? "#10B981" : "rgba(255,255,255,0.45)"
                  }}
                >
                  {(cfg.hero.showStats !== false) ? "Enabled" : "Disabled"}
                </button>
              </div>
              
              <div style={{ display: "grid", gap: "10px", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}>
                {cfg.hero.stats.map((st, sidx) => (
                  <div key={sidx} style={{ padding: "10px", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.05)", background: "rgba(255,255,255,0.01)", display: "flex", flexDirection: "column", gap: "8px" }}>
                    <span style={{ fontSize: "9px", fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.3)" }}>Stat Col {sidx + 1}</span>
                    <FieldGroup label="Value text">
                      <StyledInput id={`stat-${sidx}-val`} focusedField={focusedField} setFocusedField={setFocusedField} value={st.value} onChange={e => setCfg(c => {
                        const newStats = [...c.hero.stats];
                        newStats[sidx] = { ...newStats[sidx], value: e.target.value };
                        return { ...c, hero: { ...c.hero, stats: newStats } };
                      })} placeholder="500+" />
                    </FieldGroup>
                    <FieldGroup label="Label text">
                      <StyledInput id={`stat-${sidx}-lbl`} focusedField={focusedField} setFocusedField={setFocusedField} value={st.label} onChange={e => setCfg(c => {
                        const newStats = [...c.hero.stats];
                        newStats[sidx] = { ...newStats[sidx], label: e.target.value };
                        return { ...c, hero: { ...c.hero, stats: newStats } };
                      })} placeholder="Verified Proofs" />
                    </FieldGroup>
                  </div>
                ))}
              </div>
            </div>

          </div>
        )}

        {/* Tab 3: Detailed Landing Sections content */}
        {activeTab === "landing" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            
            {/* Subsection switcher */}
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <span style={{ fontSize: "10px", fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.35)", textTransform: "uppercase" }}>Switch Landing Section Editor</span>
              <div style={{ display: "flex", gap: "4px", padding: "3px", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: "10px", overflowX: "auto", scrollbarWidth: "none" }}>
                {[
                  { id: "milestones", label: "01. Milestones" },
                  { id: "forum", label: "02. Forum" },
                  { id: "quiz", label: "03. Quiz" },
                  { id: "leaderboard", label: "04. Leaders" },
                  { id: "gallery", label: "05. Art Gallery" },
                  { id: "fanwall", label: "06. Fan Wall" },
                  { id: "closingCta", label: "Closing Banner" }
                ].map(sub => (
                  <button
                    key={sub.id}
                    onClick={() => setActiveSubTab(sub.id)}
                    style={{
                      padding: "6px 12px", borderRadius: "8px", fontSize: "11px", fontWeight: 700, border: "none", cursor: "pointer",
                      background: activeSubTab === sub.id ? "#E8B84B" : "transparent",
                      color: activeSubTab === sub.id ? "#111113" : "rgba(255,255,255,0.5)",
                      whiteSpace: "nowrap"
                    }}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "16px", display: "flex", flexDirection: "column", gap: "16px" }}>
              
              {/* SECTION: 01. Milestones */}
              {activeSubTab === "milestones" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <span style={{ fontSize: "11px", fontWeight: "bold", color: "#E8B84B", textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: "'DM Mono', monospace" }}>Verified Milestones Content</span>
                  
                  <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
                    <FieldGroup label="Section Badge text">
                      <StyledInput id="m-badge" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.milestones.badge} onChange={e => setCfg(c => ({ ...c, milestones: { ...c.milestones, badge: e.target.value } }))} placeholder="Verified Milestones" />
                    </FieldGroup>
                    <FieldGroup label="Heading Prefix text">
                      <StyledInput id="m-h-pref" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.milestones.headingPrefix} onChange={e => setCfg(c => ({ ...c, milestones: { ...c.milestones, headingPrefix: e.target.value } }))} placeholder="Real achievements," />
                    </FieldGroup>
                  </div>

                  <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
                    <FieldGroup label="Heading Highlight Red text">
                      <StyledInput id="m-h-red" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.milestones.headingRed} onChange={e => setCfg(c => ({ ...c, milestones: { ...c.milestones, headingRed: e.target.value } }))} placeholder="fact checked" />
                    </FieldGroup>
                    <FieldGroup label="Heading Suffix text">
                      <StyledInput id="m-h-suff" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.milestones.headingSuffix} onChange={e => setCfg(c => ({ ...c, milestones: { ...c.milestones, headingSuffix: e.target.value } }))} placeholder="by the community." />
                    </FieldGroup>
                  </div>

                  <FieldGroup label="Subheading details copy text">
                    <StyledInput id="m-sub" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.milestones.subheading} onChange={e => setCfg(c => ({ ...c, milestones: { ...c.milestones, subheading: e.target.value } }))} placeholder="Milestone section details copy..." />
                  </FieldGroup>

                  <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
                    <FieldGroup label="Primary CTA button label text">
                      <StyledInput id="m-cta-lbl" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.milestones.cta.text} onChange={e => setCfg(c => ({ ...c, milestones: { ...c.milestones, cta: { ...c.milestones.cta, text: e.target.value } } }))} placeholder="Browse the Archive" />
                    </FieldGroup>
                    <FieldGroup label="Primary CTA path redirect URL">
                      <StyledInput id="m-cta-href" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.milestones.cta.href} onChange={e => setCfg(c => ({ ...c, milestones: { ...c.milestones, cta: { ...c.milestones.cta, href: e.target.value } } }))} placeholder="/archive" />
                    </FieldGroup>
                  </div>

                  <FieldGroup label="Tag Pills row (press Enter, Comma, or Space to add)">
                    <TagEditor 
                      tags={cfg.milestones.tags} 
                      onChange={newTags => setCfg(c => ({ ...c, milestones: { ...c.milestones, tags: newTags } }))} 
                      placeholder="Type a tag and press Enter/Comma/Space..."
                    />
                  </FieldGroup>

                  {/* Milestones CRUD Lists */}
                  <div style={{ borderTop: "1px dashed rgba(255,255,255,0.06)", paddingTop: "12px", display: "flex", flexDirection: "column", gap: "10px" }}>
                    <span style={{ fontSize: "10px", fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.35)", textTransform: "uppercase" }}>Chronological Milestones (3 records)</span>
                    {cfg.milestones.items.map((mit, midx) => (
                      <div key={mit.id || midx} style={{ padding: "12px", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.04)", background: "rgba(255,255,255,0.008)", display: "flex", flexDirection: "column", gap: "10px" }}>
                        <div style={{ display: "flex", justifyBetween: "space-between", fontSize: "10px", color: "rgba(255,255,255,0.3)", display: "flex", justifyContent: "space-between" }}>
                          <span>Milestone Record #{midx + 1}</span>
                          <span style={{ color: "#E8B84B", fontWeight: "bold" }}>{mit.tag}</span>
                        </div>
                        <div style={{ display: "grid", gap: "10px", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))" }}>
                          <FieldGroup label="Date Badge (e.g. Mar 2024)">
                            <StyledInput id={`m-item-${midx}-date`} focusedField={focusedField} setFocusedField={setFocusedField} value={mit.date} onChange={e => setCfg(c => {
                              const newItems = [...c.milestones.items];
                              newItems[midx] = { ...newItems[midx], date: e.target.value };
                              return { ...c, milestones: { ...c.milestones, items: newItems } };
                            })} placeholder="Mar 2024" />
                          </FieldGroup>
                          <FieldGroup label="Flair Tag (e.g. Record)">
                            <StyledInput id={`m-item-${midx}-tag`} focusedField={focusedField} setFocusedField={setFocusedField} value={mit.tag} onChange={e => setCfg(c => {
                              const newItems = [...c.milestones.items];
                              newItems[midx] = { ...newItems[midx], tag: e.target.value };
                              return { ...c, milestones: { ...c.milestones, items: newItems } };
                            })} placeholder="Record" />
                          </FieldGroup>
                          <FieldGroup label="Theme Color Hex code">
                            <StyledInput id={`m-item-${midx}-color`} focusedField={focusedField} setFocusedField={setFocusedField} value={mit.color} onChange={e => setCfg(c => {
                              const newItems = [...c.milestones.items];
                              newItems[midx] = { ...newItems[midx], color: e.target.value };
                              return { ...c, milestones: { ...c.milestones, items: newItems } };
                            })} placeholder="#E8B84B" />
                          </FieldGroup>
                        </div>
                        <FieldGroup label="Milestone Title Heading">
                          <StyledInput id={`m-item-${midx}-title`} focusedField={focusedField} setFocusedField={setFocusedField} value={mit.title} onChange={e => setCfg(c => {
                            const newItems = [...c.milestones.items];
                            newItems[midx] = { ...newItems[midx], title: e.target.value };
                            return { ...c, milestones: { ...c.milestones, items: newItems } };
                          })} placeholder="Milestone title..." />
                        </FieldGroup>
                        <FieldGroup label="Chronological summary Description copy">
                          <textarea
                            value={mit.desc}
                            onChange={e => setCfg(c => {
                              const newItems = [...c.milestones.items];
                              newItems[midx] = { ...newItems[midx], desc: e.target.value };
                              return { ...c, milestones: { ...c.milestones, items: newItems } };
                            })}
                            rows={2}
                            style={{ width: "100%", boxSizing: "border-box", borderRadius: "6px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", padding: "6px 10px", fontSize: "12px", color: "#fff", outline: "none", resize: "vertical" }}
                            placeholder="Milestone description details..."
                          />
                        </FieldGroup>
                      </div>
                    ))}
                  </div>

                </div>
              )}

              {/* SECTION: 02. Forum */}
              {activeSubTab === "forum" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <span style={{ fontSize: "11px", fontWeight: "bold", color: "#E8B84B", textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: "'DM Mono', monospace" }}>Community Forum Content</span>
                  
                  <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
                    <FieldGroup label="Section Badge text">
                      <StyledInput id="f-badge" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.forum.badge} onChange={e => setCfg(c => ({ ...c, forum: { ...c.forum, badge: e.target.value } }))} placeholder="Community Forum" />
                    </FieldGroup>
                    <FieldGroup label="Heading Prefix text">
                      <StyledInput id="f-h-pref" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.forum.headingPrefix} onChange={e => setCfg(c => ({ ...c, forum: { ...c.forum, headingPrefix: e.target.value } }))} placeholder="Talk to fans who" />
                    </FieldGroup>
                  </div>

                  <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
                    <FieldGroup label="Heading Highlight Red text">
                      <StyledInput id="f-h-red" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.forum.headingRed} onChange={e => setCfg(c => ({ ...c, forum: { ...c.forum, headingRed: e.target.value } }))} placeholder="actually know" />
                    </FieldGroup>
                    <FieldGroup label="Heading Suffix text">
                      <StyledInput id="f-h-suff" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.forum.headingSuffix} onChange={e => setCfg(c => ({ ...c, forum: { ...c.forum, headingSuffix: e.target.value } }))} placeholder="the facts." />
                    </FieldGroup>
                  </div>

                  <FieldGroup label="Subheading summary description text">
                    <StyledInput id="f-sub" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.forum.subheading} onChange={e => setCfg(c => ({ ...c, forum: { ...c.forum, subheading: e.target.value } }))} placeholder="Forum section copy..." />
                  </FieldGroup>

                  <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
                    <FieldGroup label="Primary CTA button label text">
                      <StyledInput id="f-cta-lbl" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.forum.cta.text} onChange={e => setCfg(c => ({ ...c, forum: { ...c.forum, cta: { ...c.forum.cta, text: e.target.value } } }))} placeholder="Browse the Forum" />
                    </FieldGroup>
                    <FieldGroup label="Primary CTA redirect path URL">
                      <StyledInput id="f-cta-href" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.forum.cta.href} onChange={e => setCfg(c => ({ ...c, forum: { ...c.forum, cta: { ...c.forum.cta, href: e.target.value } } }))} placeholder="/forum" />
                    </FieldGroup>
                  </div>

                  {/* Forum stats rows */}
                  <div style={{ borderTop: "1px dashed rgba(255,255,255,0.06)", paddingTop: "12px", display: "flex", flexDirection: "column", gap: "8px" }}>
                    <span style={{ fontSize: "10px", fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.35)", textTransform: "uppercase" }}>Forum stats bar indicators (4 columns)</span>
                    <div style={{ display: "grid", gap: "10px", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))" }}>
                      {cfg.forum.stats.map((fst, fidx) => (
                        <div key={fidx} style={{ padding: "8px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.04)", background: "rgba(255,255,255,0.01)", display: "flex", flexDirection: "column", gap: "6px" }}>
                          <FieldGroup label="Stat Label">
                            <StyledInput id={`f-stat-${fidx}-lbl`} focusedField={focusedField} setFocusedField={setFocusedField} value={fst.label} onChange={e => setCfg(c => {
                              const newStats = [...c.forum.stats];
                              newStats[fidx] = { ...newStats[fidx], label: e.target.value };
                              return { ...c, forum: { ...c.forum, stats: newStats } };
                            })} placeholder="Active Members" />
                          </FieldGroup>
                          <FieldGroup label="Value text">
                            <StyledInput id={`f-stat-${fidx}-val`} focusedField={focusedField} setFocusedField={setFocusedField} value={fst.val} onChange={e => setCfg(c => {
                              const newStats = [...c.forum.stats];
                              newStats[fidx] = { ...newStats[fidx], val: e.target.value };
                              return { ...c, forum: { ...c.forum, stats: newStats } };
                            })} placeholder="10k+" />
                          </FieldGroup>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Hot threads CRUD */}
                  <div style={{ borderTop: "1px dashed rgba(255,255,255,0.06)", paddingTop: "12px", display: "flex", flexDirection: "column", gap: "10px" }}>
                    <span style={{ fontSize: "10px", fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.35)", textTransform: "uppercase" }}>Featured Hot Threads list</span>
                    {cfg.forum.threads.map((th, thidx) => (
                      <div key={th.id || thidx} style={{ padding: "10px", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.04)", background: "rgba(255,255,255,0.008)", display: "flex", flexDirection: "column", gap: "8px" }}>
                        <div style={{ display: "grid", gap: "10px", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))" }}>
                          <FieldGroup label="Flair category text">
                            <StyledInput id={`f-th-${thidx}-fl`} focusedField={focusedField} setFocusedField={setFocusedField} value={th.flair} onChange={e => setCfg(c => {
                              const newTh = [...c.forum.threads];
                              newTh[thidx] = { ...newTh[thidx], flair: e.target.value };
                              return { ...c, forum: { ...c.forum, threads: newTh } };
                            })} placeholder="Discussion" />
                          </FieldGroup>
                          <FieldGroup label="Author username">
                            <StyledInput id={`f-th-${thidx}-aut`} focusedField={focusedField} setFocusedField={setFocusedField} value={th.author} onChange={e => setCfg(c => {
                              const newTh = [...c.forum.threads];
                              newTh[thidx] = { ...newTh[thidx], author: e.target.value };
                              return { ...c, forum: { ...c.forum, threads: newTh } };
                            })} placeholder="bantai_og" />
                          </FieldGroup>
                          <FieldGroup label="Replies count">
                            <StyledInput id={`f-th-${thidx}-rep`} type="number" focusedField={focusedField} setFocusedField={setFocusedField} value={th.replies} onChange={e => setCfg(c => {
                              const newTh = [...c.forum.threads];
                              newTh[thidx] = { ...newTh[thidx], replies: Number(e.target.value) };
                              return { ...c, forum: { ...c.forum, threads: newTh } };
                            })} placeholder="47" />
                          </FieldGroup>
                        </div>
                        <FieldGroup label="Thread Header title">
                          <StyledInput id={`f-th-${thidx}-tit`} focusedField={focusedField} setFocusedField={setFocusedField} value={th.title} onChange={e => setCfg(c => {
                            const newTh = [...c.forum.threads];
                            newTh[thidx] = { ...newTh[thidx], title: e.target.value };
                            return { ...c, forum: { ...c.forum, threads: newTh } };
                          })} placeholder="Thread title text..." />
                        </FieldGroup>
                      </div>
                    ))}
                  </div>

                </div>
              )}

              {/* SECTION: 03. Quiz */}
              {activeSubTab === "quiz" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <span style={{ fontSize: "11px", fontWeight: "bold", color: "#E8B84B", textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: "'DM Mono', monospace" }}>BKP Quiz Content</span>
                  
                  <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
                    <FieldGroup label="Section Badge text">
                      <StyledInput id="q-badge" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.quiz.badge} onChange={e => setCfg(c => ({ ...c, quiz: { ...c.quiz, badge: e.target.value } }))} placeholder="BKP Quiz" />
                    </FieldGroup>
                    <FieldGroup label="Heading Prefix text">
                      <StyledInput id="q-h-pref" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.quiz.headingPrefix} onChange={e => setCfg(c => ({ ...c, quiz: { ...c.quiz, headingPrefix: e.target.value } }))} placeholder="How well do you" />
                    </FieldGroup>
                  </div>

                  <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
                    <FieldGroup label="Heading Highlight Red text">
                      <StyledInput id="q-h-red" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.quiz.headingRed} onChange={e => setCfg(c => ({ ...c, quiz: { ...c.quiz, headingRed: e.target.value } }))} placeholder="Emiway?" />
                    </FieldGroup>
                    <FieldGroup label="Heading Suffix text">
                      <StyledInput id="q-h-suff" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.quiz.headingSuffix} onChange={e => setCfg(c => ({ ...c, quiz: { ...c.quiz, headingSuffix: e.target.value } }))} placeholder="really know" />
                    </FieldGroup>
                  </div>

                  <FieldGroup label="Subheading details copy text">
                    <StyledInput id="q-sub" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.quiz.subheading} onChange={e => setCfg(c => ({ ...c, quiz: { ...c.quiz, subheading: e.target.value } }))} placeholder="Quiz details summary copy..." />
                  </FieldGroup>

                  <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
                    <FieldGroup label="Primary CTA button label text">
                      <StyledInput id="q-cta-lbl" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.quiz.cta.text} onChange={e => setCfg(c => ({ ...c, quiz: { ...c.quiz, cta: { ...c.quiz.cta, text: e.target.value } } }))} placeholder="Start the Quiz" />
                    </FieldGroup>
                    <FieldGroup label="Primary CTA redirect path URL">
                      <StyledInput id="q-cta-href" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.quiz.cta.href} onChange={e => setCfg(c => ({ ...c, quiz: { ...c.quiz, cta: { ...c.quiz.cta, href: e.target.value } } }))} placeholder="/quiz" />
                    </FieldGroup>
                  </div>

                  {/* Sample Question CRUD */}
                  <div style={{ borderTop: "1px dashed rgba(255,255,255,0.06)", paddingTop: "12px", display: "flex", flexDirection: "column", gap: "10px" }}>
                    <span style={{ fontSize: "10px", fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.35)", textTransform: "uppercase" }}>Sample Question preview editor</span>
                    
                    <FieldGroup label="Question Title copy text">
                      <StyledInput id="q-sq-question" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.quiz.sampleQuestion.question} onChange={e => setCfg(c => ({ ...c, quiz: { ...c.quiz, sampleQuestion: { ...c.quiz.sampleQuestion, question: e.target.value } } }))} placeholder="Question text..." />
                    </FieldGroup>

                    <div style={{ display: "grid", gap: "10px", gridTemplateColumns: "1fr 1fr" }}>
                      {cfg.quiz.sampleQuestion.options.map((opt, oidx) => (
                        <FieldGroup key={oidx} label={`Option ${String.fromCharCode(65 + oidx)} text`}>
                          <StyledInput id={`q-sq-opt-${oidx}`} focusedField={focusedField} setFocusedField={setFocusedField} value={opt} onChange={e => setCfg(c => {
                            const newOptions = [...c.quiz.sampleQuestion.options];
                            newOptions[oidx] = e.target.value;
                            return { ...c, quiz: { ...c.quiz, sampleQuestion: { ...c.quiz.sampleQuestion, options: newOptions } } };
                          })} placeholder={`Option ${oidx + 1}...`} />
                        </FieldGroup>
                      ))}
                    </div>

                    <FieldGroup label="Correct Answer option (A, B, C, D)">
                      <select
                        value={cfg.quiz.sampleQuestion.correct}
                        onChange={e => setCfg(c => ({ ...c, quiz: { ...c.quiz, sampleQuestion: { ...c.quiz.sampleQuestion, correct: Number(e.target.value) } } }))}
                        style={{ height: "36px", width: "100%", boxSizing: "border-box", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.1)", background: "#111113", padding: "0 8px", fontSize: "13px", color: "#fff", outline: "none", cursor: "pointer" }}
                      >
                        <option value="0">Option A</option>
                        <option value="1">Option B</option>
                        <option value="2">Option C</option>
                        <option value="3">Option D</option>
                      </select>
                    </FieldGroup>
                  </div>

                </div>
              )}

              {/* SECTION: 04. Leaderboard */}
              {activeSubTab === "leaderboard" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <span style={{ fontSize: "11px", fontWeight: "bold", color: "#E8B84B", textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: "'DM Mono', monospace" }}>Fans Leaderboard Content</span>
                  
                  <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
                    <FieldGroup label="Section Badge text">
                      <StyledInput id="l-badge" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.leaderboard.badge} onChange={e => setCfg(c => ({ ...c, leaderboard: { ...c.leaderboard, badge: e.target.value } }))} placeholder="Leaderboard" />
                    </FieldGroup>
                    <FieldGroup label="Heading Prefix text">
                      <StyledInput id="l-h-pref" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.leaderboard.headingPrefix} onChange={e => setCfg(c => ({ ...c, leaderboard: { ...c.leaderboard, headingPrefix: e.target.value } }))} placeholder="Earn your rank among" />
                    </FieldGroup>
                  </div>

                  <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
                    <FieldGroup label="Heading Highlight Red text">
                      <StyledInput id="l-h-red" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.leaderboard.headingRed} onChange={e => setCfg(c => ({ ...c, leaderboard: { ...c.leaderboard, headingRed: e.target.value } }))} placeholder="the top fans." />
                    </FieldGroup>
                    <FieldGroup label="Heading Suffix text">
                      <StyledInput id="l-h-suff" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.leaderboard.headingSuffix || ""} onChange={e => setCfg(c => ({ ...c, leaderboard: { ...c.leaderboard, headingSuffix: e.target.value } }))} placeholder="heading suffix..." />
                    </FieldGroup>
                  </div>

                  <FieldGroup label="Subheading description copy text">
                    <StyledInput id="l-sub" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.leaderboard.subheading} onChange={e => setCfg(c => ({ ...c, leaderboard: { ...c.leaderboard, subheading: e.target.value } }))} placeholder="Leaderboard details copy..." />
                  </FieldGroup>

                  <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
                    <FieldGroup label="Primary CTA button label text">
                      <StyledInput id="l-cta-lbl" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.leaderboard.cta.text} onChange={e => setCfg(c => ({ ...c, leaderboard: { ...c.leaderboard, cta: { ...c.leaderboard.cta, text: e.target.value } } }))} placeholder="View Leaderboard" />
                    </FieldGroup>
                    <FieldGroup label="Primary CTA redirect URL">
                      <StyledInput id="l-cta-href" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.leaderboard.cta.href} onChange={e => setCfg(c => ({ ...c, leaderboard: { ...c.leaderboard, cta: { ...c.leaderboard.cta, href: e.target.value } } }))} placeholder="/leaderboard" />
                    </FieldGroup>
                  </div>

                  {/* Badge Levels CRUD */}
                  <div style={{ borderTop: "1px dashed rgba(255,255,255,0.06)", paddingTop: "12px", display: "flex", flexDirection: "column", gap: "10px" }}>
                    <span style={{ fontSize: "10px", fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.35)", textTransform: "uppercase" }}>Badge progression tier levels (4 levels)</span>
                    <div style={{ display: "grid", gap: "10px", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))" }}>
                      {cfg.leaderboard.badgeLevels.map((lvl, lidx) => (
                        <div key={lidx} style={{ padding: "8px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.04)", background: "rgba(255,255,255,0.01)", display: "flex", flexDirection: "column", gap: "6px" }}>
                          <FieldGroup label="Tier Label">
                            <StyledInput id={`l-lvl-${lidx}-lbl`} focusedField={focusedField} setFocusedField={setFocusedField} value={lvl.label} onChange={e => setCfg(c => {
                              const newLevels = [...c.leaderboard.badgeLevels];
                              newLevels[lidx] = { ...newLevels[lidx], label: e.target.value };
                              return { ...c, leaderboard: { ...c.leaderboard, badgeLevels: newLevels } };
                            })} placeholder="Newcomer" />
                          </FieldGroup>
                          <FieldGroup label="Tiers Theme color code">
                            <StyledInput id={`l-lvl-${lidx}-col`} focusedField={focusedField} setFocusedField={setFocusedField} value={lvl.color} onChange={e => setCfg(c => {
                              const newLevels = [...c.leaderboard.badgeLevels];
                              newLevels[lidx] = { ...newLevels[lidx], color: e.target.value };
                              return { ...c, leaderboard: { ...c.leaderboard, badgeLevels: newLevels } };
                            })} placeholder="#71717a" />
                          </FieldGroup>
                          <FieldGroup label="XP Threshold">
                            <StyledInput id={`l-lvl-${lidx}-xp`} focusedField={focusedField} setFocusedField={setFocusedField} value={lvl.xp} onChange={e => setCfg(c => {
                              const newLevels = [...c.leaderboard.badgeLevels];
                              newLevels[lidx] = { ...newLevels[lidx], xp: e.target.value };
                              return { ...c, leaderboard: { ...c.leaderboard, badgeLevels: newLevels } };
                            })} placeholder="0 XP" />
                          </FieldGroup>
                        </div>
                      ))}
                    </div>
                  </div>

                </div>
              )}

              {/* SECTION: 05. Artwork Gallery */}
              {activeSubTab === "gallery" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <span style={{ fontSize: "11px", fontWeight: "bold", color: "#E8B84B", textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: "'DM Mono', monospace" }}>Artwork Gallery Content</span>
                  
                  <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
                    <FieldGroup label="Section Badge text">
                      <StyledInput id="g-badge" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.gallery.badge} onChange={e => setCfg(c => ({ ...c, gallery: { ...c.gallery, badge: e.target.value } }))} placeholder="Artwork Gallery" />
                    </FieldGroup>
                    <FieldGroup label="Heading Prefix text">
                      <StyledInput id="g-h-pref" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.gallery.headingPrefix} onChange={e => setCfg(c => ({ ...c, gallery: { ...c.gallery, headingPrefix: e.target.value } }))} placeholder="Fan art that captures the" />
                    </FieldGroup>
                  </div>

                  <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
                    <FieldGroup label="Heading Highlight Red text">
                      <StyledInput id="g-h-red" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.gallery.headingRed} onChange={e => setCfg(c => ({ ...c, gallery: { ...c.gallery, headingRed: e.target.value } }))} placeholder="BKP spirit." />
                    </FieldGroup>
                    <FieldGroup label="Heading Suffix text">
                      <StyledInput id="g-h-suff" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.gallery.headingSuffix || ""} onChange={e => setCfg(c => ({ ...c, gallery: { ...c.gallery, headingSuffix: e.target.value } }))} placeholder="heading suffix..." />
                    </FieldGroup>
                  </div>

                  <FieldGroup label="Subheading copy text">
                    <StyledInput id="g-sub" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.gallery.subheading} onChange={e => setCfg(c => ({ ...c, gallery: { ...c.gallery, subheading: e.target.value } }))} placeholder="Gallery description copy..." />
                  </FieldGroup>

                  {/* Gallery Cards CRUD + Cloudinary Uploader */}
                  <div style={{ borderTop: "1px dashed rgba(255,255,255,0.06)", paddingTop: "12px", display: "flex", flexDirection: "column", gap: "10px" }}>
                    <span style={{ fontSize: "10px", fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.35)", textTransform: "uppercase" }}>Gallery Cards with Cloudinary image upload options</span>
                    
                    <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
                      {cfg.gallery.cards.map((crd, cidx) => (
                        <div key={crd.id || cidx} style={{ padding: "10px", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.05)", background: "rgba(255,255,255,0.01)", display: "flex", gap: "10px", alignItems: "flex-start" }}>
                          
                          {/* Image box and file uploader */}
                          <div style={{ display: "flex", flexDirection: "column", gap: "4px", width: "70px", flexShrink: 0 }}>
                            <div style={{ width: "70px", height: "70px", borderRadius: "6px", background: "#000", border: "1px solid rgba(255,255,255,0.1)", overflow: "hidden", position: "relative" }}>
                              {uploadingGalleryCardId === cidx ? (
                                <div style={{ display: "flex", width: "100%", height: "100%", alignItems: "center", justifyContent: "center" }}>
                                  <Loader2 style={{ height: "14px", width: "14px", color: "#E8B84B", animation: "spin 1s linear infinite" }} />
                                </div>
                              ) : (
                                <img src={crd.img || "/logo.png"} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                              )}
                            </div>
                            
                            {/* File Upload trigger button */}
                            <label style={{ display: "inline-flex", padding: "4px 0", borderRadius: "4px", border: "1px solid rgba(232, 184, 75, 0.2)", background: "rgba(232, 184, 75, 0.05)", color: "#E8B84B", fontSize: "8px", fontWeight: "bold", textAlign: "center", cursor: "pointer", justifyContent: "center" }}>
                              Upload
                              <input
                                type="file"
                                onChange={(e) => handleGalleryImageUpload(e, cidx)}
                                accept="image/*"
                                style={{ display: "none" }}
                              />
                            </label>

                            {crd.img && (
                              <button
                                type="button"
                                onClick={() => handleGalleryImageDelete(cidx)}
                                style={{
                                  display: "inline-flex",
                                  padding: "4px 0",
                                  borderRadius: "4px",
                                  border: "1px solid rgba(239, 68, 68, 0.2)",
                                  background: "rgba(239, 68, 68, 0.05)",
                                  color: "#f87171",
                                  fontSize: "8px",
                                  fontWeight: "bold",
                                  textAlign: "center",
                                  cursor: "pointer",
                                  justifyContent: "center",
                                  transition: "all 0.15s ease",
                                  marginTop: "2px"
                                }}
                                onMouseEnter={e => { e.currentTarget.style.background = "rgba(239, 68, 68, 0.15)"; e.currentTarget.style.borderColor = "rgba(239, 68, 68, 0.4)"; }}
                                onMouseLeave={e => { e.currentTarget.style.background = "rgba(239, 68, 68, 0.05)"; e.currentTarget.style.borderColor = "rgba(239, 68, 68, 0.2)"; }}
                              >
                                Delete
                              </button>
                            )}
                          </div>

                          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "6px" }}>
                            <FieldGroup label="Art Card Title">
                              <StyledInput id={`g-card-${cidx}-title`} focusedField={focusedField} setFocusedField={setFocusedField} value={crd.title} onChange={e => setCfg(c => {
                                const newCards = [...c.gallery.cards];
                                newCards[cidx] = { ...newCards[cidx], title: e.target.value };
                                return { ...c, gallery: { ...c.gallery, cards: newCards } };
                              })} placeholder="Title" />
                            </FieldGroup>
                            <FieldGroup label="Artist Credit username">
                              <StyledInput id={`g-card-${cidx}-artist`} focusedField={focusedField} setFocusedField={setFocusedField} value={crd.artist} onChange={e => setCfg(c => {
                                const newCards = [...c.gallery.cards];
                                newCards[cidx] = { ...newCards[cidx], artist: e.target.value };
                                return { ...c, gallery: { ...c.gallery, cards: newCards } };
                              })} placeholder="@artist" />
                            </FieldGroup>
                            <div style={{ display: "grid", gap: "6px", gridTemplateColumns: "1fr 1fr" }}>
                              <FieldGroup label="Likes count">
                                <StyledInput id={`g-card-${cidx}-likes`} type="number" focusedField={focusedField} setFocusedField={setFocusedField} value={crd.likes} onChange={e => setCfg(c => {
                                  const newCards = [...c.gallery.cards];
                                  newCards[cidx] = { ...newCards[cidx], likes: Number(e.target.value) };
                                  return { ...c, gallery: { ...c.gallery, cards: newCards } };
                                })} placeholder="100" />
                              </FieldGroup>
                              <FieldGroup label="Height">
                                <select
                                  value={crd.height}
                                  onChange={e => setCfg(c => {
                                    const newCards = [...c.gallery.cards];
                                    newCards[cidx] = { ...newCards[cidx], height: e.target.value };
                                    return { ...c, gallery: { ...c.gallery, cards: newCards } };
                                  })}
                                  style={{ height: "26px", boxSizing: "border-box", borderRadius: "6px", border: "1px solid rgba(255,255,255,0.1)", background: "#111113", padding: "0 4px", fontSize: "10px", color: "#fff", outline: "none", cursor: "pointer" }}
                                >
                                  <option value="short">Short</option>
                                  <option value="tall">Tall</option>
                                </select>
                              </FieldGroup>
                            </div>
                          </div>

                        </div>
                      ))}
                    </div>
                  </div>

                </div>
              )}

              {/* SECTION: 06. Fan Wall */}
              {activeSubTab === "fanwall" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <span style={{ fontSize: "11px", fontWeight: "bold", color: "#E8B84B", textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: "'DM Mono', monospace" }}>Fan Wall Content</span>
                  
                  <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
                    <FieldGroup label="Section Badge text">
                      <StyledInput id="fw-badge" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.fanwall.badge} onChange={e => setCfg(c => ({ ...c, fanwall: { ...c.fanwall, badge: e.target.value } }))} placeholder="Fan Wall" />
                    </FieldGroup>
                    <FieldGroup label="Heading Prefix text">
                      <StyledInput id="fw-h-pref" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.fanwall.headingPrefix} onChange={e => setCfg(c => ({ ...c, fanwall: { ...c.fanwall, headingPrefix: e.target.value } }))} placeholder="A wall built by" />
                    </FieldGroup>
                  </div>

                  <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
                    <FieldGroup label="Heading Highlight Red text">
                      <StyledInput id="fw-h-red" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.fanwall.headingRed} onChange={e => setCfg(c => ({ ...c, fanwall: { ...c.fanwall, headingRed: e.target.value } }))} placeholder="fans, for fans." />
                    </FieldGroup>
                    <FieldGroup label="Heading Suffix text">
                      <StyledInput id="fw-h-suff" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.fanwall.headingSuffix || ""} onChange={e => setCfg(c => ({ ...c, fanwall: { ...c.fanwall, headingSuffix: e.target.value } }))} placeholder="heading suffix..." />
                    </FieldGroup>
                  </div>

                  <FieldGroup label="Subheading copy text">
                    <StyledInput id="fw-sub" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.fanwall.subheading} onChange={e => setCfg(c => ({ ...c, fanwall: { ...c.fanwall, subheading: e.target.value } }))} placeholder="Fan Wall description copy..." />
                  </FieldGroup>

                  {/* Fan posts CRUD */}
                  <div style={{ borderTop: "1px dashed rgba(255,255,255,0.06)", paddingTop: "12px", display: "flex", flexDirection: "column", gap: "10px" }}>
                    <span style={{ fontSize: "10px", fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.35)", textTransform: "uppercase" }}>Featured Community Posts (4 posts)</span>
                    
                    <div style={{ display: "grid", gap: "10px", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
                      {cfg.fanwall.posts.map((pst, pidx) => (
                        <div key={pst.id || pidx} style={{ padding: "10px", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.04)", background: "rgba(255,255,255,0.008)", display: "flex", flexDirection: "column", gap: "8px" }}>
                          <div style={{ display: "grid", gap: "8px", gridTemplateColumns: "1fr 1fr" }}>
                            <FieldGroup label="User handle">
                              <StyledInput id={`fw-post-${pidx}-user`} focusedField={focusedField} setFocusedField={setFocusedField} value={pst.user} onChange={e => setCfg(c => {
                                const newPosts = [...c.fanwall.posts];
                                newPosts[pidx] = { ...newPosts[pidx], user: e.target.value };
                                return { ...c, fanwall: { ...c.fanwall, posts: newPosts } };
                              })} placeholder="username" />
                            </FieldGroup>
                            <FieldGroup label="Timestamp duration (e.g. 2h ago)">
                              <StyledInput id={`fw-post-${pidx}-time`} focusedField={focusedField} setFocusedField={setFocusedField} value={pst.time} onChange={e => setCfg(c => {
                                const newPosts = [...c.fanwall.posts];
                                newPosts[pidx] = { ...newPosts[pidx], time: e.target.value };
                                return { ...c, fanwall: { ...c.fanwall, posts: newPosts } };
                              })} placeholder="2h ago" />
                            </FieldGroup>
                          </div>
                          <FieldGroup label="Quote comment copy text">
                            <textarea
                              value={pst.text}
                              onChange={e => setCfg(c => {
                                const newPosts = [...c.fanwall.posts];
                                newPosts[pidx] = { ...newPosts[pidx], text: e.target.value };
                                return { ...c, fanwall: { ...c.fanwall, posts: newPosts } };
                              })}
                              rows={2}
                              style={{ width: "100%", boxSizing: "border-box", borderRadius: "6px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", padding: "6px 10px", fontSize: "11px", color: "#fff", outline: "none", resize: "vertical" }}
                              placeholder="Post copy text..."
                            />
                          </FieldGroup>
                          <FieldGroup label="Likes count">
                            <StyledInput id={`fw-post-${pidx}-likes`} type="number" focusedField={focusedField} setFocusedField={setFocusedField} value={pst.likes} onChange={e => setCfg(c => {
                              const newPosts = [...c.fanwall.posts];
                              newPosts[pidx] = { ...newPosts[pidx], likes: Number(e.target.value) };
                              return { ...c, fanwall: { ...c.fanwall, posts: newPosts } };
                            })} placeholder="50" />
                          </FieldGroup>
                        </div>
                      ))}
                    </div>
                  </div>

                </div>
              )}

              {/* SECTION: Closing Banner */}
              {activeSubTab === "closingCta" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <span style={{ fontSize: "11px", fontWeight: "bold", color: "#E8B84B", textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: "'DM Mono', monospace" }}>Closing Cta Banner Content</span>
                  
                  <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
                    <FieldGroup label="Section Badge text">
                      <StyledInput id="cc-badge" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.closingCta.badge} onChange={e => setCfg(c => ({ ...c, closingCta: { ...c.closingCta, badge: e.target.value } }))} placeholder="Active Community" />
                    </FieldGroup>
                    <FieldGroup label="Heading Prefix text">
                      <StyledInput id="cc-h-pref" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.closingCta.headingPrefix} onChange={e => setCfg(c => ({ ...c, closingCta: { ...c.closingCta, headingPrefix: e.target.value } }))} placeholder="Become part of" />
                    </FieldGroup>
                  </div>

                  <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
                    <FieldGroup label="Heading Highlight Red text">
                      <StyledInput id="cc-h-red" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.closingCta.headingRed} onChange={e => setCfg(c => ({ ...c, closingCta: { ...c.closingCta, headingRed: e.target.value } }))} placeholder="Bantai Ki Public." />
                    </FieldGroup>
                    <FieldGroup label="Heading Suffix text">
                      <StyledInput id="cc-h-suff" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.closingCta.headingSuffix || ""} onChange={e => setCfg(c => ({ ...c, closingCta: { ...c.closingCta, headingSuffix: e.target.value } }))} placeholder="heading suffix..." />
                    </FieldGroup>
                  </div>

                  <FieldGroup label="Subheading details copy text">
                    <StyledInput id="cc-sub" focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.closingCta.subheading} onChange={e => setCfg(c => ({ ...c, closingCta: { ...c.closingCta, subheading: e.target.value } }))} placeholder="Closing details copy..." />
                  </FieldGroup>

                  <div style={{ display: "grid", gap: "16px", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
                    {[
                      { key: "cta", label: "Primary CTA Button" },
                      { key: "secondaryCta", label: "Secondary CTA Button" }
                    ].map(({ key, label }) => (
                      <div key={key} style={{ padding: "12px", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.05)", background: "rgba(255,255,255,0.01)", display: "flex", flexDirection: "column", gap: "10px" }}>
                        <span style={{ fontSize: "9px", fontWeight: "bold", color: "#E8B84B", fontFamily: "'DM Mono', monospace" }}>{label}</span>
                        <FieldGroup label="Button Label">
                          <StyledInput id={`cc-${key}-text`} focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.closingCta[key].text} onChange={e => setCfg(c => {
                            const newCc = { ...c.closingCta };
                            newCc[key] = { ...newCc[key], text: e.target.value };
                            return { ...c, closingCta: newCc };
                          })} placeholder="Button label text" />
                        </FieldGroup>
                        <FieldGroup label="Redirect URL Path">
                          <StyledInput id={`cc-${key}-href`} focusedField={focusedField} setFocusedField={setFocusedField} value={cfg.closingCta[key].href} onChange={e => setCfg(c => {
                            const newCc = { ...c.closingCta };
                            newCc[key] = { ...newCc[key], href: e.target.value };
                            return { ...c, closingCta: newCc };
                          })} placeholder="/login" />
                        </FieldGroup>
                      </div>
                    ))}
                  </div>

                </div>
              )}

            </div>
          </div>
        )}

        {/* Tab 4: APK & Screenshot customizer */}
        {activeTab === "app" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            
            {/* Subsection switcher */}
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <span style={{ fontSize: "10px", fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.35)", textTransform: "uppercase" }}>Switch App Customizer tab</span>
              <div style={{ display: "flex", gap: "4px", padding: "3px", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: "10px" }}>
                {[
                  { id: "apk", label: "Android APK releases" },
                  { id: "mockup", label: "Interactive mockup screens" }
                ].map(sub => (
                  <button
                    key={sub.id}
                    onClick={() => setActiveSubTab(sub.id)}
                    style={{
                      flex: 1, padding: "6px 0", borderRadius: "8px", fontSize: "11px", fontWeight: 700, border: "none", cursor: "pointer",
                      background: activeSubTab === sub.id ? "#E8B84B" : "transparent",
                      color: activeSubTab === sub.id ? "#111113" : "rgba(255,255,255,0.5)"
                    }}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "16px" }}>
              
              {/* SUBTAB: Android APK releases */}
              {activeSubTab === "apk" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                  <span style={{ fontSize: "11px", fontWeight: "bold", color: "#E8B84B", textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: "'DM Mono', monospace" }}>Android APK Packages Manager</span>
                  
                  {/* Upload Form */}
                  <form onSubmit={handleCreateApk} style={{ display: "flex", flexDirection: "column", gap: "14px", padding: "16px", borderRadius: "10px", background: "rgba(255,255,255,0.015)", border: "1px solid rgba(255,255,255,0.05)" }}>
                    <span style={{ fontSize: "11px", fontWeight: "bold", color: "#E8B84B", textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: "'DM Mono', monospace" }}>Upload New APK Version</span>
                    
                    <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
                      <FieldGroup label="Package Name">
                        <StyledInput focusedField={focusedField} setFocusedField={setFocusedField} value={apkForm.name} onChange={e => setApkForm(prev => ({ ...prev, name: e.target.value }))} placeholder="HailBantai Android App" required />
                      </FieldGroup>
                      <FieldGroup label="Version (e.g. 1.2.0)">
                        <StyledInput focusedField={focusedField} setFocusedField={setFocusedField} value={apkForm.version} onChange={e => setApkForm(prev => ({ ...prev, version: e.target.value }))} placeholder="e.g. 1.2.0" required />
                      </FieldGroup>
                    </div>

                    <FieldGroup label="Startup Alert Message (Short prompt shown to old app users)">
                      <textarea
                        value={apkForm.releaseNotes}
                        onChange={e => setApkForm(prev => ({ ...prev, releaseNotes: e.target.value }))}
                        rows={2}
                        onFocus={() => setFocusedField("apk-notes")}
                        onBlur={() => setFocusedField(null)}
                        style={{ width: "100%", boxSizing: "border-box", borderRadius: "8px", border: focusedField === "apk-notes" ? "1px solid #E8B84B" : "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.05)", padding: "8px 12px", fontSize: "13px", color: "#fff", outline: "none", resize: "none", fontFamily: "inherit" }}
                        placeholder="e.g. A new version of HAILBANTAI is available (version). Please update to continue."
                      />
                    </FieldGroup>

                    <FieldGroup label="Detailed Changelog (Markdown/HTML, auto-posted to Updates Log page)">
                      <textarea
                        value={apkForm.changelogBody}
                        onChange={e => setApkForm(prev => ({ ...prev, changelogBody: e.target.value }))}
                        rows={4}
                        onFocus={() => setFocusedField("apk-changelog")}
                        onBlur={() => setFocusedField(null)}
                        style={{ width: "100%", boxSizing: "border-box", borderRadius: "8px", border: focusedField === "apk-changelog" ? "1px solid #E8B84B" : "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.05)", padding: "8px 12px", fontSize: "13px", color: "#fff", outline: "none", resize: "vertical", fontFamily: "inherit", lineHeight: "1.5" }}
                        placeholder="Detail the list of changes, bug fixes, features..."
                      />
                    </FieldGroup>

                    {/* File Dropzone */}
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                      <span style={{ fontSize: "10px", fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.35)", textTransform: "uppercase" }}>APK File Binary</span>
                      <div 
                        onClick={() => fileInputRef.current?.click()}
                        style={{
                          border: "1px dashed rgba(232, 184, 75, 0.25)", borderRadius: "8px", padding: "20px", textAlign: "center",
                          background: apkFile ? "rgba(232,184,75,0.02)" : "rgba(255,255,255,0.01)", cursor: apkUploading ? "not-allowed" : "pointer",
                          transition: "all 0.15s ease", display: "flex", flexDirection: "column", alignItems: "center", gap: "8px"
                        }}
                      >
                        <input type="file" ref={fileInputRef} onChange={e => setApkFile(e.target.files[0])} accept=".apk" disabled={apkUploading} style={{ display: "none" }} />
                        <UploadCloud style={{ height: "24px", width: "24px", color: apkFile ? "#E8B84B" : "rgba(255,255,255,0.3)" }} />
                        {apkFile ? (
                          <div style={{ fontSize: "13px", color: "#fff" }}>
                            <span style={{ fontWeight: 600 }}>{apkFile.name}</span>
                            <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.45)", marginLeft: "6px" }}>({(apkFile.size / (1024 * 1024)).toFixed(1)} MB)</span>
                          </div>
                        ) : (
                          <p style={{ margin: 0, fontSize: "12px", color: "rgba(255,255,255,0.45)" }}>Drag and drop or click to select APK package</p>
                        )}
                      </div>
                    </div>

                    {/* Progress */}
                    {apkUploading && (
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px", width: "100%" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", fontFamily: "'DM Mono', monospace", color: "#E8B84B" }}>
                          <span>Uploading to Appwrite storage...</span>
                          <span>{apkUploadProgress}%</span>
                        </div>
                        <div style={{ height: "4px", background: "rgba(255,255,255,0.08)", borderRadius: "4px", overflow: "hidden" }}>
                          <div style={{ width: `${apkUploadProgress}%`, height: "100%", background: "#E8B84B", transition: "width 0.1s ease" }} />
                        </div>
                      </div>
                    )}

                    <div style={{ display: "flex", flexDirection: "column", gap: "12px", paddingTop: "4px" }}>
                      <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
                        <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "12px", color: "#fff" }}>
                          <input type="checkbox" checked={apkForm.isActive} onChange={e => setApkForm(prev => ({ ...prev, isActive: e.target.checked }))} style={{ accentColor: "#E8B84B" }} />
                          Set as Active Release (Primary Download)
                        </label>
                        <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "12px", color: "#fff" }}>
                          <input type="checkbox" checked={apkForm.isMandatory} onChange={e => setApkForm(prev => ({ ...prev, isMandatory: e.target.checked }))} style={{ accentColor: "#E8B84B" }} />
                          Mandatory Update (Strict prompt, disables 'Later')
                        </label>
                      </div>

                      <div style={{ display: "flex", justifyContent: "flex-end" }}>
                        <button
                          type="submit"
                          disabled={apkUploading}
                          style={{
                            display: "flex", alignItems: "center", gap: "6px", padding: "8px 20px", borderRadius: "8px",
                            background: "#E8B84B", color: "#111113", border: "none", fontSize: "12px", fontWeight: 600,
                            cursor: apkUploading ? "not-allowed" : "pointer", transition: "all 0.15s ease", opacity: apkUploading ? 0.6 : 1
                          }}
                        >
                          {apkUploading ? <Loader2 style={{ height: "14px", width: "14px", animation: "spin 1s linear infinite" }} /> : <Plus style={{ height: "14px", width: "14px" }} />}
                          Upload APK
                        </button>
                      </div>
                    </div>
                  </form>

                  {/* CRUD Table */}
                  <div style={{ background: "rgba(255,255,255,0.015)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: "10px", overflow: "hidden" }}>
                    <div style={{ overflowX: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                        <thead>
                          <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.07)", background: "rgba(255,255,255,0.01)" }}>
                            {["Version", "Notes", "File Size", "Status", ""].map((th, index) => (
                              <th key={index} style={{ padding: "10px 14px", fontSize: "10px", fontWeight: "bold", textTransform: "uppercase", letterSpacing: "0.08em", color: "rgba(255,255,255,0.35)", fontFamily: "'DM Mono', monospace" }}>{th}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {apkReleases.map(rel => {
                            const isActive = activeReleaseId === rel.$id;
                            return (
                              <tr key={rel.$id} style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                                <td style={{ padding: "12px 14px", fontSize: "13px", fontWeight: 600, color: "#fff", whiteSpace: "nowrap" }}>v{rel.version}</td>
                                <td style={{ padding: "12px 14px", fontSize: "12px", color: "rgba(255,255,255,0.45)", minWidth: "220px" }}>
                                  {editingApkId === rel.$id ? (
                                    <div style={{ display: "flex", flexDirection: "column", gap: "6px", width: "100%" }}>
                                      <textarea
                                        value={editNotes}
                                        onChange={(e) => setEditNotes(e.target.value)}
                                        rows={3}
                                        style={{ width: "100%", padding: "6px 8px", borderRadius: "6px", background: "rgba(0,0,0,0.5)", border: "1px solid rgba(232, 184, 75, 0.4)", color: "#fff", fontSize: "11px", resize: "vertical", fontFamily: "sans-serif", lineHeight: "1.4" }}
                                      />
                                      <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "11px", color: "#fff" }}>
                                        <input type="checkbox" checked={editIsMandatory} onChange={e => setEditIsMandatory(e.target.checked)} style={{ accentColor: "#E8B84B" }} />
                                        Mandatory Update
                                      </label>
                                      <div style={{ display: "flex", gap: "6px" }}>
                                        <button type="button" onClick={() => handleSaveEditNotes(rel.$id)} style={{ padding: "4px 8px", borderRadius: "4px", background: "#E8B84B", color: "#000", border: "none", fontWeight: "bold", fontSize: "10px", cursor: "pointer" }}>Save</button>
                                        <button type="button" onClick={() => setEditingApkId(null)} style={{ padding: "4px 8px", borderRadius: "4px", background: "rgba(255, 255, 255, 0.08)", color: "#fff", border: "none", fontSize: "10px", cursor: "pointer" }}>Cancel</button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div style={{ maxWidth: "200px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{rel.releaseNotes || "-"}</div>
                                  )}
                                </td>
                                <td style={{ padding: "12px 14px", fontSize: "12px", color: "rgba(255,255,255,0.4)", fontFamily: "'DM Mono', monospace" }}>{rel.fileSize}</td>
                                <td style={{ padding: "12px 14px" }}>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleApkActive(rel.$id, isActive)}
                                    style={{
                                      display: "inline-flex", alignItems: "center", gap: "4px", padding: "4px 10px", borderRadius: "20px", fontSize: "10px", fontWeight: "bold", textTransform: "uppercase", fontFamily: "'DM Mono', monospace",
                                      border: isActive ? "1px solid rgba(16,185,129,0.2)" : "1px solid rgba(255,255,255,0.1)",
                                      background: isActive ? "rgba(16,185,129,0.08)" : "transparent",
                                      color: isActive ? "#10B981" : "rgba(255,255,255,0.45)", cursor: "pointer"
                                    }}
                                  >
                                    <span style={{ width: "4px", height: "4px", borderRadius: "50%", background: isActive ? "#10B981" : "rgba(255,255,255,0.45)" }} />
                                    {isActive ? "Active" : "Inactive"}
                                  </button>
                                </td>
                                <td style={{ padding: "12px 14px", textAlign: "right" }}>
                                  <div style={{ display: "flex", gap: "6px", justifyContent: "flex-end", position: "relative", alignItems: "center" }}>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingApkId(rel.$id);
                                        const note = rel.releaseNotes || "";
                                        if (note.startsWith("[MANDATORY]")) {
                                          setEditNotes(note.substring("[MANDATORY]".length).trim());
                                          setEditIsMandatory(true);
                                        } else {
                                          setEditNotes(note);
                                          setEditIsMandatory(false);
                                        }
                                      }}
                                      style={{ border: "1px solid rgba(232, 184, 75, 0.15)", background: "transparent", color: "rgba(232, 184, 75, 0.6)", padding: "6px", borderRadius: "6px", cursor: "pointer", display: "flex", alignItems: "center" }}
                                      title="Edit description"
                                    >
                                      <Pencil style={{ height: "13px", width: "13px" }} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDeleteConfirmId(rel.$id)}
                                      style={{ border: "1px solid rgba(239, 68, 68, 0.15)", background: "transparent", color: "rgba(239, 68, 68, 0.6)", padding: "6px", borderRadius: "6px", cursor: "pointer", display: "flex", alignItems: "center" }}
                                    >
                                      <Trash2 style={{ height: "13px", width: "13px" }} />
                                    </button>
                                    
                                    <AnimatePresence>
                                      {deleteConfirmId === rel.$id && (
                                        <motion.div
                                          initial={{ opacity: 0, scale: 0.92, y: -6 }}
                                          animate={{ opacity: 1, scale: 1, y: 0 }}
                                          exit={{ opacity: 0, scale: 0.92 }}
                                          style={{ position: "absolute", bottom: "calc(100% + 6px)", right: 0, zIndex: 100, background: "#151518", border: "1px solid rgba(239, 68, 68, 0.25)", borderRadius: "8px", padding: "10px", width: "160px", boxShadow: "0 6px 20px rgba(0,0,0,0.5)", textAlign: "left" }}
                                        >
                                          <p style={{ margin: "0 0 8px", fontSize: "11px", color: "rgba(255,255,255,0.7)" }}>Delete package?</p>
                                          <div style={{ display: "flex", gap: "4px" }}>
                                            <button type="button" onClick={() => setDeleteConfirmId(null)} style={{ flex: 1, padding: "4px 0", borderRadius: "4px", border: "1px solid rgba(255,255,255,0.1)", background: "transparent", color: "rgba(255,255,255,0.6)", fontSize: "10px", cursor: "pointer" }}>Cancel</button>
                                            <button type="button" onClick={() => handleDeleteApk(rel.$id, rel.fileId)} style={{ flex: 1, padding: "4px 0", borderRadius: "4px", border: "1px solid rgba(239, 68, 68, 0.3)", background: "rgba(239, 68, 68, 0.12)", color: "#f47373", fontSize: "10px", fontWeight: "bold", cursor: "pointer" }}>Delete</button>
                                          </div>
                                        </motion.div>
                                      )}
                                    </AnimatePresence>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                          {apkReleases.length === 0 && (
                            <tr>
                              <td colSpan={5} style={{ padding: "20px", textAlign: "center", fontSize: "12px", color: "rgba(255,255,255,0.3)" }}>No package uploads.</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                    {totalApk > 5 && (
                      <div style={{ display: "flex", justifyBetween: "space-between", alignItems: "center", padding: "10px 14px", borderTop: "1px solid rgba(255,255,255,0.05)", background: "rgba(255,255,255,0.01)", display: "flex", justifyContent: "space-between" }}>
                        <button type="button" disabled={apkPage === 0} onClick={() => setApkPage(p => Math.max(0, p - 1))} style={{ display: "inline-flex", alignItems: "center", gap: "4px", background: "transparent", border: "1px solid rgba(255,255,255,0.08)", color: apkPage === 0 ? "rgba(255,255,255,0.2)" : "#fff", borderRadius: "6px", padding: "4px 8px", fontSize: "11px", cursor: apkPage === 0 ? "not-allowed" : "pointer" }}>
                          <ChevronLeft style={{ height: "14px", width: "14px" }} /> Prev
                        </button>
                        <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.35)", fontFamily: "'DM Mono', monospace" }}>Page {apkPage + 1} of {Math.ceil(totalApk / 5)}</span>
                        <button type="button" disabled={(apkPage + 1) * 5 >= totalApk} onClick={() => setApkPage(p => p + 1)} style={{ display: "inline-flex", alignItems: "center", gap: "4px", background: "transparent", border: "1px solid rgba(255,255,255,0.08)", color: (apkPage + 1) * 5 >= totalApk ? "rgba(255,255,255,0.2)" : "#fff", borderRadius: "6px", padding: "4px 8px", fontSize: "11px", cursor: (apkPage + 1) * 5 >= totalApk ? "not-allowed" : "pointer" }}>
                          Next <ChevronRight style={{ height: "14px", width: "14px" }} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* SUBTAB: Interactive mockup screens */}
              {activeSubTab === "mockup" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                  <div style={{ display: "grid", gap: "20px", gridTemplateColumns: "1fr auto" }}>
                    
                    {/* Left Column: slides CRUD */}
                    <div style={{ display: "flex", flexDirection: "column", gap: "16px", minWidth: 0 }}>
                      <FieldGroup label="Add App Screenshot">
                        <div 
                          onClick={() => screenshotInputRef.current?.click()}
                          style={{
                            border: "1px dashed rgba(232, 184, 75, 0.25)", borderRadius: "8px", padding: "16px", textAlign: "center",
                            background: "rgba(255,255,255,0.01)", cursor: uploadingMockupSlide ? "not-allowed" : "pointer",
                            transition: "all 0.15s ease", display: "flex", flexDirection: "column", alignItems: "center", gap: "6px"
                          }}
                        >
                          <input type="file" ref={screenshotInputRef} onChange={handleUploadMockupSlide} accept="image/png, image/jpeg, image/webp" disabled={uploadingMockupSlide} style={{ display: "none" }} />
                          <UploadCloud style={{ height: "20px", width: "20px", color: "#E8B84B" }} />
                          <p style={{ margin: 0, fontSize: "11px", color: "rgba(255,255,255,0.45)" }}>PNG, JPEG, WEBP. Best resolution at 390×844px.</p>
                        </div>
                      </FieldGroup>

                      {uploadingMockupSlide && (
                        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                          <div style={{ display: "flex", justifyBetween: "space-between", fontSize: "11px", color: "#E8B84B", fontFamily: "'DM Mono', monospace", justifyContent: "space-between" }}>
                            <span>Uploading mockup screenshot...</span>
                            <span>{mockupSlideProgress}%</span>
                          </div>
                          <div style={{ height: "4px", background: "rgba(255,255,255,0.08)", borderRadius: "4px", overflow: "hidden" }}>
                            <div style={{ width: `${mockupSlideProgress}%`, height: "100%", background: "#E8B84B", transition: "width 0.1s ease" }} />
                          </div>
                        </div>
                      )}

                      {/* Slide thumbnails */}
                      {mockupConfig.slides.length > 0 && (
                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                          <span style={{ fontSize: "10px", fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.35)", textTransform: "uppercase" }}>Mockup screenshots slides ({mockupConfig.slides.length})</span>
                          <div style={{ display: "flex", gap: "10px", overflowX: "auto", paddingBottom: "10px" }}>
                            {mockupConfig.slides.map((slide, index) => {
                              const isSelected = selectedSlideIndex === index;
                              const isDefault = mockupConfig.activeSlideIndex === index;
                              const imageUrl = slide.fileId.startsWith("mock-") ? "/logo.png" : mockupService.getImageUrl(slide.fileId, 100);
                              return (
                                <div 
                                  key={index} onClick={() => setSelectedSlideIndex(index)}
                                  style={{
                                    flexShrink: 0, width: "90px", padding: "8px", borderRadius: "10px", cursor: "pointer", transition: "all 0.15s ease",
                                    background: isSelected ? "rgba(232, 184, 75, 0.06)" : "rgba(255,255,255,0.02)",
                                    border: isSelected ? "1.5px solid #E8B84B" : "1.5px solid rgba(255,255,255,0.06)",
                                    display: "flex", flexDirection: "column", gap: "6px"
                                  }}
                                >
                                  <div style={{ position: "relative", height: "110px", background: "#000", borderRadius: "6px", overflow: "hidden" }}>
                                    {imageUrl && (
                                      <img src={imageUrl} alt="" style={{ objectFit: slide.fitMode === "cover" ? "cover" : "contain", width: "100%", height: "100%", transform: `scale(${slide.scale || 1.0})` }} />
                                    )}
                                    {isDefault && <div style={{ position: "absolute", top: "4px", left: "4px", padding: "1px 4px", fontSize: "7px", fontWeight: "bold", background: "#E8B84B", color: "#000", borderRadius: "3px" }}>DEFAULT</div>}
                                  </div>
                                  <input
                                    type="text" value={slide.label}
                                    onChange={e => {
                                      const newSlides = [...mockupConfig.slides];
                                      newSlides[index].label = e.target.value;
                                      setMockupConfig(prev => ({ ...prev, slides: newSlides }));
                                    }}
                                    onClick={e => e.stopPropagation()}
                                    style={{ width: "100%", boxSizing: "border-box", background: "rgba(255,255,255,0.08)", border: "none", borderRadius: "4px", fontSize: "10px", color: "#fff", padding: "3px 6px", outline: "none", textAlign: "center" }}
                                  />
                                  <div style={{ display: "flex", justifyBetween: "space-between", gap: "2px", justifyContent: "space-between" }}>
                                    <button type="button" onClick={(e) => { e.stopPropagation(); handleMoveSlide(index, "left"); }} disabled={index === 0} style={{ border: "none", background: "transparent", cursor: index === 0 ? "not-allowed" : "pointer", color: index === 0 ? "rgba(255,255,255,0.15)" : "#fff", padding: 0 }}><ChevronLeft style={{ height: "14px", width: "14px" }} /></button>
                                    <button type="button" onClick={(e) => { e.stopPropagation(); handleDeleteMockupSlide(index, slide.fileId); }} style={{ border: "none", background: "transparent", cursor: "pointer", color: "rgba(239,68,68,0.65)", padding: 0 }}><Trash2 style={{ height: "12px", width: "12px" }} /></button>
                                    <button type="button" onClick={(e) => { e.stopPropagation(); handleMoveSlide(index, "right"); }} disabled={index === mockupConfig.slides.length - 1} style={{ border: "none", background: "transparent", cursor: index === mockupConfig.slides.length - 1 ? "not-allowed" : "pointer", color: index === mockupConfig.slides.length - 1 ? "rgba(255,255,255,0.15)" : "#fff", padding: 0 }}><ChevronRight style={{ height: "14px", width: "14px" }} /></button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Offset details */}
                      {activeSlide && (
                        <div style={{ display: "flex", flexDirection: "column", gap: "14px", padding: "16px", borderRadius: "10px", background: "rgba(255,255,255,0.015)", border: "1px solid rgba(255,255,255,0.05)" }}>
                          <span style={{ fontSize: "11px", fontWeight: "bold", color: "#E8B84B", textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: "'DM Mono', monospace" }}>Fit Controls: {activeSlide.label}</span>
                          <FieldGroup label="Fit Mode">
                            <div style={{ display: "flex", padding: "3px", background: "rgba(255,255,255,0.03)", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.07)", alignSelf: "flex-start" }}>
                              {["cover", "contain", "none"].map(mode => (
                                <button key={mode} type="button" onClick={() => updateActiveSlideFit("fitMode", mode)} style={{ border: "none", cursor: "pointer", padding: "4px 14px", borderRadius: "6px", fontSize: "11px", fontWeight: 600, background: activeSlide.fitMode === mode ? "#E8B84B" : "transparent", color: activeSlide.fitMode === mode ? "#111113" : "rgba(255,255,255,0.45)" }}>{mode}</button>
                              ))}
                            </div>
                          </FieldGroup>
                          <FieldGroup label={`Offset X: ${activeSlide.offsetX || 0}px`}><input type="range" min="-50" max="50" value={activeSlide.offsetX || 0} onChange={e => updateActiveSlideFit("offsetX", Number(e.target.value))} style={{ width: "100%", accentColor: "#E8B84B" }} /></FieldGroup>
                          <FieldGroup label={`Offset Y: ${activeSlide.offsetY || 0}px`}><input type="range" min="-50" max="50" value={activeSlide.offsetY || 0} onChange={e => updateActiveSlideFit("offsetY", Number(e.target.value))} style={{ width: "100%", accentColor: "#E8B84B" }} /></FieldGroup>
                          <FieldGroup label={`Zoom Scale: ${(activeSlide.scale || 1.0).toFixed(2)}x`}><input type="range" min="0.8" max="1.5" step="0.05" value={activeSlide.scale || 1.0} onChange={e => updateActiveSlideFit("scale", Number(e.target.value))} style={{ width: "100%", accentColor: "#E8B84B" }} /></FieldGroup>
                        </div>
                      )}
                    </div>

                    {/* Right column: live mockup bezel */}
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: builderPreviewMode === "live" ? "240px" : "120px", transition: "width 0.3s cubic-bezier(0.4, 0, 0.2, 1)" }}>
                      <span style={{ fontSize: "9px", fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.3)", textTransform: "uppercase", marginBottom: "8px" }}>Live preview</span>
                      <div style={{ display: "flex", padding: "2px", background: "rgba(255,255,255,0.03)", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.07)", marginBottom: "12px", width: "100%" }}>
                        {["fit", "live"].map(mode => (
                          <button key={mode} type="button" onClick={() => setBuilderPreviewMode(mode)} style={{ flex: 1, border: "none", cursor: "pointer", padding: "4px 0", borderRadius: "6px", fontSize: "11px", fontWeight: 600, background: builderPreviewMode === mode ? "#E8B84B" : "transparent", color: builderPreviewMode === mode ? "#111113" : "rgba(255,255,255,0.5)" }}>{mode}</button>
                        ))}
                      </div>

                      {builderPreviewMode === "live" ? (
                        <div style={{ transform: "scale(0.7)", transformOrigin: "top center", height: "420px" }}>
                          <SmartphoneMockup mode="admin" slides={mockupConfig.slides} activeSlideIndex={mockupConfig.activeSlideIndex} overlayEnabled={mockupConfig.overlayEnabled} />
                        </div>
                      ) : (
                        <div style={{ position: "relative", width: "100px", height: "200px", borderRadius: "16px", background: "#08080a", border: "4px solid #1a1a1f", overflow: "hidden" }}>
                          {activeSlide ? (
                            <img src={activeSlide.fileId.startsWith("mock-") ? "/logo.png" : mockupService.getImageUrl(activeSlide.fileId, 200)} alt="" style={{ objectFit: activeSlide.fitMode === "cover" ? "cover" : "contain", width: "100%", height: "100%", transform: `scale(${activeSlide.scale || 1.0})` }} />
                          ) : (
                            <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#111" }}><Smartphone style={{ height: "20px", width: "20px", color: "rgba(255,255,255,0.15)" }} /></div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Mockup Save Configs */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px", borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "16px" }}>
                    <div style={{ display: "grid", gap: "16px", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
                      <FieldGroup label="Autoplay interval (seconds)">
                        <StyledInput type="number" min="0" focusedField={focusedField} setFocusedField={setFocusedField} value={mockupConfig.autoplayInterval / 1000} onChange={e => setMockupConfig(prev => ({ ...prev, autoplayInterval: Math.max(0, Number(e.target.value)) * 1000 }))} placeholder="e.g. 4 seconds" />
                      </FieldGroup>
                      <FieldGroup label="Active Default Slide">
                        <select
                          value={mockupConfig.activeSlideIndex}
                          onChange={e => setMockupConfig(prev => ({ ...prev, activeSlideIndex: Number(e.target.value) }))}
                          style={{ height: "36px", width: "100%", boxSizing: "border-box", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.1)", background: "#111113", padding: "0 8px", fontSize: "13px", color: "#fff", outline: "none", cursor: "pointer" }}
                        >
                          {mockupConfig.slides.map((s, idx) => (
                            <option key={idx} value={idx}>{s.label || `Slide ${idx + 1}`}</option>
                          ))}
                        </select>
                      </FieldGroup>
                    </div>

                    <div style={{ display: "flex", justifyBetween: "space-between", alignItems: "center", paddingTop: "4px", display: "flex", justifyContent: "space-between" }}>
                      <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "12px", color: "#fff" }}>
                        <input type="checkbox" checked={mockupConfig.overlayEnabled} onChange={e => setMockupConfig(prev => ({ ...prev, overlayEnabled: e.target.checked }))} style={{ accentColor: "#E8B84B" }} />
                        Show pulsing community truth live badge overlay
                      </label>
                      <button type="button" onClick={handleSaveMockupConfig} style={{ display: "flex", alignItems: "center", gap: "6px", padding: "8px 20px", borderRadius: "8px", background: "#E8B84B", color: "#111113", border: "none", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}>
                        <Save style={{ height: "14px", width: "14px" }} /> Save Config
                      </button>
                    </div>
                  </div>
                </div>
              )}

            </div>
          </div>
        )}

      </div>

      {/* Info notice block */}
      <div style={{ display: "flex", gap: "12px", padding: "16px", borderRadius: "12px", background: "rgba(255,255,255,0.015)", border: "1px solid rgba(255,255,255,0.05)" }}>
        <CheckCircle2 style={{ height: "16px", width: "16px", color: "#10B981", flexShrink: 0, marginTop: "2px" }} />
        <div style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", color: "rgba(255,255,255,0.4)" }}>
          <p style={{ margin: 0 }}><span style={{ fontWeight: "bold", color: "#fff" }}>Featured components</span> are synced automatically with Appwrite databases and Cloudinary media buckets.</p>
          <p style={{ margin: 0 }}><span style={{ fontWeight: "bold", color: "#fff" }}>Changes</span> apply to the production-ready responsive layout in real time.</p>
        </div>
      </div>

      {/* ── Sticky Save changes strip - HIDES until fields are dirty ── */}
      <AnimatePresence>
        {isDirty && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: "spring", stiffness: 450, damping: 38 }}
            style={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 90, pointerEvents: "none" }}
          >
            <div style={{ maxWidth: "760px", marginLeft: "auto", marginRight: "auto", paddingLeft: "16px", paddingRight: "16px", paddingBottom: "20px", pointerEvents: "auto" }}>
              <div
                style={{
                  display: "flex", alignItems: "center", justifyBetween: "space-between", gap: "16px", padding: "12px 20px", borderRadius: "16px",
                  border: "1px solid rgba(255, 255, 255, 0.08)", background: "rgba(18,18,20,0.94)", backdropFilter: "blur(16px)",
                  boxShadow: "0 10px 40px rgba(0,0,0,0.6)", display: "flex", justifyContent: "space-between"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ position: "relative", display: "flex", h: "6px", w: "6px", height: "6px", width: "6px" }}>
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-orange-400" />
                  </span>
                  <span style={{ fontSize: "12px", color: "rgba(255,255,255,0.4)", fontWeight: 500 }}>Unsaved changes in fields</span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <button
                    type="button"
                    onClick={handleDiscardChanges}
                    disabled={saving}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "8px 16px",
                      borderRadius: "10px",
                      background: "transparent",
                      border: "1px solid rgba(255,255,255,0.1)",
                      color: "rgba(255,255,255,0.6)",
                      fontSize: "13px",
                      fontWeight: "600",
                      cursor: "pointer",
                      transition: "all 0.15s ease"
                    }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = "rgba(255,255,255,0.25)"; e.currentTarget.style.color = "#fff"; }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)"; e.currentTarget.style.color = "rgba(255,255,255,0.6)"; }}
                  >
                    Discard Changes
                  </button>

                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    style={{
                      display: "flex", alignItems: "center", gap: "6px", padding: "8px 20px", borderRadius: "10px",
                      background: "#E8B84B", color: "#111113", border: "none", fontSize: "13px", fontWeight: "bold",
                      cursor: "pointer", transition: "all 0.15s ease", opacity: saving ? 0.6 : 1
                    }}
                  >
                    {saving ? (
                      <><Loader2 style={{ height: "14px", width: "14px", animation: "spin 1s linear infinite" }} /> Saving…</>
                    ) : (
                      <><Save style={{ height: "14px", width: "14px" }} /> Save Changes</>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
export default HomepageBuilder;