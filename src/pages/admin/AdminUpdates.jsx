import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { databases } from "@/lib/appwrite";
import { useToast } from "@/context/ToastContext";
import {
  Megaphone, Plus, Edit, Trash2, Pin, Eye, EyeOff, Loader2,
  Check, X, Bold, Italic, List, ListOrdered, Quote, Undo, Redo,
  Heading1, Heading2, Heading3, Link as LinkIcon, FileText,
  Newspaper
} from "lucide-react";
import { sortUpdateLogs, updateLogsService } from "@/services/updates/updateLogsService";
import { motion, AnimatePresence } from "framer-motion";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import LinkExtension from "@tiptap/extension-link";

/* ── Editor styles ── */
const EDITOR_STYLES = `
  .tiptap-prose { outline: none; min-height: 160px; max-height: 320px; overflow-y: auto; padding: 1rem; font-size: 0.875rem; color: inherit; background: transparent; }
  .tiptap-prose h1 { font-size: 1.35rem; font-weight: 800; margin: 1rem 0 0.5rem; }
  .tiptap-prose h2 { font-size: 1.15rem; font-weight: 700; margin: 0.875rem 0 0.4rem; }
  .tiptap-prose h3 { font-size: 1rem; font-weight: 600; margin: 0.75rem 0 0.35rem; }
  .tiptap-prose p { margin-bottom: 0.6rem; line-height: 1.65; }
  .tiptap-prose ul { list-style-type: disc !important; padding-left: 1.5rem !important; margin-bottom: 0.75rem; }
  .tiptap-prose ol { list-style-type: decimal !important; padding-left: 1.5rem !important; margin-bottom: 0.75rem; }
  .tiptap-prose li { display: list-item !important; margin-bottom: 0.2rem; }
  .tiptap-prose li p { margin-bottom: 0; }
  .tiptap-prose blockquote { border-left: 2px solid currentColor; padding-left: 0.875rem; opacity: 0.7; font-style: italic; margin: 0.875rem 0; }
  .tiptap-prose a { color: #E8B84B; text-decoration: underline; }
  .tiptap-prose strong { font-weight: 700; }
  .tiptap-prose em { font-style: italic; }
  .tiptap-prose code { background: rgba(161,161,170,0.12); border-radius: 3px; padding: 0.1rem 0.3rem; font-size: 0.8rem; font-family: monospace; }
`;
if (typeof document !== "undefined" && !document.getElementById("__tiptap-prose__")) {
  const s = document.createElement("style");
  s.id = "__tiptap-prose__";
  s.textContent = EDITOR_STYLES;
  document.head.appendChild(s);
}

/* ── Constants ── */
const TAG_META = {
  feature: { label: "Feature", color: "#60A5FA", bg: "rgba(96,165,250,0.08)", border: "rgba(96,165,250,0.2)" },
  fix: { label: "Fix", color: "#34D399", bg: "rgba(52,211,153,0.08)", border: "rgba(52,211,153,0.2)" },
  improvement: { label: "Improvement", color: "#C084FC", bg: "rgba(192,132,252,0.08)", border: "rgba(192,132,252,0.2)" },
  breaking: { label: "Breaking", color: "#F87171", bg: "rgba(248,113,113,0.08)", border: "rgba(248,113,113,0.2)" },
};

const STATUS_TABS = ["all", "published", "draft"];
const TAG_TABS = ["all", ...Object.keys(TAG_META)];

/* ── Toolbar Button ── */
function ToolbarBtn({ active, onClick, title, children, disabled }) {
  const [hovered, setHovered] = useState(false);
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        padding: "6px",
        borderRadius: "6px",
        background: active ? "rgba(232,184,75,0.15)" : hovered ? "rgba(255,255,255,0.05)" : "transparent",
        color: active ? "#E8B84B" : "rgba(255,255,255,0.55)",
        border: "none",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        transition: "all 0.15s ease",
        opacity: disabled ? 0.3 : 1
      }}
    >
      {children}
    </button>
  );
}

function EditorMenuBar({ editor }) {
  if (!editor) return null;

  const setLink = () => {
    const prev = editor.getAttributes("link").href;
    const url = window.prompt("Enter URL:", prev || "https://");
    if (url === null) return;
    if (!url) { editor.chain().focus().extendMarkRange("link").unsetLink().run(); return; }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url, target: "_blank" }).run();
  };

  const sep = <div style={{ width: "1px", height: "16px", background: "rgba(255,255,255,0.08)", marginLeft: "4px", marginRight: "4px" }} />;

  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "2px", padding: "8px", borderBottom: "1px solid rgba(255,255,255,0.07)", background: "rgba(255,255,255,0.01)" }}>
      <ToolbarBtn active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()} title="Bold"><Bold className="h-3.5 w-3.5" /></ToolbarBtn>
      <ToolbarBtn active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()} title="Italic"><Italic className="h-3.5 w-3.5" /></ToolbarBtn>
      {sep}
      <ToolbarBtn active={editor.isActive("heading", { level: 1 })} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} title="H1"><Heading1 className="h-3.5 w-3.5" /></ToolbarBtn>
      <ToolbarBtn active={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} title="H2"><Heading2 className="h-3.5 w-3.5" /></ToolbarBtn>
      <ToolbarBtn active={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} title="H3"><Heading3 className="h-3.5 w-3.5" /></ToolbarBtn>
      {sep}
      <ToolbarBtn active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()} title="Bullet list"><List className="h-3.5 w-3.5" /></ToolbarBtn>
      <ToolbarBtn active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()} title="Numbered list"><ListOrdered className="h-3.5 w-3.5" /></ToolbarBtn>
      <ToolbarBtn active={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()} title="Blockquote"><Quote className="h-3.5 w-3.5" /></ToolbarBtn>
      <ToolbarBtn active={editor.isActive("link")} onClick={setLink} title="Link"><LinkIcon className="h-3.5 w-3.5" /></ToolbarBtn>
      {sep}
      <ToolbarBtn disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()} title="Undo"><Undo className="h-3.5 w-3.5" /></ToolbarBtn>
      <ToolbarBtn disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()} title="Redo"><Redo className="h-3.5 w-3.5" /></ToolbarBtn>
    </div>
  );
}

/* ── Toggle Switch ── */
function Toggle({ checked, onChange, label, sub }) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: "12px", cursor: "pointer", userSelect: "none" }}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        style={{
          position: "relative",
          width: "36px",
          height: "20px",
          borderRadius: "100px",
          background: checked ? "#E8B84B" : "rgba(255,255,255,0.08)",
          border: `1px solid ${checked ? "#E8B84B" : "rgba(255,255,255,0.12)"}`,
          cursor: "pointer",
          transition: "all 0.2s ease",
          padding: 0,
          flexShrink: 0
        }}
      >
        <span 
          style={{
            position: "absolute",
            top: "2px",
            left: "2px",
            width: "14px",
            height: "14px",
            borderRadius: "50%",
            background: checked ? "#111113" : "rgba(255,255,255,0.6)",
            transition: "transform 0.2s ease",
            transform: checked ? "translateX(16px)" : "translateX(0)"
          }}
        />
      </button>
      <div>
        <p style={{ margin: 0, fontSize: "12px", fontWeight: 600, color: "#fff" }}>{label}</p>
        {sub && <p style={{ margin: "2px 0 0", fontSize: "10px", color: "rgba(255,255,255,0.35)" }}>{sub}</p>}
      </div>
    </label>
  );
}

export function AdminUpdates() {
  const { showSuccess, showError } = useToast();

  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [tagFilter, setTagFilter] = useState("all");

  const [showModal, setShowModal] = useState(false);
  const [editingLog, setEditingLog] = useState(null);
  const [formTitle, setFormTitle] = useState("");
  const [formVersion, setFormVersion] = useState("");
  const [formTags, setFormTags] = useState([]);
  const [formPinned, setFormPinned] = useState(false);
  const [formPublished, setFormPublished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const editor = useEditor({
    extensions: [
      StarterKit,
      LinkExtension.configure({ openOnClick: false }),
    ],
    content: "",
    editorProps: { attributes: { class: "tiptap-prose" } },
  });

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const data = await updateLogsService.list(false);
      setLogs(sortUpdateLogs(data));
      setError(null);
    } catch (e) {
      setError("Failed to load changelogs.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchLogs(); }, []);

  const filtered = logs.filter(l => {
    if (statusFilter === "published" && !l.isPublished) return false;
    if (statusFilter === "draft" && l.isPublished) return false;
    if (tagFilter !== "all" && !(l.tags ?? []).includes(tagFilter)) return false;
    return true;
  });

  const openCreate = () => {
    setEditingLog(null); setFormTitle(""); setFormVersion(""); setFormTags([]);
    setFormPinned(false); setFormPublished(true);
    editor?.commands.setContent("");
    setShowModal(true);
  };

  const openEdit = (log) => {
    setEditingLog(log); setFormTitle(log.title); setFormVersion(log.version || "");
    setFormTags(log.tags || []); setFormPinned(log.pinned || false);
    setFormPublished(log.isPublished || false);
    editor?.commands.setContent(log.body || "");
    setShowModal(true);
  };

  const toggleTag = (t) => setFormTags(prev => prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formTitle.trim()) { showError("Title is required."); return; }
    if (!editor || !editor.getText().trim()) { showError("Body cannot be empty."); return; }
    setSaving(true);
    try {
      const payload = {
        title: formTitle.trim(), body: editor.getHTML(),
        version: formVersion.trim(), tags: formTags,
        pinned: formPinned, isPublished: formPublished,
      };
      if (editingLog) {
        payload.publishedAt = editingLog.publishedAt;
        await updateLogsService.update(editingLog.$id, payload);
        showSuccess("Changelog updated.");
      } else {
        await updateLogsService.create(payload);
        showSuccess("Changelog created.");
      }
      setShowModal(false); fetchLogs();
    } catch (e) {
      showError(e.message || "Failed to save.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try { await updateLogsService.delete(id); showSuccess("Deleted."); fetchLogs(); }
    catch { showError("Could not delete."); }
  };

  const handleTogglePublish = async (log) => {
    try {
      await updateLogsService.update(log.$id, { isPublished: !log.isPublished });
      showSuccess(log.isPublished ? "Moved to drafts." : "Published!");
      fetchLogs();
    } catch { showError("Failed to update."); }
  };

  const handleTogglePin = async (log) => {
    try {
      await updateLogsService.update(log.$id, { pinned: !log.pinned });
      showSuccess(log.pinned ? "Unpinned." : "Pinned to top.");
      fetchLogs();
    } catch { showError("Failed to update."); }
  };

  const draftCount = logs.filter(l => !l.isPublished).length;
  const publishedCount = logs.filter(l => l.isPublished).length;

  return (
    <div style={{ maxWidth: "1000px", marginLeft: "auto", marginRight: "auto", display: "flex", flexDirection: "column", gap: "24px", paddingBottom: "40px" }}>

      {/* ── Header ── */}
      <div style={{ display: "flex", flexDirection: "column", smDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: "16px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Newspaper style={{ height: "16px", width: "16px", color: "#E8B84B" }} />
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
            Changelog Manager
          </h1>
          <p style={{ margin: 0, fontSize: "14px", color: "rgba(255,255,255,0.45)" }}>Manage update logs, drafts, and pinned announcements.</p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "16px", flexShrink: 0 }}>
          {/* Quick stats */}
          <div style={{ display: "flex", alignItems: "center", gap: "12px", fontSize: "12px", color: "rgba(255,255,255,0.45)" }}>
            <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#10B981" }} />
              {publishedCount} live
            </span>
            <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#E8B84B" }} />
              {draftCount} draft{draftCount !== 1 ? "s" : ""}
            </span>
          </div>
          
          <button
            type="button"
            onClick={openCreate}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 16px",
              borderRadius: "10px",
              background: "#E8B84B",
              color: "#111113",
              border: "none",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
              transition: "all 0.15s ease",
            }}
            onMouseEnter={(e) => e.currentTarget.style.background = "#f5cd68"}
            onMouseLeave={(e) => e.currentTarget.style.background = "#E8B84B"}
          >
            <Plus style={{ height: "16px", width: "16px" }} /> New Entry
          </button>
        </div>
      </div>

      {/* ── Filters ── */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px" }}>
        {/* Status */}
        <div 
          style={{
            display: "flex",
            alignItems: "center",
            gap: "4px",
            padding: "4px",
            background: "rgba(255,255,255,0.02)",
            border: "1px solid rgba(255,255,255,0.07)",
            borderRadius: "12px"
          }}
        >
          {STATUS_TABS.map(s => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              style={{
                padding: "5px 12px",
                borderRadius: "8px",
                fontSize: "12px",
                fontWeight: 600,
                textTransform: "capitalize",
                border: "none",
                cursor: "pointer",
                transition: "all 0.15s",
                background: statusFilter === s ? "#E8B84B" : "transparent",
                color: statusFilter === s ? "#111113" : "rgba(255, 255, 255, 0.45)"
              }}
            >
              {s}
            </button>
          ))}
        </div>

        <div style={{ width: "1px", height: "20px", background: "rgba(255,255,255,0.08)" }} />

        {/* Tags */}
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px" }}>
          {TAG_TABS.map(t => {
            const meta = TAG_META[t];
            const active = tagFilter === t;
            return (
              <button
                key={t}
                onClick={() => setTagFilter(t)}
                style={{
                  padding: "4px 10px",
                  borderRadius: "8px",
                  fontSize: "11px",
                  fontWeight: 600,
                  textTransform: "capitalize",
                  border: active
                    ? t === "all"
                      ? "1px solid rgba(255,255,255,0.15)"
                      : `1px solid ${meta.border}`
                    : "1px solid rgba(255,255,255,0.06)",
                  background: active
                    ? t === "all"
                      ? "rgba(255,255,255,0.04)"
                      : meta.bg
                    : "transparent",
                  color: active
                    ? t === "all"
                      ? "#fff"
                      : meta.color
                    : "rgba(255,255,255,0.4)",
                  cursor: "pointer",
                  transition: "all 0.15s"
                }}
              >
                {t === "all" ? "All tags" : meta.label}
              </button>
            );
          })}
        </div>

        <span style={{ marginLeft: "auto", fontSize: "12px", color: "rgba(255,255,255,0.3)", fontFamily: "'DM Mono', monospace" }}>
          {filtered.length} entr{filtered.length === 1 ? "y" : "ies"}
        </span>
      </div>

      {/* ── Content Grid ── */}
      {loading ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "100px 0", gap: "12px" }}>
          <Loader2 style={{ height: "24px", width: "24px", color: "#E8B84B", animation: "spin 1s linear infinite" }} />
          <p style={{ fontSize: "12px", color: "rgba(255,255,255,0.45)", fontFamily: "'DM Mono', monospace" }}>Loading changelogs…</p>
        </div>
      ) : error ? (
        <div style={{ padding: "16px", borderRadius: "10px", border: "1px solid rgba(220,60,60,0.2)", background: "rgba(220,60,60,0.05)", color: "#f47373", fontSize: "13px", textAlign: "center" }}>
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "80px 0", gap: "16px" }}>
          <div style={{ width: "56px", height: "56px", borderRadius: "16px", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <FileText style={{ height: "24px", width: "24px", color: "rgba(255,255,255,0.25)" }} />
          </div>
          <div style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: "4px" }}>
            <p style={{ margin: 0, fontWeight: 600, fontSize: "14px", color: "#fff" }}>No entries found</p>
            <p style={{ margin: 0, fontSize: "12px", color: "rgba(255,255,255,0.35)" }}>Adjust filters or create a new changelog entry.</p>
          </div>
        </div>
      ) : (
        <div 
          style={{
            background: "rgba(255,255,255,0.025)",
            border: "1px solid rgba(255, 255, 255, 0.07)",
            borderLeft: "3px solid #E8B84B",
            borderRadius: "10px",
            overflow: "hidden"
          }}
        >
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.07)", background: "rgba(255,255,255,0.01)" }}>
                  {["Title", "Version", "Tags", "Date", "Pin", "Status", ""].map((h, i) => (
                    <th 
                      key={i} 
                      style={{
                        padding: "12px 16px",
                        fontSize: "10px",
                        fontWeight: 500,
                        textTransform: "uppercase",
                        letterSpacing: "0.1em",
                        fontFamily: "'DM Mono', monospace",
                        color: "rgba(255,255,255,0.35)",
                        textAlign: i === 6 ? "right" : "left",
                        paddingLeft: i === 0 ? "20px" : "16px"
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((log, i) => (
                  <motion.tr
                    key={log.$id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.02 }}
                    style={{
                      borderBottom: "1px solid rgba(255,255,255,0.04)"
                    }}
                  >
                    <td style={{ padding: "14px 16px", paddingLeft: "20px", maxWidth: "200px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        {log.pinned && <Pin style={{ height: "12px", width: "12px", color: "#E8B84B", fill: "#E8B84B", flexShrink: 0 }} />}
                        <span style={{ fontWeight: 600, fontSize: "14px", color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={log.title}>
                          {log.title}
                        </span>
                      </div>
                    </td>
                    <td style={{ padding: "14px 16px" }}>
                      <span style={{ fontSize: "12px", fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.4)" }}>
                        {log.version ? `v${log.version}` : "—"}
                      </span>
                    </td>
                    <td style={{ padding: "14px 16px" }}>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                        {(log.tags ?? []).map(t => (
                          <span 
                            key={t} 
                            style={{
                              padding: "2px 8px",
                              borderRadius: "20px",
                              fontSize: "10px",
                              fontWeight: "bold",
                              fontFamily: "'DM Mono', monospace",
                              textTransform: "uppercase",
                              border: TAG_META[t] ? `1px solid ${TAG_META[t].border}` : "1px solid rgba(255,255,255,0.1)",
                              background: TAG_META[t] ? TAG_META[t].bg : "rgba(255,255,255,0.03)",
                              color: TAG_META[t] ? TAG_META[t].color : "rgba(255,255,255,0.5)"
                            }}
                          >
                            {TAG_META[t]?.label ?? t}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td style={{ padding: "14px 16px", fontSize: "12px", color: "rgba(255,255,255,0.4)", whiteSpace: "nowrap" }}>
                      {log.publishedAt ? new Date(log.publishedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—"}
                    </td>
                    <td style={{ padding: "14px 16px" }}>
                      <button
                        type="button"
                        onClick={() => handleTogglePin(log)}
                        title={log.pinned ? "Unpin" : "Pin to top"}
                        style={{
                          background: log.pinned ? "rgba(232,184,75,0.1)" : "transparent",
                          border: `1px solid ${log.pinned ? "rgba(232,184,75,0.25)" : "rgba(255,255,255,0.1)"}`,
                          color: log.pinned ? "#E8B84B" : "rgba(255,255,255,0.45)",
                          padding: "6px",
                          borderRadius: "8px",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          transition: "all 0.15s ease"
                        }}
                      >
                        <Pin style={{ height: "14px", width: "14px", fill: log.pinned ? "#E8B84B" : "none" }} />
                      </button>
                    </td>
                    <td style={{ padding: "14px 16px" }}>
                      <span 
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "3px 10px",
                          borderRadius: "20px",
                          fontSize: "10px",
                          fontWeight: "bold",
                          fontFamily: "'DM Mono', monospace",
                          textTransform: "uppercase",
                          letterSpacing: "0.05em",
                          border: log.isPublished ? "1px solid rgba(16,185,129,0.2)" : "1px solid rgba(232,184,75,0.2)",
                          background: log.isPublished ? "rgba(16,185,129,0.08)" : "rgba(232,184,75,0.08)",
                          color: log.isPublished ? "#10B981" : "#E8B84B"
                        }}
                      >
                        <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: log.isPublished ? "#10B981" : "#E8B84B" }} />
                        {log.isPublished ? "Live" : "Draft"}
                      </span>
                    </td>
                    <td style={{ padding: "14px 16px", paddingRight: "20px" }}>
                      <div style={{ display: "flex", itemsCenter: "center", justifyContent: "flex-end", gap: "6px" }}>
                        <button
                          type="button"
                          onClick={() => handleTogglePublish(log)}
                          title={log.isPublished ? "Move to draft" : "Publish"}
                          style={{
                            background: "transparent",
                            border: "1px solid rgba(255, 255, 255, 0.1)",
                            color: "rgba(255, 255, 255, 0.45)",
                            borderRadius: "8px",
                            padding: "6px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                            transition: "all 0.15s ease"
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.color = log.isPublished ? "#E8B84B" : "#10B981";
                            e.currentTarget.style.border = log.isPublished ? "1px solid rgba(232,184,75,0.3)" : "1px solid rgba(16,185,129,0.3)";
                            e.currentTarget.style.background = log.isPublished ? "rgba(232,184,75,0.05)" : "rgba(16,185,129,0.05)";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.color = "rgba(255, 255, 255, 0.45)";
                            e.currentTarget.style.border = "1px solid rgba(255, 255, 255, 0.1)";
                            e.currentTarget.style.background = "transparent";
                          }}
                        >
                          {log.isPublished ? <EyeOff style={{ height: "14px", width: "14px" }} /> : <Eye style={{ height: "14px", width: "14px" }} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(log)}
                          title="Edit"
                          style={{
                            background: "transparent",
                            border: "1px solid rgba(255, 255, 255, 0.1)",
                            color: "rgba(255, 255, 255, 0.45)",
                            borderRadius: "8px",
                            padding: "6px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                            transition: "all 0.15s ease"
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.color = "#fff";
                            e.currentTarget.style.border = "1px solid rgba(255,255,255,0.2)";
                            e.currentTarget.style.background = "rgba(255,255,255,0.02)";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.color = "rgba(255, 255, 255, 0.45)";
                            e.currentTarget.style.border = "1px solid rgba(255, 255, 255, 0.1)";
                            e.currentTarget.style.background = "transparent";
                          }}
                        >
                          <Edit style={{ height: "14px", width: "14px" }} />
                        </button>
                        
                        <div style={{ position: "relative", display: "inline-block" }}>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(log.$id)}
                            title="Delete"
                            style={{
                              background: "transparent",
                              border: "1px solid rgba(255, 255, 255, 0.1)",
                              color: "rgba(255, 255, 255, 0.45)",
                              borderRadius: "8px",
                              padding: "6px",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              cursor: "pointer",
                              transition: "all 0.15s ease"
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.color = "#ef4444";
                              e.currentTarget.style.border = "1px solid rgba(239,68,68,0.3)";
                              e.currentTarget.style.background = "rgba(239,68,68,0.05)";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.color = "rgba(255, 255, 255, 0.45)";
                              e.currentTarget.style.border = "1px solid rgba(255, 255, 255, 0.1)";
                              e.currentTarget.style.background = "transparent";
                            }}
                          >
                            <Trash2 style={{ height: "14px", width: "14px" }} />
                          </button>
                          
                          <AnimatePresence>
                            {confirmDeleteId === log.$id && (
                              <motion.div
                                initial={{ opacity: 0, scale: 0.92, y: -6 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.92, y: -6 }}
                                transition={{ duration: 0.12 }}
                                style={{
                                  position: "absolute",
                                  bottom: "calc(100% + 8px)",
                                  right: 0,
                                  zIndex: 100,
                                  background: "#151518",
                                  border: "1px solid rgba(239,68,68,0.25)",
                                  borderRadius: "8px",
                                  padding: "12px",
                                  width: "200px",
                                  boxShadow: "0 8px 30px rgba(0,0,0,0.6)",
                                  textAlign: "left"
                                }}
                              >
                                <p style={{ margin: "0 0 10px", fontSize: "11px", color: "rgba(255,255,255,0.7)", lineHeight: "1.4", fontFamily: "'Inter', sans-serif" }}>
                                  Permanently delete this changelog?
                                </p>
                                <div style={{ display: "flex", gap: "6px" }}>
                                  <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); setConfirmDeleteId(null); }}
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
                                    onClick={(e) => { e.stopPropagation(); setConfirmDeleteId(null); handleDelete(log.$id); }}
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
                                    Delete
                                  </button>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Modal ── */}
      {showModal && createPortal(
        <AnimatePresence>
          <motion.div
            key="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 9998,
              background: "rgba(0,0,0,0.8)",
              backdropFilter: "blur(4px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px"
            }}
            onClick={() => setShowModal(false)}
          >
            <motion.form
              key="modal"
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
              onSubmit={handleSave}
              onClick={e => e.stopPropagation()}
              style={{
                background: "#111113",
                border: "1px solid rgba(255, 255, 255, 0.07)",
                borderLeft: "3px solid #E8B84B",
                borderRadius: "16px",
                width: "100%",
                maxWidth: "640px",
                display: "flex",
                flexDirection: "column",
                boxShadow: "0 20px 50px rgba(0,0,0,0.7)",
                maxHeight: "92vh"
              }}
            >
              {/* Modal header */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 24px", borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div style={{ width: "28px", height: "28px", borderRadius: "8px", background: "rgba(232,184,75,0.1)", display: "flex", alignItems: "center", justifyCenter: "center" }}>
                    <Megaphone style={{ height: "14px", width: "14px", color: "#E8B84B" }} />
                  </div>
                  <div>
                    <p style={{ margin: 0, fontWeight: 600, fontSize: "14px", color: "#fff" }}>{editingLog ? "Edit Entry" : "New Entry"}</p>
                    <p style={{ margin: 0, fontSize: "10px", color: "rgba(255,255,255,0.35)", textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: "'DM Mono', monospace" }}>Changelog</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  style={{
                    width: "28px",
                    height: "28px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: "8px",
                    border: "1px solid rgba(255,255,255,0.1)",
                    background: "transparent",
                    color: "rgba(255,255,255,0.45)",
                    cursor: "pointer",
                    transition: "all 0.15s"
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.color = "#fff"}
                  onMouseLeave={(e) => e.currentTarget.style.color = "rgba(255,255,255,0.45)"}
                >
                  <X style={{ height: "16px", width: "16px" }} />
                </button>
              </div>

              {/* Scrollable body */}
              <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px", display: "flex", flexDirection: "column", gap: "20px" }}>

                {/* Title + version */}
                <div style={{ display: "grid", gap: "16px", gridTemplateColumns: "2fr 1fr" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.1em", color: "rgba(255, 255, 255, 0.35)" }}>Title *</label>
                    <input
                      value={formTitle}
                      onChange={e => setFormTitle(e.target.value)}
                      placeholder="e.g. Added real-time lyrics translation"
                      required
                      onFocus={() => setFocusedField("title")}
                      onBlur={() => setFocusedField(null)}
                      style={{
                        height: "36px",
                        width: "100%",
                        boxSizing: "border-box",
                        background: "rgba(255, 255, 255, 0.05)",
                        border: focusedField === "title" ? "1px solid #E8B84B" : "1px solid rgba(255, 255, 255, 0.1)",
                        borderRadius: "8px",
                        padding: "8px 12px",
                        color: "#fff",
                        fontSize: "14px",
                        outline: "none",
                        transition: "border-color 0.15s ease",
                        fontFamily: "'Inter', sans-serif"
                      }}
                    />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.1em", color: "rgba(255, 255, 255, 0.35)" }}>Version</label>
                    <input
                      value={formVersion}
                      onChange={e => setFormVersion(e.target.value)}
                      placeholder="1.2.0"
                      onFocus={() => setFocusedField("version")}
                      onBlur={() => setFocusedField(null)}
                      style={{
                        height: "36px",
                        width: "100%",
                        boxSizing: "border-box",
                        background: "rgba(255, 255, 255, 0.05)",
                        border: focusedField === "version" ? "1px solid #E8B84B" : "1px solid rgba(255, 255, 255, 0.1)",
                        borderRadius: "8px",
                        padding: "8px 12px",
                        color: "#fff",
                        fontSize: "14px",
                        fontFamily: "'DM Mono', monospace",
                        outline: "none",
                        transition: "border-color 0.15s ease"
                      }}
                    />
                  </div>
                </div>

                {/* Tags */}
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <label style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.1em", color: "rgba(255, 255, 255, 0.35)" }}>Category Tags</label>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                    {Object.entries(TAG_META).map(([key, { label, color, bg, border }]) => {
                      const on = formTags.includes(key);
                      return (
                        <button
                          type="button"
                          key={key}
                          onClick={() => toggleTag(key)}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "6px 12px",
                            borderRadius: "12px",
                            fontSize: "12px",
                            fontWeight: 600,
                            cursor: "pointer",
                            transition: "all 0.15s ease",
                            border: on ? `1px solid ${border}` : "1px solid rgba(255,255,255,0.06)",
                            background: on ? bg : "rgba(255,255,255,0.02)",
                            color: on ? color : "rgba(255,255,255,0.5)"
                          }}
                        >
                          {on && <Check style={{ height: "12px", width: "12px" }} />}
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Editor */}
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontFamily: "'DM Mono', monospace", fontSize: "11px", fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.1em", color: "rgba(255, 255, 255, 0.35)" }}>Content *</label>
                  <div style={{ borderRadius: "12px", border: "1px solid rgba(255,255,255,0.1)", overflow: "hidden", background: "rgba(255,255,255,0.01)" }}>
                    <EditorMenuBar editor={editor} />
                    <EditorContent editor={editor} />
                  </div>
                </div>

                {/* Toggles */}
                <div style={{ display: "flex", flexWrap: "wrap", gap: "24px", padding: "16px", borderRadius: "12px", background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.05)" }}>
                  <Toggle
                    checked={formPublished}
                    onChange={setFormPublished}
                    label="Publish live"
                    sub="Instantly visible to the public"
                  />
                  <Toggle
                    checked={formPinned}
                    onChange={setFormPinned}
                    label="Pin to top"
                    sub="Floats above other entries"
                  />
                </div>
              </div>

              {/* Footer */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "10px", padding: "16px 24px", borderTop: "1px solid rgba(255,255,255,0.07)", shrink: 0 }}>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  disabled={saving}
                  style={{
                    padding: "8px 16px",
                    borderRadius: "10px",
                    border: "1px solid rgba(255,255,255,0.12)",
                    background: "transparent",
                    fontSize: "13px",
                    fontWeight: 600,
                    color: "rgba(255,255,255,0.7)",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                    opacity: saving ? 0.5 : 1
                  }}
                  onMouseEnter={(e) => { if (!saving) { e.currentTarget.style.color = "#fff"; e.currentTarget.style.background = "rgba(255,255,255,0.02)"; } }}
                  onMouseLeave={(e) => { if (!saving) { e.currentTarget.style.color = "rgba(255,255,255,0.7)"; e.currentTarget.style.background = "transparent"; } }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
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
                    opacity: saving ? 0.6 : 1,
                    minWidth: "110px"
                  }}
                  onMouseEnter={(e) => { if (!saving) e.currentTarget.style.background = "#f5cd68"; }}
                  onMouseLeave={(e) => { if (!saving) e.currentTarget.style.background = "#E8B84B"; }}
                >
                  {saving ? <><Loader2 style={{ height: "14px", width: "14px", animation: "spin 1s linear infinite" }} /> Saving…</> : "Save Entry"}
                </button>
              </div>
            </motion.form>
          </motion.div>
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}

export default AdminUpdates;