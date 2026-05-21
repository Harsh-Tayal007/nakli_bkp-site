import { useState, useEffect } from "react";
import { motion, Reorder } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  GripVertical, Trash2, Eye, EyeOff, Save,
  Plus, CheckCircle2, AlertCircle, RotateCcw,
  Shield, Award, Users, Zap, ChevronDown, ChevronUp, Settings2,
} from "lucide-react";
import { useToast } from "@/context/ToastContext";

/* ─── Defaults (same as Home.jsx) ────────────────────────── */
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
  hero:     { label: "Hero Section",         desc: "Main banner with heading and CTA buttons" },
  stats:    { label: "Stats Bar",            desc: "Key metrics displayed in a row" },
  featured: { label: "Featured Proofs",      desc: "Latest 3 published proofs from Archive" },
  quiz_cta: { label: "Quiz CTA Banner",      desc: "Call-to-action panel for the knowledge quiz" },
};

const ICON_OPTIONS = [
  { value: "shield", label: "Shield", Icon: Shield },
  { value: "award",  label: "Award",  Icon: Award },
  { value: "users",  label: "Users",  Icon: Users },
  { value: "zap",    label: "Zap",    Icon: Zap },
];

function loadSaved() {
  try {
    const raw = localStorage.getItem("hb_homepage_config");
    if (raw) {
      const parsed = JSON.parse(raw);
      // Merge with defaults to handle new keys
      return {
        hero: { ...DEFAULT_CONFIG.hero, ...parsed.hero, ctaPrimary: { ...DEFAULT_CONFIG.hero.ctaPrimary, ...parsed.hero?.ctaPrimary }, ctaSecondary: { ...DEFAULT_CONFIG.hero.ctaSecondary, ...parsed.hero?.ctaSecondary } },
        stats: parsed.stats ?? DEFAULT_CONFIG.stats,
        sections: { ...DEFAULT_CONFIG.sections, ...parsed.sections },
      };
    }
  } catch { /* ignore */ }
  return DEFAULT_CONFIG;
}

function uid() {
  return `s_${Math.random().toString(36).slice(2, 7)}`;
}

/* ─── Reusable sub-components ────────────────────────────── */
function SectionRow({ id, visible, onToggle }) {
  const meta = SECTION_META[id] || { label: id, desc: "" };
  return (
    <div className={`flex items-center gap-4 p-4 rounded-xl border transition-all ${
      visible ? "bg-background border-border" : "bg-muted/30 border-dashed border-border opacity-60"
    }`}>
      <GripVertical className="h-5 w-5 text-muted-foreground shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="font-semibold truncate">{meta.label}</p>
        <p className="text-xs text-muted-foreground truncate">{meta.desc}</p>
      </div>
      <button
        type="button"
        onClick={() => onToggle(id)}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
          visible
            ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20"
            : "bg-muted border-border text-muted-foreground hover:bg-muted/80"
        }`}
      >
        {visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
        {visible ? "Visible" : "Hidden"}
      </button>
    </div>
  );
}

function CollapsibleCard({ title, icon: Icon, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="bg-card rounded-2xl border border-border overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between p-5 text-left hover:bg-muted/30 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <Icon className="h-4 w-4 text-primary" />
          </div>
          <span className="font-bold text-base">{title}</span>
        </div>
        {open ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
      </button>
      {open && <div className="px-5 pb-5 space-y-4 border-t border-border pt-5">{children}</div>}
    </div>
  );
}

/* ─── Main Component ─────────────────────────────────────── */
export function HomepageBuilder() {
  const [cfg, setCfg] = useState(loadSaved);
  const [sectionOrder, setSectionOrder] = useState(() => Object.keys(cfg.sections));
  const { showSuccess, showError } = useToast();

  // keep section order in sync when cfg.sections keys change
  useEffect(() => {
    setSectionOrder(prev => {
      const keys = Object.keys(cfg.sections);
      const existing = prev.filter(k => keys.includes(k));
      const added = keys.filter(k => !prev.includes(k));
      return [...existing, ...added];
    });
  }, [cfg.sections]);

  /* helpers */
  const setHero = (patch) => setCfg(c => ({ ...c, hero: { ...c.hero, ...patch } }));
  const setCta   = (which, patch) => setCfg(c => ({
    ...c, hero: { ...c.hero, [which]: { ...c.hero[which], ...patch } }
  }));
  const toggleSection = (id) => setCfg(c => ({
    ...c, sections: { ...c.sections, [id]: !c.sections[id] }
  }));

  /* stat helpers */
  const updateStat = (id, patch) => setCfg(c => ({
    ...c, stats: c.stats.map(s => s.id === id ? { ...s, ...patch } : s)
  }));
  const addStat = () => {
    if (cfg.stats.length >= 6) return;
    setCfg(c => ({ ...c, stats: [...c.stats, { id: uid(), value: "0", label: "New Metric", icon: "shield" }] }));
  };
  const removeStat = (id) => {
    if (cfg.stats.length <= 1) return;
    setCfg(c => ({ ...c, stats: c.stats.filter(s => s.id !== id) }));
  };

  const handleSave = () => {
    try {
      // Sync section order into the cfg before saving
      const orderedSections = {};
      sectionOrder.forEach(k => { orderedSections[k] = cfg.sections[k] ?? true; });
      const finalCfg = { ...cfg, sections: orderedSections };
      localStorage.setItem("hb_homepage_config", JSON.stringify(finalCfg));
      // Notify all tabs (including the public page if open)
      window.dispatchEvent(new Event("storage"));
      showSuccess("Homepage settings saved! Refresh the public page to see changes.");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      showError("Failed to save: " + e.message);
    }
  };

  const handleReset = () => {
    if (!confirm("Reset homepage to defaults? Your changes will be lost.")) return;
    localStorage.removeItem("hb_homepage_config");
    setCfg(DEFAULT_CONFIG);
    setSectionOrder(Object.keys(DEFAULT_CONFIG.sections));
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-heading font-black mb-1">Homepage Builder</h1>
          <p className="text-muted-foreground text-sm">Customize every section of the public landing page. Changes apply instantly on save.</p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="mr-1.5 h-4 w-4" /> Reset
          </Button>
          <Button size="sm" onClick={handleSave}>
            <Save className="mr-1.5 h-4 w-4" /> Save Changes
          </Button>
        </div>
      </div>



      {/* ── Section Visibility & Order ── */}
      <CollapsibleCard title="Section Order & Visibility" icon={Settings2} defaultOpen>
        <p className="text-xs text-muted-foreground mb-3">Drag to reorder. Toggle the pill to show/hide each section.</p>
        <Reorder.Group axis="y" values={sectionOrder} onReorder={setSectionOrder} className="space-y-2">
          {sectionOrder.map(id => (
            <Reorder.Item key={id} value={id} className="cursor-grab active:cursor-grabbing">
              <SectionRow id={id} visible={cfg.sections[id] !== false} onToggle={toggleSection} />
            </Reorder.Item>
          ))}
        </Reorder.Group>
      </CollapsibleCard>

      {/* ── Hero Editor ── */}
      <CollapsibleCard title="Hero Section Content" icon={Settings2} defaultOpen>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Badge / Tagline</Label>
            <Input value={cfg.hero.badge} onChange={e => setHero({ badge: e.target.value })} placeholder="e.g. Archiving Community Truth" />
          </div>
          <div className="space-y-2">
            <Label>Heading (above HailBantai)</Label>
            <Input value={cfg.hero.heading} onChange={e => setHero({ heading: e.target.value })} placeholder="WELCOME TO" />
          </div>
          <div className="space-y-2">
            <Label>Subheading / Description</Label>
            <textarea
              value={cfg.hero.subheading}
              onChange={e => setHero({ subheading: e.target.value })}
              className="flex min-h-[80px] w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              placeholder="One-liner describing the community..."
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-3 p-4 bg-muted/40 rounded-xl border border-border">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Primary CTA</p>
              <div className="space-y-2">
                <Label className="text-xs">Button Text</Label>
                <Input value={cfg.hero.ctaPrimary.text} onChange={e => setCta("ctaPrimary", { text: e.target.value })} placeholder="Explore Archive" />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Link URL</Label>
                <Input value={cfg.hero.ctaPrimary.href} onChange={e => setCta("ctaPrimary", { href: e.target.value })} placeholder="/archive" />
              </div>
            </div>
            <div className="space-y-3 p-4 bg-muted/40 rounded-xl border border-border">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Secondary CTA</p>
              <div className="space-y-2">
                <Label className="text-xs">Button Text</Label>
                <Input value={cfg.hero.ctaSecondary.text} onChange={e => setCta("ctaSecondary", { text: e.target.value })} placeholder="Take the Quiz" />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Link URL</Label>
                <Input value={cfg.hero.ctaSecondary.href} onChange={e => setCta("ctaSecondary", { href: e.target.value })} placeholder="/quiz" />
              </div>
            </div>
          </div>
        </div>
      </CollapsibleCard>

      {/* ── Stats Editor ── */}
      <CollapsibleCard title="Stats Bar" icon={Award}>
        <div className="space-y-3">
          {cfg.stats.map((stat, i) => (
            <div key={stat.id} className="p-4 bg-muted/40 rounded-xl border border-border space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Stat {i + 1}</p>
                <button type="button" onClick={() => removeStat(stat.id)}
                  disabled={cfg.stats.length <= 1}
                  className="text-red-400 hover:text-red-300 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Value</Label>
                  <Input value={stat.value} onChange={e => updateStat(stat.id, { value: e.target.value })} placeholder="500+" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Label</Label>
                  <Input value={stat.label} onChange={e => updateStat(stat.id, { label: e.target.value })} placeholder="Verified Proofs" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Icon</Label>
                  <select
                    value={stat.icon}
                    onChange={e => updateStat(stat.id, { icon: e.target.value })}
                    className="flex h-9 w-full rounded-md border border-border bg-background px-3 py-1 text-sm outline-none focus:ring-2 focus:ring-primary"
                  >
                    {ICON_OPTIONS.map(o => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          ))}
          {cfg.stats.length < 6 && (
            <button type="button" onClick={addStat}
              className="w-full py-3 rounded-xl border border-dashed border-border text-muted-foreground hover:border-primary hover:text-primary transition-colors text-sm font-medium flex items-center justify-center gap-2"
            >
              <Plus className="h-4 w-4" /> Add Stat
            </button>
          )}
        </div>
      </CollapsibleCard>

      {/* Info cards for non-editable sections */}
      <div className="p-4 rounded-xl bg-muted/40 border border-dashed border-border text-sm text-muted-foreground space-y-1.5">
        <p className="font-semibold text-foreground flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" /> Featured Proofs & Quiz Banner
        </p>
        <p>The <strong>Featured Proofs</strong> section automatically shows the 3 latest published proofs from the Archive — no manual editing needed.</p>
        <p>The <strong>Quiz CTA</strong> banner is static. Toggle its visibility above if you want to hide it.</p>
      </div>

      {/* Save bar (sticky) */}
      <div className="sticky bottom-4 z-20">
        <div className="flex justify-between items-center p-4 bg-card/90 backdrop-blur-md border border-border rounded-2xl shadow-2xl">
          <p className="text-sm text-muted-foreground">Changes are saved to your browser and applied to the landing page.</p>
          <Button onClick={handleSave} className="font-bold">
            <Save className="mr-2 h-4 w-4" /> Save Changes
          </Button>
        </div>
      </div>
    </div>
  );
}
