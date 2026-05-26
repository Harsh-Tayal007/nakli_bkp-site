import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence, Reorder } from "framer-motion";
import {
  GripVertical, Trash2, Eye, EyeOff, Save,
  Plus, CheckCircle2, RotateCcw,
  Shield, Award, Users, Zap, ChevronDown,
  Loader2, LayoutDashboard, Type, BarChart3
} from "lucide-react";
import { useToast } from "@/context/ToastContext";
import { databases } from "@/lib/appwrite";

/* ─── Defaults ────────────────────────────────────────────── */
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

const SECTION_META = {
  hero: { label: "Hero Section", desc: "Main banner with heading and CTA buttons" },
  stats: { label: "Stats Bar", desc: "Key metrics displayed in a row" },
  featured: { label: "Featured Proofs", desc: "Latest 3 published proofs from Archive" },
  quiz_cta: { label: "Quiz CTA Banner", desc: "Call-to-action panel for the knowledge quiz" },
};

const ICON_OPTIONS = [
  { value: "shield", label: "Shield", Icon: Shield },
  { value: "award", label: "Award", Icon: Award },
  { value: "users", label: "Users", Icon: Users },
  { value: "zap", label: "Zap", Icon: Zap },
];

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLLECTION_ID = import.meta.env.VITE_APPWRITE_COLLECTION_HOMEPAGE_CONFIG || "homepage_config";
const DOC_ID = "settings";

function uid() {
  return `s_${Math.random().toString(36).slice(2, 7)}`;
}

/* ─── Sub-components ─────────────────────────────────────── */

function SectionRow({ id, visible, onToggle }) {
  const meta = SECTION_META[id] || { label: id, desc: "" };
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "12px",
        padding: "14px 16px",
        borderRadius: "12px",
        border: "1px solid rgba(255,255,255,0.06)",
        background: visible ? "rgba(255,255,255,0.015)" : "rgba(255,255,255,0.005)",
        opacity: visible ? 1 : 0.5,
        transition: "all 0.2s"
      }}
    >
      <GripVertical style={{ height: "16px", width: "16px", color: "rgba(255,255,255,0.3)", marginRight: "4px", cursor: "grab" }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: "14px", fontWeight: 600, color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{meta.label}</p>
        <p style={{ margin: "2px 0 0", fontSize: "12px", color: "rgba(255,255,255,0.35)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{meta.desc}</p>
      </div>
      <button
        type="button"
        onClick={() => onToggle(id)}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "6px",
          padding: "5px 12px",
          borderRadius: "8px",
          fontSize: "12px",
          fontWeight: 600,
          border: visible ? "1px solid rgba(16,185,129,0.2)" : "1px solid rgba(255,255,255,0.1)",
          background: visible ? "rgba(16,185,129,0.08)" : "transparent",
          color: visible ? "#10B981" : "rgba(255,255,255,0.45)",
          cursor: "pointer",
          transition: "all 0.2s"
        }}
      >
        {visible ? <><Eye style={{ height: "14px", width: "14px" }} /><span>Visible</span></> : <><EyeOff style={{ height: "14px", width: "14px" }} /><span>Hidden</span></>}
      </button>
    </motion.div>
  );
}

function Accordion({ title, icon: Icon, children, defaultOpen = false, badge }) {
  const [open, setOpen] = useState(defaultOpen);
  const [hovered, setHovered] = useState(false);
  return (
    <div 
      style={{
        borderRadius: "10px",
        border: "1px solid rgba(255, 255, 255, 0.07)",
        borderLeft: "3px solid #E8B84B",
        background: "rgba(255, 255, 255, 0.025)",
        overflow: "hidden",
        marginBottom: "16px"
      }}
    >
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          gap: "12px",
          padding: "16px 20px",
          textAlign: "left",
          background: hovered ? "rgba(255, 255, 255, 0.015)" : "transparent",
          border: "none",
          cursor: "pointer",
          color: "#fff",
          transition: "background 0.2s ease"
        }}
      >
        <div 
          style={{
            width: "28px",
            height: "28px",
            borderRadius: "8px",
            background: "rgba(232,184,75,0.1)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0
          }}
        >
          <Icon style={{ height: "14px", width: "14px", color: "#E8B84B" }} />
        </div>
        <span style={{ flex: 1, fontWeight: 600, fontSize: "14px", fontFamily: "'Inter', sans-serif" }}>{title}</span>
        {badge && (
          <span 
            style={{
              fontSize: "10px",
              fontWeight: "bold",
              padding: "2px 8px",
              borderRadius: "20px",
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.1)",
              color: "rgba(255,255,255,0.45)",
              fontFamily: "'DM Mono', monospace",
              marginRight: "8px"
            }}
          >
            {badge}
          </span>
        )}
        <motion.div
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.2 }}
          style={{ color: "rgba(255,255,255,0.4)", display: "flex", alignItems: "center" }}
        >
          <ChevronDown style={{ height: "16px", width: "16px" }} />
        </motion.div>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
            style={{ overflow: "hidden" }}
          >
            <div style={{ padding: "16px 20px 20px", borderTop: "1px solid rgba(255,255,255,0.05)", display: "flex", flexDirection: "column", gap: "16px" }}>
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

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

function StyledInput({ id, focusedField, setFocusedField, ...props }) {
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
        fontSize: "14px",
        outline: "none",
        transition: "border-color 0.15s ease",
        fontFamily: "'Inter', sans-serif"
      }}
    />
  );
}

/* ─── Main Component ─────────────────────────────────────── */
export function HomepageBuilder() {
  const topRef = useRef(null);
  const [cfg, setCfg] = useState(DEFAULT_CONFIG);
  const [sectionOrder, setSectionOrder] = useState(() => Object.keys(DEFAULT_CONFIG.sections));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const { showSuccess, showError } = useToast();

  /* Load from Appwrite */
  useEffect(() => {
    (async () => {
      try {
        const doc = await databases.getDocument(DATABASE_ID, COLLECTION_ID, DOC_ID);
        if (doc?.config) {
          const p = JSON.parse(doc.config);
          const merged = {
            hero: {
              ...DEFAULT_CONFIG.hero, ...p.hero,
              ctaPrimary: { ...DEFAULT_CONFIG.hero.ctaPrimary, ...p.hero?.ctaPrimary },
              ctaSecondary: { ...DEFAULT_CONFIG.hero.ctaSecondary, ...p.hero?.ctaSecondary },
            },
            stats: p.stats ?? DEFAULT_CONFIG.stats,
            sections: { ...DEFAULT_CONFIG.sections, ...p.sections },
          };
          setCfg(merged);
          setSectionOrder(Object.keys(merged.sections));
        }
      } catch (err) {
        if (err.code === 404) {
          try {
            await databases.createDocument(DATABASE_ID, COLLECTION_ID, DOC_ID, {
              config: JSON.stringify(DEFAULT_CONFIG),
            });
          } catch { /* ignore */ }
        } else {
          showError("Failed to load settings from database.");
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  /* Sync section order when keys change */
  useEffect(() => {
    setSectionOrder(prev => {
      const keys = Object.keys(cfg.sections);
      const existing = prev.filter(k => keys.includes(k));
      const added = keys.filter(k => !prev.includes(k));
      return [...existing, ...added];
    });
  }, [cfg.sections]);

  /* Helpers */
  const setHero = patch => setCfg(c => ({ ...c, hero: { ...c.hero, ...patch } }));
  const setCta = (which, patch) => setCfg(c => ({
    ...c, hero: { ...c.hero, [which]: { ...c.hero[which], ...patch } },
  }));
  const toggleSection = id => setCfg(c => ({
    ...c, sections: { ...c.sections, [id]: !c.sections[id] },
  }));
  const updateStat = (id, patch) => setCfg(c => ({
    ...c, stats: c.stats.map(s => s.id === id ? { ...s, ...patch } : s),
  }));
  const addStat = () => {
    if (cfg.stats.length >= 6) return;
    setCfg(c => ({ ...c, stats: [...c.stats, { id: uid(), value: "0", label: "New Metric", icon: "shield" }] }));
  };
  const removeStat = id => {
    if (cfg.stats.length <= 1) return;
    setCfg(c => ({ ...c, stats: c.stats.filter(s => s.id !== id) }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const orderedSections = {};
      sectionOrder.forEach(k => { orderedSections[k] = cfg.sections[k] ?? true; });
      const finalCfg = { ...cfg, sections: orderedSections };

      try {
        await databases.updateDocument(DATABASE_ID, COLLECTION_ID, DOC_ID, { config: JSON.stringify(finalCfg) });
      } catch (err) {
        if (err.code === 404) {
          await databases.createDocument(DATABASE_ID, COLLECTION_ID, DOC_ID, { config: JSON.stringify(finalCfg) });
        } else throw err;
      }

      localStorage.setItem("hb_homepage_config", JSON.stringify(finalCfg));
      window.dispatchEvent(new Event("storage"));

      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      showSuccess("Homepage settings saved!");
      topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) {
      showError("Failed to save: " + e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    try {
      await databases.updateDocument(DATABASE_ID, COLLECTION_ID, DOC_ID, { config: JSON.stringify(DEFAULT_CONFIG) });
      localStorage.setItem("hb_homepage_config", JSON.stringify(DEFAULT_CONFIG));
      window.dispatchEvent(new Event("storage"));
      setCfg(DEFAULT_CONFIG);
      setSectionOrder(Object.keys(DEFAULT_CONFIG.sections));
      showSuccess("Reset to defaults.");
      topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) {
      showError("Failed to reset: " + e.message);
    } finally {
      setSaving(false);
    }
  };

  /* ── Loading state ── */
  if (loading) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "360px", gap: "12px" }}>
        <Loader2 style={{ height: "28px", width: "28px", color: "#E8B84B", animation: "spin 1s linear infinite" }} />
        <p style={{ fontSize: "14px", color: "rgba(255,255,255,0.45)", fontFamily: "'DM Mono', monospace" }}>Loading settings…</p>
      </div>
    );
  }

  /* ── Render ── */
  return (
    <div ref={topRef} style={{ maxWidth: "700px", marginLeft: "auto", marginRight: "auto", display: "flex", flexDirection: "column", gap: "20px", paddingBottom: "120px" }}>

      {/* ── Page header ── */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "16px", paddingTop: "4px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <LayoutDashboard style={{ height: "16px", width: "16px", color: "#E8B84B" }} />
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
            Homepage Builder
          </h1>
          <p style={{ margin: 0, fontSize: "14px", color: "rgba(255,255,255,0.45)" }}>Changes apply site-wide on save.</p>
        </div>

        <div style={{ position: "relative" }}>
          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            disabled={saving}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "12px",
              color: "rgba(255, 255, 255, 0.45)",
              background: "transparent",
              border: "1px solid rgba(255, 255, 255, 0.1)",
              padding: "8px 14px",
              borderRadius: "8px",
              cursor: "pointer",
              transition: "all 0.15s ease",
              flexShrink: 0
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = "#fff";
              e.currentTarget.style.border = "1px solid rgba(255,255,255,0.2)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = "rgba(255, 255, 255, 0.45)";
              e.currentTarget.style.border = "1px solid rgba(255, 255, 255, 0.1)";
            }}
          >
            <RotateCcw style={{ height: "14px", width: "14px" }} />
            <span>Reset</span>
          </button>

          <AnimatePresence>
            {showResetConfirm && (
              <motion.div
                initial={{ opacity: 0, scale: 0.92, y: -6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.92, y: -6 }}
                transition={{ duration: 0.12 }}
                style={{
                  position: "absolute",
                  top: "calc(100% + 8px)",
                  right: 0,
                  zIndex: 100,
                  background: "#151518",
                  border: "1px solid rgba(239,68,68,0.25)",
                  borderRadius: "8px",
                  padding: "12px",
                  width: "200px",
                  boxShadow: "0 8px 30px rgba(0,0,0,0.6)"
                }}
              >
                <p style={{ margin: "0 0 10px", fontSize: "11px", color: "rgba(255,255,255,0.7)", lineHeight: "1.4", fontFamily: "'Inter', sans-serif" }}>
                  Reset homepage to defaults? All your custom settings will be lost.
                </p>
                <div style={{ display: "flex", gap: "6px" }}>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setShowResetConfirm(false); }}
                    style={{
                      flex: 1,
                      padding: "5px 0",
                      borderRadius: "6px",
                      background: "transparent",
                      border: "1px solid rgba(255,255,255,0.1)",
                      color: "rgba(255,255,255,0.6)",
                      fontSize: "11px",
                      fontWeight: 500,
                      cursor: "pointer"
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setShowResetConfirm(false); handleReset(); }}
                    style={{
                      flex: 1,
                      padding: "5px 0",
                      borderRadius: "6px",
                      background: "rgba(239,68,68,0.12)",
                      border: "1px solid rgba(239,68,68,0.3)",
                      color: "#f47373",
                      fontSize: "11px",
                      fontWeight: 600,
                      cursor: "pointer"
                    }}
                  >
                    Reset
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* ── Section Order & Visibility ── */}
      <Accordion 
        title="Layout & Visibility" 
        icon={LayoutDashboard} 
        defaultOpen 
        badge={`${sectionOrder.filter(k => cfg.sections[k] !== false).length}/${sectionOrder.length} visible`}
      >
        <p style={{ margin: "0 0 4px 0", fontSize: "12px", color: "rgba(255,255,255,0.4)" }}>Drag to reorder sections. Toggle visibility per section.</p>
        <Reorder.Group axis="y" values={sectionOrder} onReorder={setSectionOrder} style={{ display: "flex", flexDirection: "column", gap: "8px", padding: 0 }}>
          {sectionOrder.map(id => (
            <Reorder.Item key={id} value={id} style={{ listStyleType: "none", cursor: "grab" }} className="cursor-grab active:cursor-grabbing">
              <SectionRow id={id} visible={cfg.sections[id] !== false} onToggle={toggleSection} />
            </Reorder.Item>
          ))}
        </Reorder.Group>
      </Accordion>

      {/* ── Hero Editor ── */}
      <Accordion title="Hero Content" icon={Type} defaultOpen>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <FieldGroup label="Badge / Tagline">
            <StyledInput
              id="hero-badge"
              focusedField={focusedField}
              setFocusedField={setFocusedField}
              value={cfg.hero.badge}
              onChange={e => setHero({ badge: e.target.value })}
              placeholder="Archiving Community Truth"
            />
          </FieldGroup>

          <FieldGroup label="Heading">
            <StyledInput
              id="hero-heading"
              focusedField={focusedField}
              setFocusedField={setFocusedField}
              value={cfg.hero.heading}
              onChange={e => setHero({ heading: e.target.value })}
              placeholder="WELCOME TO"
            />
          </FieldGroup>

          <FieldGroup label="Subheading">
            <textarea
              value={cfg.hero.subheading}
              onChange={e => setHero({ subheading: e.target.value })}
              rows={3}
              onFocus={() => setFocusedField("hero-subheading")}
              onBlur={() => setFocusedField(null)}
              style={{
                width: "100%",
                boxSizing: "border-box",
                borderRadius: "8px",
                border: focusedField === "hero-subheading" ? "1px solid #E8B84B" : "1px solid rgba(255,255,255,0.1)",
                background: "rgba(255,255,255,0.05)",
                padding: "10px 12px",
                fontSize: "14px",
                color: "#fff",
                outline: "none",
                transition: "border-color 0.15s ease",
                resize: "none",
                fontFamily: "'Inter', sans-serif"
              }}
              placeholder="One-liner describing the community…"
            />
          </FieldGroup>

          {/* CTA pair */}
          <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
            {[
              { key: "ctaPrimary", label: "Primary CTA" },
              { key: "ctaSecondary", label: "Secondary CTA" },
            ].map(({ key, label }) => (
              <div 
                key={key} 
                style={{
                  padding: "16px",
                  borderRadius: "10px",
                  background: "rgba(255,255,255,0.015)",
                  border: "1px solid rgba(255,255,255,0.05)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px"
                }}
              >
                <p style={{
                  fontFamily: "'DM Mono', monospace",
                  fontSize: "10px",
                  fontWeight: "bold",
                  textTransform: "uppercase",
                  letterSpacing: "0.1em",
                  color: "#E8B84B",
                  margin: 0
                }}>
                  {label}
                </p>
                <FieldGroup label="Button Text">
                  <StyledInput
                    id={`${key}-text`}
                    focusedField={focusedField}
                    setFocusedField={setFocusedField}
                    value={cfg.hero[key].text}
                    onChange={e => setCta(key, { text: e.target.value })}
                    placeholder="Button label"
                  />
                </FieldGroup>
                <FieldGroup label="URL">
                  <StyledInput
                    id={`${key}-href`}
                    focusedField={focusedField}
                    setFocusedField={setFocusedField}
                    value={cfg.hero[key].href}
                    onChange={e => setCta(key, { href: e.target.value })}
                    placeholder="/path"
                  />
                </FieldGroup>
              </div>
            ))}
          </div>
        </div>
      </Accordion>

      {/* ── Stats Editor ── */}
      <Accordion title="Stats Bar" icon={BarChart3} badge={`${cfg.stats.length} stats`}>
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <AnimatePresence>
            {cfg.stats.map((stat, i) => (
              <motion.div
                key={stat.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -16, height: 0, marginBottom: 0 }}
                transition={{ duration: 0.18 }}
                style={{
                  padding: "16px",
                  borderRadius: "10px",
                  border: "1px solid rgba(255,255,255,0.05)",
                  background: "rgba(255,255,255,0.015)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{
                    fontFamily: "'DM Mono', monospace",
                    fontSize: "10px",
                    fontWeight: 500,
                    textTransform: "uppercase",
                    letterSpacing: "0.1em",
                    color: "rgba(255,255,255,0.3)"
                  }}>
                    Stat Metric {i + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeStat(stat.id)}
                    disabled={cfg.stats.length <= 1}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "rgba(255,255,255,0.3)",
                      cursor: cfg.stats.length <= 1 ? "not-allowed" : "pointer",
                      padding: 0,
                      opacity: cfg.stats.length <= 1 ? 0.3 : 1
                    }}
                    onMouseEnter={(e) => { if (cfg.stats.length > 1) e.currentTarget.style.color = "#ef4444"; }}
                    onMouseLeave={(e) => { if (cfg.stats.length > 1) e.currentTarget.style.color = "rgba(255,255,255,0.3)"; }}
                  >
                    <Trash2 style={{ height: "14px", width: "14px" }} />
                  </button>
                </div>

                <div style={{ display: "grid", gap: "12px", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}>
                  <FieldGroup label="Value">
                    <StyledInput
                      id={`stat-${stat.id}-value`}
                      focusedField={focusedField}
                      setFocusedField={setFocusedField}
                      value={stat.value}
                      onChange={e => updateStat(stat.id, { value: e.target.value })}
                      placeholder="500+"
                    />
                  </FieldGroup>
                  <FieldGroup label="Label">
                    <StyledInput
                      id={`stat-${stat.id}-label`}
                      focusedField={focusedField}
                      setFocusedField={setFocusedField}
                      value={stat.label}
                      onChange={e => updateStat(stat.id, { label: e.target.value })}
                      placeholder="Verified Proofs"
                    />
                  </FieldGroup>
                  <FieldGroup label="Icon">
                    <select
                      value={stat.icon}
                      onChange={e => updateStat(stat.id, { icon: e.target.value })}
                      style={{
                        height: "36px",
                        width: "100%",
                        boxSizing: "border-box",
                        borderRadius: "8px",
                        border: "1px solid rgba(255,255,255,0.1)",
                        background: "#111113",
                        paddingLeft: "8px",
                        paddingRight: "8px",
                        fontSize: "14px",
                        color: "#fff",
                        outline: "none",
                        transition: "border-color 0.15s ease",
                        cursor: "pointer"
                      }}
                    >
                      {ICON_OPTIONS.map(o => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </FieldGroup>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {cfg.stats.length < 6 && (
            <button
              type="button"
              onClick={addStat}
              style={{
                width: "100%",
                padding: "12px",
                borderRadius: "10px",
                border: "1px dashed rgba(232,184,75,0.2)",
                background: "transparent",
                color: "#E8B84B",
                fontSize: "13px",
                fontWeight: 600,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                transition: "all 0.15s ease"
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "rgba(232,184,75,0.04)";
                e.currentTarget.style.border = "1px dashed rgba(232,184,75,0.4)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "transparent";
                e.currentTarget.style.border = "1px dashed rgba(232,184,75,0.2)";
              }}
            >
              <Plus style={{ height: "16px", width: "16px" }} /> Add stat
            </button>
          )}
        </div>
      </Accordion>

      {/* ── Info note ── */}
      <div 
        style={{
          display: "flex",
          gap: "12px",
          padding: "16px",
          borderRadius: "10px",
          background: "rgba(255,255,255,0.015)",
          border: "1px solid rgba(255,255,255,0.05)"
        }}
      >
        <CheckCircle2 style={{ height: "16px", width: "16px", color: "#10B981", flexShrink: 0, marginTop: "2px" }} />
        <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13px", color: "rgba(255,255,255,0.45)" }}>
          <p style={{ margin: 0 }}><span style={{ fontWeight: 600, color: "#fff" }}>Featured Proofs</span> automatically shows the 3 latest published proofs, with no manual editing needed.</p>
          <p style={{ margin: 0 }}><span style={{ fontWeight: 600, color: "#fff" }}>Quiz CTA</span> is static. Toggle visibility above to show or hide it.</p>
        </div>
      </div>

      {/* ── Sticky save bar ── */}
      <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 30, pointerEvents: "none" }}>
        <div style={{ maxWidth: "700px", marginLeft: "auto", marginRight: "auto", paddingLeft: "16px", paddingRight: "16px", paddingBottom: "20px", pointerEvents: "auto" }}>
          <motion.div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "16px",
              padding: "12px 20px",
              borderRadius: "16px",
              border: "1px solid rgba(255, 255, 255, 0.07)",
              background: "rgba(17,17,19,0.92)",
              backdropFilter: "blur(12px)",
              boxShadow: "0 10px 40px rgba(0,0,0,0.5)"
            }}
          >
            <AnimatePresence mode="wait">
              {saved ? (
                <motion.p
                  key="saved"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  style={{ margin: 0, fontSize: "13px", fontWeight: 600, color: "#10B981", display: "flex", alignItems: "center", gap: "6px" }}
                >
                  <CheckCircle2 style={{ height: "16px", width: "16px" }} /> Saved successfully
                </motion.p>
              ) : (
                <motion.p
                  key="hint"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  style={{ margin: 0, fontSize: "12px", color: "rgba(255,255,255,0.3)" }}
                >
                  Unsaved changes
                </motion.p>
              )}
            </AnimatePresence>

            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 20px",
                borderRadius: "10px",
                background: "#E8B84B",
                color: "#111113",
                border: "none",
                fontSize: "13px",
                fontWeight: 600,
                cursor: "pointer",
                transition: "all 0.15s ease",
                opacity: saving ? 0.6 : 1
              }}
              onMouseEnter={(e) => { if (!saving) e.currentTarget.style.background = "#f5cd68"; }}
              onMouseLeave={(e) => { if (!saving) e.currentTarget.style.background = "#E8B84B"; }}
            >
              {saving
                ? <><Loader2 style={{ height: "14px", width: "14px", animation: "spin 1s linear infinite" }} /> Saving…</>
                : <><Save style={{ height: "14px", width: "14px" }} /> Save Changes</>
              }
            </button>
          </motion.div>
        </div>
      </div>
    </div>
  );
}