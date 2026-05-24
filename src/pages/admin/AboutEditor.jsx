import { useState, useEffect } from "react";
import { databases } from "@/lib/appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey, clearCache, setCache } from "@/lib/queryCache";
import { useToast } from "@/context/ToastContext";
import { motion, AnimatePresence } from "framer-motion";
import {
  Layers, Plus, Trash2, Save, Loader2, ShieldAlert,
  ArrowRight, Shield, Trophy, MessageSquare, CheckSquare,
  ArrowUp, ArrowDown, Type, Edit, Eye, EyeOff
} from "lucide-react";

const DB = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLL = "homepage_config";
const DOC_ID = "about";

const THEME_OPTIONS = [
  { value: "red", label: "Crimson Red (#E11D48)", color: "#E11D48" },
  { value: "gold", label: "Amber Gold (#E8B84B)", color: "#E8B84B" },
  { value: "blue", label: "Sky Blue (#3B82F6)", color: "#3B82F6" },
  { value: "emerald", label: "Emerald Green (#10B981)", color: "#10B981" }
];

const FONT_OPTIONS = [
  { value: "Outfit", label: "Outfit (Modern Sans)" },
  { value: "Instrument Serif", label: "Instrument Serif (Italic Elegant)" },
  { value: "Inter", label: "Inter (Classic Technical)" },
  { value: "Playfair Display", label: "Playfair Display (Premium Editorial)" }
];

const DEFAULT_ABOUT_CONFIG = {
  theme: "red",
  fontFamily: "Outfit",
  header: {
    title: "About",
    accentText: "HailBantai",
    subtitle: "The definitive community-driven cultural archive and active hub for Emiway Bantai Ki Public.",
    enabled: true
  },
  sections: [
    {
      id: "sec_who",
      type: "text",
      title: "Our Mission & BKP Culture",
      body: "HailBantai was designed and engineered as a central, verified reference point for Emiway Bantai's streaming milestones, chart-topping records, global awards, and philanthropic deeds. The Bantai Ki Public (BKP) community stands as one of the most passionate forces in global Hip Hop, and this platform is built to immortalize that culture.\n\nEvery milestone and historical record indexed on this site is crowdsourced from real fans, vetted with rigorous moderation processes, and archived onto public-facing, search-engine crawlable views to guarantee transparent, permanent access for music critics and the general public alike.",
      enabled: true
    },
    {
      id: "sec_guide",
      type: "text",
      title: "BKP Member Playbook & Guide",
      body: "Getting started on HailBantai is simple but offers deep gamified rewards. By creating a free account, you unlock a personalized BKP Profile Card, initialize your Daily Streak Multiplier, and receive a starting rank of 'Nakli'. To level up:\n\n1. Play Discography Quizzes: Challenge your lyrics comprehension and timeline knowledge to earn raw XP.\n2. Participate in the Culture: Upload fan paintings to the Fan Artworks Gallery, write active comments on the public Fan Wall, and chat in the real-time Chatroom.\n3. Secure Verified Badges: Upload digital ticket stubs or memory proofs from Emiway's historic concerts to earn certified profile badges reviewed by administrators.",
      enabled: true
    },
    {
      id: "sec_modules",
      type: "cards",
      title: "Core Platform Modules",
      cards: [
        { title: "Verified Milestone Proofs", text: "A public, bulletproof database detailing streaming benchmarks, music video view count records, and official awards verified with direct digital sources.", icon: "Shield" },
        { title: "Gamified XP & Leaderboards", text: "Climb the active community leaderboard. Earn XP through quizzes, streak check-ins, and community engagement to level up your card ranks from Nakli to Legend.", icon: "Trophy" },
        { title: "Real-time Live Chatroom", text: "Connect with thousands of BKP fans in our lightning-fast live chatroom featuring automated worker-driven cleanup cycles.", icon: "MessageSquare" },
        { title: "Culture Wall & Galleries", text: "A dedicated creative canvas. Post thoughts on the moderatable Fan Wall or submit graphic designs and illustrations to the Artworks Showcase.", icon: "CheckSquare" }
      ],
      enabled: true
    },
    {
      id: "sec_team",
      type: "team",
      title: "Platform Core Team",
      members: [
        {
          name: "Harsh",
          role: "Platform Lead & Full Stack Architect",
          links: [
            { platform: "github", href: "https://github.com/Harsh-Tayal007", enabled: true },
            { platform: "linkedin", href: "https://www.linkedin.com/in/harsh-tayal-619521247", enabled: true },
            { platform: "instagram", href: "https://www.instagram.com/harshisweeb/", enabled: true },
            { platform: "discord", href: "https://discord.gg/eZcF8eMu", enabled: true }
          ]
        },
        {
          name: "Kuldeep",
          role: "Core Developer & Systems Integrator",
          links: [
            { platform: "github", href: "https://github.com/kuldeepvashisth", enabled: true },
            { platform: "linkedin", href: "https://www.linkedin.com/in/kuldeep-vashisth-974630380", enabled: true }
          ]
        }
      ],
      enabled: true
    },
    {
      id: "sec_cta",
      type: "cta",
      title: "Ready to Join Bantai Ki Public?",
      text: "Claim your official BKP profile card, verify your concert badges, rank up on the global leaderboard, and keep the culture growing!",
      btnText: "Claim Your BKP Card",
      btnHref: "/register",
      enabled: true
    }
  ]
};

const labelStyle = {
  display: "block",
  fontFamily: "'DM Mono', monospace",
  fontSize: "11px",
  letterSpacing: "0.1em",
  textTransform: "uppercase",
  color: "rgba(255,255,255,0.55)",
  fontWeight: 500,
  marginBottom: "6px"
};

const inputStyle = (focused) => ({
  width: "100%",
  background: "rgba(255,255,255,0.05)",
  border: focused ? "1px solid #E8B84B" : "1px solid rgba(255,255,255,0.08)",
  borderRadius: "8px",
  padding: "10px 14px",
  color: "#fff",
  fontSize: "13px",
  fontFamily: "'Inter', sans-serif",
  outline: "none",
  boxSizing: "border-box",
  transition: "border-color 0.15s ease"
});

export function AboutEditor() {
  const { showSuccess, showError } = useToast();
  const [focusedField, setFocusedField] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [config, setConfig] = useState(DEFAULT_ABOUT_CONFIG);

  const { data: dbData, loading, refetch } = useQuery(
    cacheKey("admin", "about_config"),
    async () => {
      try {
        const doc = await databases.getDocument(DB, COLL, DOC_ID);
        if (doc && doc.config) {
          return JSON.parse(doc.config);
        }
      } catch (err) {
        if (err.code === 404) {
          return DEFAULT_ABOUT_CONFIG;
        }
        throw err;
      }
      return DEFAULT_ABOUT_CONFIG;
    },
    { ttl: 30 * 1000 }
  );

  useEffect(() => {
    if (dbData) {
      setConfig(dbData);
    }
  }, [dbData]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      try {
        await databases.getDocument(DB, COLL, DOC_ID);
        await databases.updateDocument(DB, COLL, DOC_ID, {
          config: JSON.stringify(config)
        });
      } catch (err) {
        if (err.code === 404) {
          await databases.createDocument(DB, COLL, DOC_ID, {
            config: JSON.stringify(config)
          });
        } else {
          throw err;
        }
      }

      showSuccess("About Page configuration saved successfully!");
      setCache(cacheKey("admin", "about_config"), config, 30 * 1000);
      clearCache("about"); // clear global public cache
      refetch();
    } catch (err) {
      showError("Failed to save configuration: " + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  // Section manipulation
  const addSection = (type) => {
    const newSec = {
      id: "sec_" + Date.now(),
      type,
      title: "New " + type.toUpperCase() + " Section",
      enabled: true
    };
    if (type === "text") newSec.body = "Configure your text details here.";
    if (type === "cards") newSec.cards = [];
    if (type === "team") newSec.members = [];
    if (type === "cta") {
      newSec.text = "Call to action paragraph details.";
      newSec.btnText = "Action Button";
      newSec.btnHref = "/";
    }

    setConfig(prev => ({
      ...prev,
      sections: [...prev.sections, newSec]
    }));
  };

  const removeSection = (idx) => {
    setConfig(prev => ({
      ...prev,
      sections: prev.sections.filter((_, i) => i !== idx)
    }));
  };

  const moveSection = (idx, direction) => {
    const copy = [...config.sections];
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= copy.length) return;
    const temp = copy[idx];
    copy[idx] = copy[targetIdx];
    copy[targetIdx] = temp;
    setConfig(prev => ({ ...prev, sections: copy }));
  };

  const updateSectionMeta = (idx, field, value) => {
    setConfig(prev => {
      const copy = [...prev.sections];
      copy[idx] = { ...copy[idx], [field]: value };
      return { ...prev, sections: copy };
    });
  };

  // Specific Cards update
  const addCardItem = (secIdx) => {
    setConfig(prev => {
      const copy = [...prev.sections];
      const sec = { ...copy[secIdx] };
      sec.cards = [...sec.cards, { title: "New Feature", text: "Short body description.", icon: "Shield" }];
      copy[secIdx] = sec;
      return { ...prev, sections: copy };
    });
  };

  const updateCardItem = (secIdx, cardIdx, field, value) => {
    setConfig(prev => {
      const copy = [...prev.sections];
      const sec = { ...copy[secIdx] };
      const cardsCopy = [...sec.cards];
      cardsCopy[cardIdx] = { ...cardsCopy[cardIdx], [field]: value };
      sec.cards = cardsCopy;
      copy[secIdx] = sec;
      return { ...prev, sections: copy };
    });
  };

  const removeCardItem = (secIdx, cardIdx) => {
    setConfig(prev => {
      const copy = [...prev.sections];
      const sec = { ...copy[secIdx] };
      sec.cards = sec.cards.filter((_, i) => i !== cardIdx);
      copy[secIdx] = sec;
      return { ...prev, sections: copy };
    });
  };

  // Specific Team update
  const addTeamMember = (secIdx) => {
    setConfig(prev => {
      const copy = [...prev.sections];
      const sec = { ...copy[secIdx] };
      sec.members = [...sec.members, { name: "Team Member Name", role: "Contributor", links: [] }];
      copy[secIdx] = sec;
      return { ...prev, sections: copy };
    });
  };

  const updateTeamMember = (secIdx, memIdx, field, value) => {
    setConfig(prev => {
      const copy = [...prev.sections];
      const sec = { ...copy[secIdx] };
      const mems = [...sec.members];
      mems[memIdx] = { ...mems[memIdx], [field]: value };
      sec.members = mems;
      copy[secIdx] = sec;
      return { ...prev, sections: copy };
    });
  };

  const removeTeamMember = (secIdx, memIdx) => {
    setConfig(prev => {
      const copy = [...prev.sections];
      const sec = { ...copy[secIdx] };
      sec.members = sec.members.filter((_, i) => i !== memIdx);
      copy[secIdx] = sec;
      return { ...prev, sections: copy };
    });
  };

  // Team Links
  const addTeamLink = (secIdx, memIdx) => {
    setConfig(prev => {
      const copy = [...prev.sections];
      const sec = { ...copy[secIdx] };
      const mems = [...sec.members];
      const mem = { ...mems[memIdx] };
      mem.links = [...mem.links, { platform: "github", href: "https://", enabled: true }];
      mems[memIdx] = mem;
      sec.members = mems;
      copy[secIdx] = sec;
      return { ...prev, sections: copy };
    });
  };

  const updateTeamLink = (secIdx, memIdx, linkIdx, field, value) => {
    setConfig(prev => {
      const copy = [...prev.sections];
      const sec = { ...copy[secIdx] };
      const mems = [...sec.members];
      const mem = { ...mems[memIdx] };
      const links = [...mem.links];
      links[linkIdx] = { ...links[linkIdx], [field]: value };
      mem.links = links;
      mems[memIdx] = mem;
      sec.members = mems;
      copy[secIdx] = sec;
      return { ...prev, sections: copy };
    });
  };

  const removeTeamLink = (secIdx, memIdx, linkIdx) => {
    setConfig(prev => {
      const copy = [...prev.sections];
      const sec = { ...copy[secIdx] };
      const mems = [...sec.members];
      const mem = { ...mems[memIdx] };
      mem.links = mem.links.filter((_, i) => i !== linkIdx);
      mems[memIdx] = mem;
      sec.members = mems;
      copy[secIdx] = sec;
      return { ...prev, sections: copy };
    });
  };

  if (loading && !dbData) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "100px 0", gap: "12px" }}>
        <Loader2 style={{ height: "24px", width: "24px", color: "#E8B84B", animation: "spin 1.5s linear infinite" }} />
        <p style={{ fontSize: "12px", color: "rgba(255,255,255,0.45)", fontFamily: "'DM Mono', monospace" }}>Loading about editor…</p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px", paddingBottom: "40px" }}>

      {/* ── Header ── */}
      <div style={{ display: "flex", flexDirection: "column", mdFlexDirection: "row", gap: "16px", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "1px solid rgba(255,255,255,0.08)", paddingBottom: "24px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Layers style={{ height: "16px", width: "16px", color: "#E8B84B" }} />
            <span style={{
              fontFamily: "'DM Mono', monospace",
              fontSize: "11px",
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: "#E8B84B",
              fontWeight: 500
            }}>
              Admin Console
            </span>
          </div>
          <h1 style={{
            fontFamily: "'Instrument Serif', serif",
            fontStyle: "italic",
            fontSize: "36px",
            fontWeight: 400,
            color: "#fff",
            margin: 0,
            lineHeight: 1.1
          }}>
            About Page Builder
          </h1>
          <p style={{ margin: 0, fontSize: "14px", color: "rgba(255,255,255,0.45)", maxWidth: "560px", lineHeight: "1.5" }}>
            Modify theme colors, typography fonts, header labels, text sections, grid cards, and team rosters dynamically.
          </p>
        </div>

        <button
          onClick={handleSave}
          disabled={isSaving}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            background: "#E8B84B",
            border: "none",
            color: "#111113",
            fontFamily: "'Inter', sans-serif",
            fontSize: "13px",
            fontWeight: 600,
            padding: "10px 20px",
            borderRadius: "8px",
            cursor: isSaving ? "not-allowed" : "pointer",
            transition: "all 0.15s ease",
            alignSelf: "flex-end"
          }}
          onMouseEnter={e => { if (!isSaving) e.currentTarget.style.background = "#dca93a"; }}
          onMouseLeave={e => { if (!isSaving) e.currentTarget.style.background = "#E8B84B"; }}
        >
          {isSaving ? <Loader2 style={{ height: "16px", width: "16px", animation: "spin 1s linear infinite" }} /> : <Save style={{ height: "16px", width: "16px" }} />}
          Save About Config
        </button>
      </div>

      {/* Primary Global Settings */}
      <div style={{
        display: "grid",
        gap: "20px",
        gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
        padding: "24px",
        borderRadius: "10px",
        border: "1px solid rgba(255, 255, 255, 0.07)",
        borderLeft: "3px solid #E8B84B",
        background: "rgba(255, 255, 255, 0.025)"
      }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <label style={labelStyle}>Global Color Theme</label>
          <select
            value={config.theme || "red"}
            onChange={e => setConfig(prev => ({ ...prev, theme: e.target.value }))}
            style={{
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: "8px",
              color: "#fff",
              padding: "10px",
              outline: "none"
            }}
          >
            {THEME_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value} style={{ background: "#111" }}>{opt.label}</option>
            ))}
          </select>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <label style={labelStyle}>Global Typography Font</label>
          <select
            value={config.fontFamily || "Outfit"}
            onChange={e => setConfig(prev => ({ ...prev, fontFamily: e.target.value }))}
            style={{
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: "8px",
              color: "#fff",
              padding: "10px",
              outline: "none"
            }}
          >
            {FONT_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value} style={{ background: "#111" }}>{opt.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Page Header Config */}
      <div style={{
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        padding: "24px",
        borderRadius: "10px",
        border: "1px solid rgba(255, 255, 255, 0.07)",
        borderLeft: "3px solid #E8B84B",
        background: "rgba(255, 255, 255, 0.025)"
      }}>
        <h3 style={{ margin: 0, fontFamily: "'Instrument Serif', serif", fontStyle: "italic", fontSize: "22px", color: "#fff" }}>
          Page Header Layout
        </h3>
        <div style={{ display: "grid", gap: "16px", gridTemplateColumns: "1fr 1fr" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <label style={labelStyle}>Title</label>
            <input
              value={config.header?.title || ""}
              onChange={e => setConfig(prev => ({ ...prev, header: { ...prev.header, title: e.target.value } }))}
              onFocus={() => setFocusedField("hdr-title")}
              onBlur={() => setFocusedField(null)}
              style={inputStyle(focusedField === "hdr-title")}
            />
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <label style={labelStyle}>Accent Styled Text</label>
            <input
              value={config.header?.accentText || ""}
              onChange={e => setConfig(prev => ({ ...prev, header: { ...prev.header, accentText: e.target.value } }))}
              onFocus={() => setFocusedField("hdr-accent")}
              onBlur={() => setFocusedField(null)}
              style={inputStyle(focusedField === "hdr-accent")}
            />
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <label style={labelStyle}>Subtext / Slogan</label>
          <input
            value={config.header?.subtitle || ""}
            onChange={e => setConfig(prev => ({ ...prev, header: { ...prev.header, subtitle: e.target.value } }))}
            onFocus={() => setFocusedField("hdr-sub")}
            onBlur={() => setFocusedField(null)}
            style={inputStyle(focusedField === "hdr-sub")}
          />
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "12px", color: "rgba(255,255,255,0.7)", fontFamily: "'Inter', sans-serif" }}>
          <input
            type="checkbox"
            checked={config.header?.enabled !== false}
            onChange={e => setConfig(prev => ({ ...prev, header: { ...prev.header, enabled: e.target.checked } }))}
            style={{ accentColor: "#E8B84B" }}
          />
          Show Header Section
        </label>
      </div>

      {/* Dynamic Widget Sections Config */}
      <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0, fontFamily: "'Instrument Serif', serif", fontStyle: "italic", fontSize: "24px", color: "#fff" }}>
            Widget Sections Editor
          </h3>

          <div style={{ display: "flex", gap: "8px" }}>
            {["text", "cards", "team", "cta"].map(type => (
              <button
                key={type}
                onClick={() => addSection(type)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                  background: "transparent",
                  border: "1px solid rgba(255,255,255,0.15)",
                  borderRadius: "6px",
                  color: "#E8B84B",
                  fontSize: "11px",
                  fontWeight: 600,
                  padding: "6px 12px",
                  cursor: "pointer",
                  transition: "all 0.15s ease"
                }}
                onMouseEnter={e => e.currentTarget.style.borderColor = "#E8B84B"}
                onMouseLeave={e => e.currentTarget.style.borderColor = "rgba(255,255,255,0.15)"}
              >
                <Plus style={{ height: "12px", width: "12px" }} /> + {type.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* List of sections */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {config.sections?.map((sec, secIdx) => (
            <div
              key={sec.id}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "16px",
                padding: "20px",
                background: "rgba(255, 255, 255, 0.015)",
                border: "1px solid rgba(255, 255, 255, 0.05)",
                borderRadius: "10px",
                opacity: sec.enabled !== false ? 1 : 0.6
              }}
            >
              {/* Section Header Toolbar */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid rgba(255,255,255,0.04)", paddingBottom: "10px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span style={{
                    fontSize: "9px",
                    fontFamily: "'DM Mono', monospace",
                    padding: "3px 8px",
                    background: "rgba(232,184,75,0.1)",
                    border: "1px solid rgba(232,184,75,0.2)",
                    color: "#E8B84B",
                    borderRadius: "4px",
                    textTransform: "uppercase"
                  }}>
                    {sec.type}
                  </span>
                  <input
                    value={sec.title || ""}
                    onChange={e => updateSectionMeta(secIdx, "title", e.target.value)}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "#fff",
                      fontSize: "15px",
                      fontWeight: 600,
                      outline: "none"
                    }}
                    placeholder="Section Title"
                  />
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <button
                    onClick={() => updateSectionMeta(secIdx, "enabled", sec.enabled === false)}
                    style={{ background: "transparent", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.4)" }}
                  >
                    {sec.enabled !== false ? <Eye style={{ height: "15px", width: "15px" }} /> : <EyeOff style={{ height: "15px", width: "15px", color: "#f47373" }} />}
                  </button>
                  <button
                    disabled={secIdx === 0}
                    onClick={() => moveSection(secIdx, -1)}
                    style={{ background: "transparent", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.4)" }}
                  >
                    <ArrowUp style={{ height: "15px", width: "15px" }} />
                  </button>
                  <button
                    disabled={secIdx === config.sections.length - 1}
                    onClick={() => moveSection(secIdx, 1)}
                    style={{ background: "transparent", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.4)" }}
                  >
                    <ArrowDown style={{ height: "15px", width: "15px" }} />
                  </button>
                  <button
                    onClick={() => removeSection(secIdx)}
                    style={{
                      background: "rgba(239,68,68,0.08)",
                      border: "1px solid rgba(239,68,68,0.2)",
                      borderRadius: "6px",
                      color: "#f47373",
                      padding: "4px 8px",
                      fontSize: "11px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "2px"
                    }}
                  >
                    <Trash2 style={{ height: "12px", width: "12px" }} /> Delete
                  </button>
                </div>
              </div>

              {/* Section Type Specific Editors */}
              {sec.type === "text" && (
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <label style={labelStyle}>Paragraph Body Content</label>
                  <textarea
                    value={sec.body || ""}
                    onChange={e => updateSectionMeta(secIdx, "body", e.target.value)}
                    style={{ ...inputStyle(false), minHeight: "100px", resize: "vertical" }}
                    placeholder="Provide text details..."
                  />
                </div>
              )}

              {sec.type === "cards" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={labelStyle}>Features Grid Cards</span>
                    <button
                      onClick={() => addCardItem(secIdx)}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "#E8B84B",
                        fontSize: "11px",
                        fontWeight: 600,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "2px"
                      }}
                    >
                      <Plus style={{ height: "10px", width: "10px" }} /> Add Card
                    </button>
                  </div>

                  <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
                    {sec.cards?.map((card, cIdx) => (
                      <div key={cIdx} style={{ background: "rgba(255,255,255,0.015)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: "8px", padding: "12px", display: "flex", flexDirection: "column", gap: "8px" }}>
                        <div style={{ display: "flex", gap: "6px" }}>
                          <input
                            placeholder="Card Title"
                            value={card.title || ""}
                            onChange={e => updateCardItem(secIdx, cIdx, "title", e.target.value)}
                            style={{ ...inputStyle(false), flex: 1, padding: "6px 10px" }}
                          />
                          <select
                            value={card.icon || "Shield"}
                            onChange={e => updateCardItem(secIdx, cIdx, "icon", e.target.value)}
                            style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", color: "#fff", padding: "6px", borderRadius: "6px", fontSize: "11px" }}
                          >
                            <option value="Shield" style={{ background: "#11" }}>Shield</option>
                            <option value="Trophy" style={{ background: "#11" }}>Trophy</option>
                            <option value="MessageSquare" style={{ background: "#11" }}>MessageSquare</option>
                            <option value="CheckSquare" style={{ background: "#11" }}>CheckSquare</option>
                          </select>
                          <button
                            onClick={() => removeCardItem(secIdx, cIdx)}
                            style={{ background: "transparent", border: "none", color: "rgba(255,255,255,0.3)", cursor: "pointer" }}
                            onMouseEnter={e => e.currentTarget.style.color = "#f47373"}
                            onMouseLeave={e => e.currentTarget.style.color = "rgba(255,255,255,0.3)"}
                          >
                            <Trash2 style={{ height: "13px", width: "13px" }} />
                          </button>
                        </div>
                        <textarea
                          placeholder="Card Text Description..."
                          value={card.text || ""}
                          onChange={e => updateCardItem(secIdx, cIdx, "text", e.target.value)}
                          style={{ ...inputStyle(false), minHeight: "50px", resize: "vertical", padding: "6px 10px" }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {sec.type === "team" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={labelStyle}>Roster Ranks Profiles</span>
                    <button
                      onClick={() => addTeamMember(secIdx)}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "#E8B84B",
                        fontSize: "11px",
                        fontWeight: 600,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "2px"
                      }}
                    >
                      <Plus style={{ height: "10px", width: "10px" }} /> Add Member
                    </button>
                  </div>

                  <div style={{ display: "grid", gap: "16px", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
                    {sec.members?.map((mem, mIdx) => (
                      <div key={mIdx} style={{ background: "rgba(255,255,255,0.015)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: "8px", padding: "12px", display: "flex", flexDirection: "column", gap: "10px" }}>
                        <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                          <input
                            placeholder="Name"
                            value={mem.name || ""}
                            onChange={e => updateTeamMember(secIdx, mIdx, "name", e.target.value)}
                            style={{ ...inputStyle(false), flex: 1, padding: "6px 10px" }}
                          />
                          <button
                            onClick={() => removeTeamMember(secIdx, mIdx)}
                            style={{ background: "transparent", border: "none", color: "rgba(255,255,255,0.3)", cursor: "pointer" }}
                            onMouseEnter={e => e.currentTarget.style.color = "#f47373"}
                            onMouseLeave={e => e.currentTarget.style.color = "rgba(255,255,255,0.3)"}
                          >
                            <Trash2 style={{ height: "13px", width: "13px" }} />
                          </button>
                        </div>
                        <input
                          placeholder="Role Description"
                          value={mem.role || ""}
                          onChange={e => updateTeamMember(secIdx, mIdx, "role", e.target.value)}
                          style={{ ...inputStyle(false), padding: "6px 10px" }}
                        />

                        {/* Social matrix for mem */}
                        <div style={{ borderTop: "1px solid rgba(255,255,255,0.04)", paddingTop: "8px" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                            <span style={{ fontSize: "10px", fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.4)" }}>LINKS</span>
                            <button
                              onClick={() => addTeamLink(secIdx, mIdx)}
                              style={{ background: "transparent", border: "none", color: "#E8B84B", fontSize: "10px", cursor: "pointer" }}
                            >
                              + Link
                            </button>
                          </div>
                          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                            {mem.links?.map((link, lIdx) => (
                              <div key={lIdx} style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                                <select
                                  value={link.platform || "github"}
                                  onChange={e => updateTeamLink(secIdx, mIdx, lIdx, "platform", e.target.value)}
                                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", color: "#fff", padding: "4px", borderRadius: "4px", fontSize: "10px" }}
                                >
                                  <option value="github">GitHub</option>
                                  <option value="linkedin">LinkedIn</option>
                                  <option value="instagram">Instagram</option>
                                  <option value="discord">Discord</option>
                                </select>
                                <input
                                  placeholder="https://"
                                  value={link.href || ""}
                                  onChange={e => updateTeamLink(secIdx, mIdx, lIdx, "href", e.target.value)}
                                  style={{ ...inputStyle(false), flex: 1, padding: "4px 8px", fontSize: "11px" }}
                                />
                                <button
                                  onClick={() => removeTeamLink(secIdx, mIdx, lIdx)}
                                  style={{ background: "transparent", border: "none", color: "rgba(255,255,255,0.3)", cursor: "pointer" }}
                                >
                                  <Trash2 style={{ height: "11px", width: "11px" }} />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>

                      </div>
                    ))}
                  </div>
                </div>
              )}

              {sec.type === "cta" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <div style={{ display: "flex", flexDirection: "column" }}>
                    <label style={labelStyle}>Call to Action Text</label>
                    <textarea
                      value={sec.text || ""}
                      onChange={e => updateSectionMeta(secIdx, "text", e.target.value)}
                      style={{ ...inputStyle(false), minHeight: "65px", resize: "vertical" }}
                      placeholder="Trigger description..."
                    />
                  </div>

                  <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "1fr 1fr" }}>
                    <div style={{ display: "flex", flexDirection: "column" }}>
                      <label style={labelStyle}>Primary Button Label</label>
                      <input
                        value={sec.btnText || ""}
                        onChange={e => updateSectionMeta(secIdx, "btnText", e.target.value)}
                        style={inputStyle(false)}
                      />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column" }}>
                      <label style={labelStyle}>Primary Route / URL Path</label>
                      <input
                        value={sec.btnHref || ""}
                        onChange={e => updateSectionMeta(secIdx, "btnHref", e.target.value)}
                        style={inputStyle(false)}
                      />
                    </div>
                  </div>
                </div>
              )}

            </div>
          ))}
        </div>
      </div>

    </div>
  );
}
