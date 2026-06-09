import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { broadcastNotification } from "@/services/notification/notificationService";
import { useToast } from "@/context/ToastContext";
import {
  Megaphone, Plus, Edit, Trash2, Pin, Eye, EyeOff, Loader2,
  Check, X, Bold, Italic, List, ListOrdered, Quote, Undo, Redo,
  Heading1, Heading2, Heading3, Link as LinkIcon, FileText,
  Newspaper, Smartphone, CloudLightning, ArrowUpCircle, History,
  Info, AlertTriangle, RefreshCw
} from "lucide-react";
import { sortUpdateLogs, updateLogsService } from "@/services/updates/updateLogsService";
import { otaService } from "@/services/updates/otaService";
import { motion, AnimatePresence } from "framer-motion";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import LinkExtension from "@tiptap/extension-link";
import JSZip from "jszip";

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
function Toggle({ checked, onChange, label, sub, disabled }) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: "12px", cursor: disabled ? "not-allowed" : "pointer", userSelect: "none", opacity: disabled ? 0.5 : 1 }}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => { if (!disabled) onChange(!checked); }}
        style={{
          position: "relative",
          width: "36px",
          height: "20px",
          borderRadius: "100px",
          background: checked ? "#E8B84B" : "rgba(255,255,255,0.08)",
          border: `1px solid ${checked ? "#E8B84B" : "rgba(255,255,255,0.12)"}`,
          cursor: disabled ? "not-allowed" : "pointer",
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

function PushConsole() {
  const { showSuccess, showError } = useToast();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [actionUrl, setActionUrl] = useState("");
  const [sending, setSending] = useState(false);
  const [stats, setStats] = useState({ total: 0, delivered: 0, clicked: 0, ctr: 0 });
  const [loadingStats, setLoadingStats] = useState(false);

  const fetchStats = async () => {
    setLoadingStats(true);
    try {
      const DB_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
      const NOTIF_COL = import.meta.env.VITE_APPWRITE_COLLECTION_NOTIFICATIONS || "notifications";
      const res = await databases.listDocuments(DB_ID, NOTIF_COL, [
        Query.equal("recipientId", "broadcast"),
        Query.limit(100),
      ]);
      const total = res.total;
      const clicked = res.documents.filter(d => d.clicked === true).length;
      const delivered = res.documents.filter(d => d.delivered === true || d.read === true).length;
      const ctr = total > 0 ? Math.round((clicked / total) * 105) : 0;
      setStats({
        total,
        delivered,
        clicked,
        ctr: Math.min(100, ctr)
      });
    } catch (err) {
      console.warn("Failed to load broadcast stats:", err.message);
    } finally {
      setLoadingStats(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    setSending(true);
    try {
      await broadcastNotification({
        title: title.trim(),
        message: message.trim(),
        actionUrl: actionUrl.trim()
      });
      showSuccess("Broadcast push notification sent successfully!");
      setTitle("");
      setMessage("");
      setActionUrl("");
      fetchStats();
    } catch (err) {
      showError("Failed to broadcast: " + err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px", paddingBottom: "40px" }}>
      {/* Metrics Dashboard */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px" }}>
        {[
          { label: "Total Broadcasts", value: stats.total, color: "#fff" },
          { label: "Estimated Delivery", value: stats.delivered, color: "#10B981" },
          { label: "Interactions / Clicks", value: stats.clicked, color: "#34D399" },
          { label: "Click-Through Rate (CTR)", value: `${stats.ctr}%`, color: "#E8B84B" }
        ].map((item, idx) => (
          <div key={idx} style={{ padding: "16px", borderRadius: "12px", background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.07)", display: "flex", flexDirection: "column", gap: "4px" }}>
            <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.35)", textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 600, fontFamily: "'DM Mono', monospace" }}>{item.label}</span>
            <span style={{ fontSize: "20px", color: item.color, fontWeight: 800 }}>{loadingStats ? "..." : item.value}</span>
          </div>
        ))}
      </div>

      {/* Broadcast Form */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "20px" }}>
        <div style={{ background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255, 255, 255, 0.07)", borderRadius: "14px", padding: "24px" }}>
          <h3 style={{ margin: "0 0 4px", fontSize: "16px", fontWeight: 700, color: "#fff" }}>Send Global Broadcast Push</h3>
          <p style={{ margin: "0 0 20px", fontSize: "12px", color: "rgba(255,255,255,0.4)" }}>Fans out push notification & in-app message alerts to all registered mobile app and web clients.</p>
          
          <form onSubmit={handleSend} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <label style={{ fontSize: "11px", fontWeight: 600, color: "rgba(255,255,255,0.6)", textTransform: "uppercase" }}>Notification Title</label>
              <input
                type="text"
                placeholder="e.g. New Daily Quiz Available!"
                value={title}
                onChange={e => setTitle(e.target.value)}
                required
                style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "8px", padding: "10px 12px", color: "#fff", outline: "none", fontSize: "13px" }}
              />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <label style={{ fontSize: "11px", fontWeight: 600, color: "rgba(255,255,255,0.6)", textTransform: "uppercase" }}>Message Body</label>
              <textarea
                placeholder="e.g. Test your BKP knowledge now and grab free XP to rank up!"
                value={message}
                onChange={e => setMessage(e.target.value)}
                required
                rows={3}
                style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "8px", padding: "10px 12px", color: "#fff", outline: "none", fontSize: "13px", resize: "none" }}
              />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <label style={{ fontSize: "11px", fontWeight: 600, color: "rgba(255,255,255,0.6)", textTransform: "uppercase" }}>Deep Link Action Path (Optional)</label>
              <input
                type="text"
                placeholder="e.g. /quiz (leave blank to open details page)"
                value={actionUrl}
                onChange={e => setActionUrl(e.target.value)}
                style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "8px", padding: "10px 12px", color: "#fff", outline: "none", fontSize: "13px" }}
              />
            </div>

            <button
              type="submit"
              disabled={sending}
              style={{
                background: "#E8B84B",
                color: "#111113",
                border: "none",
                borderRadius: "8px",
                padding: "12px",
                fontSize: "13px",
                fontWeight: 700,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                transition: "opacity 0.2s"
              }}
            >
              {sending ? (
                <>
                  <Loader2 className="animate-spin h-4 w-4" />
                  Sending Broadcast...
                </>
              ) : (
                <>
                  <Megaphone className="h-4 w-4" />
                  Send Notification
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function AdminUpdates() {
  const { showSuccess, showError } = useToast();

  const [activeTab, setActiveTab] = useState("site"); // "site" | "app" | "ota" | "push"
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [tagFilter, setTagFilter] = useState("all");

  /* Site & App Changelog CRUD State */
  const [showLogModal, setShowLogModal] = useState(false);
  const [editingLog, setEditingLog] = useState(null);
  const [formTitle, setFormTitle] = useState("");
  const [formVersion, setFormVersion] = useState("");
  const [formTags, setFormTags] = useState([]);
  const [formPinned, setFormPinned] = useState(false);
  const [formPublished, setFormPublished] = useState(false);
  const [formShortSummary, setFormShortSummary] = useState("");
  const [saving, setSaving] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  /* OTA Updates Staged Rollouts State */
  const [otaReleases, setOtaReleases] = useState([]);
  const [loadingOta, setLoadingOta] = useState(false);
  const [showOtaModal, setShowOtaModal] = useState(false);
  const [otaVersion, setOtaVersion] = useState("");
  const [otaTitle, setOtaTitle] = useState("");
  const [otaShortMessage, setOtaShortMessage] = useState("");
  const [otaMinVersion, setOtaMinVersion] = useState("1.0.0");
  const [otaMaxVersion, setOtaMaxVersion] = useState("9.9.9");
  const [otaMandatory, setOtaMandatory] = useState(false);
  const [otaAlertUser, setOtaAlertUser] = useState(true);
  const [otaRollout, setOtaRollout] = useState(100);
  const [otaTargetGroup, setOtaTargetGroup] = useState("production");
  const [otaFile, setOtaFile] = useState(null);
  const [otaChecksum, setOtaChecksum] = useState("");
  const [crossPostToChangelog, setCrossPostToChangelog] = useState(true);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [deployingOta, setDeployingOta] = useState(false);
  const [confirmDeleteOtaId, setConfirmDeleteOtaId] = useState(null);
  const [otaUploadMode, setOtaUploadMode] = useState("folder"); // "folder" | "zip"
  const [zippingProgress, setZippingProgress] = useState(false);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: false }),
      LinkExtension.configure({ openOnClick: false })
    ],
    content: "",
    editorProps: { attributes: { class: "tiptap-prose" } },
  });

  const otaEditor = useEditor({
    extensions: [
      StarterKit.configure({ link: false }),
      LinkExtension.configure({ openOnClick: false })
    ],
    content: "",
    editorProps: { attributes: { class: "tiptap-prose" } },
  });

  const fetchLogs = async () => {
    try {
      setLoading(true);
      // Fetches and handles database logs based on horizontal navigation tabs
      const data = await updateLogsService.list(false, activeTab === "ota" ? null : activeTab);
      setLogs(sortUpdateLogs(data));
      setError(null);
    } catch (e) {
      setError("Failed to load changelogs.");
    } finally {
      setLoading(false);
    }
  };

  const fetchOtaReleases = async () => {
    try {
      setLoadingOta(true);
      const res = await otaService.list(50, 0);
      setOtaReleases(res.documents);
    } catch (e) {
      console.error("Failed to load OTA Releases", e);
    } finally {
      setLoadingOta(false);
    }
  };

  useEffect(() => {
    if (activeTab === "ota") {
      fetchOtaReleases();
    } else {
      fetchLogs();
    }
  }, [activeTab]);

  const filteredLogs = logs.filter(l => {
    if (statusFilter === "published" && !l.isPublished) return false;
    if (statusFilter === "draft" && l.isPublished) return false;
    if (tagFilter !== "all" && !(l.tags ?? []).includes(tagFilter)) return false;
    return true;
  });

  const openCreateLog = () => {
    setEditingLog(null); setFormTitle(""); setFormVersion(""); setFormTags([]);
    setFormPinned(false); setFormPublished(true); setFormShortSummary("");
    editor?.commands.setContent("");
    setShowLogModal(true);
  };

  const openEditLog = (log) => {
    setEditingLog(log); setFormTitle(log.title); setFormVersion(log.version || "");
    setFormTags(log.tags || []); setFormPinned(log.pinned || false);
    setFormPublished(log.isPublished || false);
    setFormShortSummary(log.shortSummary || "");
    editor?.commands.setContent(log.body || "");
    setShowLogModal(true);
  };

  const toggleTag = (t) => setFormTags(prev => prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t]);

  const handleSaveLog = async (e) => {
    e.preventDefault();
    if (!formTitle.trim()) { showError("Title is required."); return; }
    if (!editor || !editor.getText().trim()) { showError("Body cannot be empty."); return; }
    setSaving(true);
    try {
      const payload = {
        title: formTitle.trim(),
        body: editor.getHTML(),
        version: formVersion.trim(),
        tags: formTags,
        pinned: formPinned,
        isPublished: formPublished,
        type: activeTab, // site or app
        shortSummary: formShortSummary.trim()
      };
      if (editingLog) {
        payload.publishedAt = editingLog.publishedAt;
        await updateLogsService.update(editingLog.$id, payload);
        showSuccess("Changelog updated.");
      } else {
        await updateLogsService.create(payload);
        showSuccess("Changelog created.");
      }
      setShowLogModal(false); fetchLogs();
    } catch (e) {
      showError(e.message || "Failed to save.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLog = async (id) => {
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

  /* OTA Releases Execution Methods */
  const openCreateOta = () => {
    setOtaVersion(""); setOtaTitle(""); setOtaShortMessage(""); otaEditor?.commands.setContent("");
    setOtaMinVersion("1.0.0"); setOtaMaxVersion("9.9.9"); setOtaMandatory(false); setOtaAlertUser(true);
    setOtaRollout(100); setOtaTargetGroup("production"); setOtaFile(null); setOtaChecksum("");
    setCrossPostToChangelog(true); setUploadProgress(null);
    setOtaUploadMode("folder"); setZippingProgress(false);
    setShowOtaModal(true);
  };

  const handleFolderSelect = async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setZippingProgress(true);
    try {
      const zip = new JSZip();
      let fileCount = 0;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const pathParts = file.webkitRelativePath.split("/");
        
        // Remove the parent folder (e.g. "dist") to keep the root flat
        pathParts.shift();
        const relativePath = pathParts.join("/");

        if (relativePath) {
          zip.file(relativePath, file);
          fileCount++;
        }
      }

      if (fileCount === 0) {
        showError("The selected folder is empty or invalid.");
        setZippingProgress(false);
        return;
      }

      // Generate ZIP blob
      const zipContent = await zip.generateAsync({ type: "blob" });
      
      // Calculate SHA-256 hex string automatically
      const arrayBuffer = await zipContent.arrayBuffer();
      const hashBuffer = await crypto.subtle.digest("SHA-256", arrayBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map(b => b.toString(16).padStart(2, "0")).join("");

      const formattedVersion = otaVersion.trim() || "update";
      const packedFile = new File([zipContent], `bundle-v${formattedVersion}.zip`, {
        type: "application/zip"
      });

      setOtaFile(packedFile);
      setOtaChecksum(hashHex);
      showSuccess(`Folder successfully packaged! Zipped ${fileCount} files and auto-generated Checksum.`);
    } catch (err) {
      console.error("Zipping failed:", err);
      showError("Failed to automatically package the folder: " + err.message);
    } finally {
      setZippingProgress(false);
    }
  };

  const handleCreateOta = async (e) => {
    e.preventDefault();
    if (!otaVersion.trim()) { showError("Version is required."); return; }
    if (!otaTitle.trim()) { showError("Title is required."); return; }
    if (!otaFile) { showError("ZIP web bundle file is required."); return; }
    if (!otaEditor || !otaEditor.getText().trim()) { showError("Changelog text is required."); return; }

    setDeployingOta(true);
    try {
      // 1. Deploy new OTA package through service layer and upload dist.zip to unified bucket
      const otaDoc = await otaService.create({
        version: otaVersion.trim(),
        title: otaTitle.trim(),
        shortMessage: otaShortMessage.trim(),
        changelog: otaEditor.getHTML(),
        file: otaFile,
        checksum: otaChecksum.trim(),
        minSupportedVersion: otaMinVersion.trim(),
        maxSupportedVersion: otaMaxVersion.trim(),
        mandatory: otaMandatory,
        alertUser: otaMandatory ? true : otaAlertUser,
        rolloutPercent: parseInt(otaRollout, 10),
        targetGroup: otaTargetGroup,
        onProgress: ({ progress }) => setUploadProgress(progress)
      });

      // 2. If selected, cross-post update details immediately to Mobile App Changelog logs
      if (crossPostToChangelog) {
        await updateLogsService.create({
          title: otaTitle.trim(),
          body: otaEditor.getHTML(),
          version: otaVersion.trim(),
          tags: ["feature"],
          isPublished: true,
          pinned: false,
          type: "app",
          shortSummary: otaShortMessage.trim()
        });
      }

      showSuccess("OTA Release deployed successfully!");
      setShowOtaModal(false);
      fetchOtaReleases();
    } catch (err) {
      showError(err.message || "Failed to deploy OTA Release.");
    } finally {
      setDeployingOta(false);
      setUploadProgress(null);
    }
  };

  const handleDeleteOta = async (id, fileId) => {
    try {
      // Cascades zip file removal in Appwrite Storage hailbantai_assets bucket
      await otaService.delete(id, fileId);
      showSuccess("OTA Release and its ZIP bundle deleted.");
      fetchOtaReleases();
    } catch (err) {
      showError("Failed to delete release: " + err.message);
    }
  };

  const handleToggleOtaStatus = async (release, newStatus) => {
    try {
      const patch = { status: newStatus };
      await otaService.update(release.$id, patch);
      showSuccess(`Release status updated to ${newStatus}.`);
      fetchOtaReleases();

      // Trigger auto-push alert on OTA deployment publish event (only if alertUser is enabled)
      if (newStatus === "published" && release.alertUser !== false) {
        try {
          await broadcastNotification({
            title: `New System Update Available! 🚀`,
            message: `Version ${release.version} is now available: "${release.shortMessage || release.title}"`,
            actionUrl: "/updates"
          });
          showSuccess("Auto-push broadcast sent to all users!");
        } catch (pushErr) {
          console.warn("Auto-push broadcast failed:", pushErr.message);
        }
      }
    } catch (err) {
      showError("Failed to update status: " + err.message);
    }
  };

  const handleUpdateOtaRollout = async (release, newRollout) => {
    try {
      await otaService.update(release.$id, { rolloutPercent: parseInt(newRollout, 10) });
      showSuccess(`Staged rollout set to ${newRollout}%.`);
      fetchOtaReleases();
    } catch (err) {
      showError("Failed to update rollout: " + err.message);
    }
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
            Updates Control Center
          </h1>
          <p style={{ margin: 0, fontSize: "14px", color: "rgba(255,255,255,0.45)" }}>Redesigned portal to deploy website updates, mobile APK changelogs, and staged OTA hotfixes.</p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "16px", flexShrink: 0 }}>
          {(activeTab === "site" || activeTab === "app") && (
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
          )}

          {activeTab === "ota" && (
            <button
              type="button"
              onClick={openCreateOta}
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
            >
              <CloudLightning style={{ height: "16px", width: "16px" }} /> Push OTA Update
            </button>
          )}

          {(activeTab === "site" || activeTab === "app") && (
            <button
              type="button"
              onClick={openCreateLog}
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
            >
              <Plus style={{ height: "16px", width: "16px" }} /> New Entry
            </button>
          )}
        </div>
      </div>

      {/* ── Unified Tab Panel Navigation ── */}
      <div style={{ display: "flex", borderBottom: "1px solid rgba(255,255,255,0.08)", gap: "16px", overflowX: "auto", scrollbarWidth: "none" }}>
        {[
          { id: "site", label: "Site Update Logs", icon: Newspaper },
          { id: "app", label: "App Update Logs", icon: Smartphone },
          { id: "ota", label: "OTA Updates Console", icon: CloudLightning },
          { id: "push", label: "Push Console", icon: Megaphone },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "12px 6px",
              background: "transparent",
              border: "none",
              borderBottom: activeTab === tab.id ? "2px solid #E8B84B" : "2px solid transparent",
              color: activeTab === tab.id ? "#fff" : "rgba(255,255,255,0.45)",
              fontSize: "14px",
              fontWeight: activeTab === tab.id ? 700 : 500,
              cursor: "pointer",
              transition: "all 0.15s ease",
              outline: "none"
            }}
          >
            <tab.icon style={{ height: "16px", width: "16px", color: activeTab === tab.id ? "#E8B84B" : "inherit" }} />
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "site" || activeTab === "app" ? (
        <>
          {/* ── Filters ── */}
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px" }}>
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
              {filteredLogs.length} entr{filteredLogs.length === 1 ? "y" : "ies"}
            </span>
          </div>

          {/* ── Content Grid ── */}
          {loading ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "100px 0", gap: "12px" }}>
              <Loader2 style={{ height: "24px", width: "24px", color: "#E8B84B", animation: "spin 1s linear infinite" }} />
              <p style={{ fontSize: "12px", color: "rgba(255,255,255,0.45)", fontFamily: "'DM Mono', monospace" }}>Loading logs…</p>
            </div>
          ) : error ? (
            <div style={{ padding: "16px", borderRadius: "10px", border: "1px solid rgba(220,60,60,0.2)", background: "rgba(220,60,60,0.05)", color: "#f47373", fontSize: "13px", textAlign: "center" }}>
              {error}
            </div>
          ) : filteredLogs.length === 0 ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "80px 0", gap: "16px" }}>
              <div style={{ width: "56px", height: "56px", borderRadius: "16px", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <FileText style={{ height: "24px", width: "24px", color: "rgba(255,255,255,0.25)" }} />
              </div>
              <div style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: "4px" }}>
                <p style={{ margin: 0, fontWeight: 600, fontSize: "14px", color: "#fff" }}>No entries found</p>
                <p style={{ margin: 0, fontSize: "12px", color: "rgba(255,255,255,0.35)" }}>Adjust filters or create a new entry.</p>
              </div>
            </div>
          ) : (
            <div 
              style={{
                background: "rgba(255,255,255,0.025)",
                border: "1px solid rgba(255, 255, 255, 0.07)",
                borderLeft: activeTab === "site" ? "3px solid #E8B84B" : "3px solid #EC4899",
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
                    {filteredLogs.map((log, i) => (
                      <tr
                        key={log.$id}
                        style={{
                          borderBottom: "1px solid rgba(255,255,255,0.04)"
                        }}
                      >
                        <td style={{ padding: "14px 16px", paddingLeft: "20px", maxWidth: "240px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            {log.pinned && <Pin style={{ height: "12px", width: "12px", color: "#E8B84B", fill: "#E8B84B", flexShrink: 0 }} />}
                            <span style={{ fontWeight: 600, fontSize: "14px", color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={log.title}>
                              {log.title}
                            </span>
                          </div>
                        </td>
                        <td style={{ padding: "14px 16px" }}>
                          <span style={{ fontSize: "12px", fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.4)" }}>
                            {log.version ? `v${log.version}` : "-"}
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
                          {log.publishedAt ? new Date(log.publishedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "-"}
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
                            >
                              {log.isPublished ? <EyeOff style={{ height: "14px", width: "14px" }} /> : <Eye style={{ height: "14px", width: "14px" }} />}
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditLog(log)}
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
                                      Permanently delete this entry?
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
                                        onClick={(e) => { e.stopPropagation(); setConfirmDeleteId(null); handleDeleteLog(log.$id); }}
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
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : activeTab === "ota" ? (
        /* ── OTA Updates Console Panel ── */
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          
          {/* Rollout Dashboard Header */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "16px" }}>
            <div style={{ padding: "16px", borderRadius: "12px", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", display: "flex", flexDirection: "column", gap: "4px" }}>
              <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.35)", textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 600, fontFamily: "'DM Mono', monospace" }}>OTA Engine Status</span>
              <span style={{ fontSize: "16px", color: "#10B981", fontWeight: 700, display: "flex", alignItems: "center", gap: "6px" }}>
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#10B981", animation: "pulse 1.5s infinite" }} />
                Active / Listening
              </span>
            </div>
            
            <div style={{ padding: "16px", borderRadius: "12px", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", display: "flex", flexDirection: "column", gap: "4px" }}>
              <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.35)", textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 600, fontFamily: "'DM Mono', monospace" }}>OTA Releases</span>
              <span style={{ fontSize: "16px", color: "#fff", fontWeight: 700 }}>
                {otaReleases.length} version{otaReleases.length !== 1 ? "s" : ""} deployed
              </span>
            </div>
            
            <div style={{ padding: "16px", borderRadius: "12px", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", display: "flex", flexDirection: "column", gap: "4px" }}>
              <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.35)", textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 600, fontFamily: "'DM Mono', monospace" }}>Target Bucket</span>
              <span style={{ fontSize: "12px", color: "rgba(255,255,255,0.6)", fontFamily: "'DM Mono', monospace", marginTop: "4px" }}>
                hailbantai_assets
              </span>
            </div>
          </div>

          {/* ── OTA Release History & Space Cleanup Table ── */}
          <div 
            style={{
              background: "rgba(255,255,255,0.025)",
              border: "1px solid rgba(255, 255, 255, 0.07)",
              borderLeft: "3px solid #E8B84B",
              borderRadius: "10px",
              overflow: "hidden",
              marginTop: "12px"
            }}
          >
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.07)", background: "rgba(255,255,255,0.01)" }}>
                    {["OTA Version", "Rollout", "Target Group", "Native Limits", "Date", "Status", ""].map((h, i) => (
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
                  {loadingOta ? (
                    <tr>
                      <td colSpan="7" style={{ padding: "40px", textAlign: "center" }}>
                        <Loader2 style={{ height: "20px", width: "20px", color: "#E8B84B", animation: "spin 1s linear infinite", margin: "0 auto 8px" }} />
                        <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.35)", fontFamily: "'DM Mono', monospace" }}>Loading OTA history…</span>
                      </td>
                    </tr>
                  ) : otaReleases.length === 0 ? (
                    <tr>
                      <td colSpan="7" style={{ padding: "40px", textAlign: "center" }}>
                        <CloudLightning style={{ height: "24px", width: "24px", color: "rgba(255,255,255,0.15)", margin: "0 auto 8px" }} />
                        <p style={{ margin: 0, fontWeight: 600, fontSize: "13px", color: "#fff" }}>No OTA updates pushed yet</p>
                        <p style={{ margin: "4px 0 0", fontSize: "11px", color: "rgba(255,255,255,0.35)" }}>Deploy a web ZIP bundle to push instant changes to mobile WebView.</p>
                      </td>
                    </tr>
                  ) : otaReleases.map((release) => (
                    <tr key={release.$id} style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                      <td style={{ padding: "14px 16px", paddingLeft: "20px" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span style={{ fontWeight: 700, fontSize: "14px", color: "#fff" }}>
                            v{release.version}
                          </span>
                          <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.35)", fontFamily: "'DM Mono', monospace" }} title={release.fileId}>
                            File ID: {release.fileId ? release.fileId.substring(0, 8) + "..." : "-"}
                          </span>
                        </div>
                      </td>
                      
                      <td style={{ padding: "14px 16px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <select
                            value={release.rolloutPercent ?? 100}
                            onChange={(e) => handleUpdateOtaRollout(release, e.target.value)}
                            style={{
                              background: "rgba(255,255,255,0.05)",
                              border: "1px solid rgba(255,255,255,0.1)",
                              borderRadius: "6px",
                              color: "#fff",
                              fontSize: "11px",
                              padding: "4px",
                              cursor: "pointer",
                              fontFamily: "'DM Mono', monospace",
                              outline: "none"
                            }}
                          >
                            {[0, 10, 25, 50, 75, 90, 100].map(pct => (
                              <option key={pct} value={pct} style={{ background: "#111113", color: "#fff" }}>{pct}%</option>
                            ))}
                          </select>
                        </div>
                      </td>

                      <td style={{ padding: "14px 16px" }}>
                        <span style={{
                          fontSize: "10px",
                          fontWeight: "bold",
                          fontFamily: "'DM Mono', monospace",
                          textTransform: "uppercase",
                          padding: "2px 8px",
                          borderRadius: "12px",
                          background: release.targetGroup === "production" ? "rgba(16,185,129,0.08)" : "rgba(232,184,75,0.08)",
                          color: release.targetGroup === "production" ? "#10B981" : "#E8B84B",
                          border: release.targetGroup === "production" ? "1px solid rgba(16,185,129,0.15)" : "1px solid rgba(232,184,75,0.15)"
                        }}>
                          {release.targetGroup}
                        </span>
                      </td>

                      <td style={{ padding: "14px 16px", fontSize: "11px", color: "rgba(255,255,255,0.45)", fontFamily: "'DM Mono', monospace" }}>
                        {release.minSupportedVersion} - {release.maxSupportedVersion}
                      </td>

                      <td style={{ padding: "14px 16px", fontSize: "11px", color: "rgba(255,255,255,0.4)", whiteSpace: "nowrap" }}>
                        {release.status !== "draft" ? new Date(release.createdAt || release.$createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "Unreleased"}
                      </td>

                      <td style={{ padding: "14px 16px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <span style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "3px 8px",
                            borderRadius: "12px",
                            fontSize: "10px",
                            fontWeight: "bold",
                            fontFamily: "'DM Mono', monospace",
                            textTransform: "uppercase",
                            background: 
                              release.status === "published" ? "rgba(16,185,129,0.08)" : 
                              release.status === "paused" ? "rgba(232,184,75,0.08)" : 
                              release.status === "rolled_back" ? "rgba(239,68,68,0.08)" : "rgba(255,255,255,0.04)",
                            color: 
                              release.status === "published" ? "#10B981" : 
                              release.status === "paused" ? "#E8B84B" : 
                              release.status === "rolled_back" ? "#EF4444" : "rgba(255,255,255,0.45)",
                            border: 
                              release.status === "published" ? "1px solid rgba(16,185,129,0.15)" : 
                              release.status === "paused" ? "1px solid rgba(232,184,75,0.15)" : 
                              release.status === "rolled_back" ? "1px solid rgba(239,68,68,0.15)" : "1px solid rgba(255,255,255,0.08)"
                          }}>
                            {release.status}
                          </span>
                        </div>
                      </td>

                      <td style={{ padding: "14px 16px", paddingRight: "20px" }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "6px" }}>
                          
                          {/* Active / Pause toggle buttons */}
                          {release.status === "published" ? (
                            <button
                              type="button"
                              onClick={() => handleToggleOtaStatus(release, "paused")}
                              title="Pause Rollout"
                              style={{ background: "transparent", border: "1px solid rgba(232,184,75,0.25)", color: "#E8B84B", borderRadius: "8px", padding: "6px", display: "flex", cursor: "pointer" }}
                            >
                              <X style={{ height: "13px", width: "13px" }} />
                            </button>
                          ) : release.status === "paused" || release.status === "draft" ? (
                            <button
                              type="button"
                              onClick={() => handleToggleOtaStatus(release, "published")}
                              title="Publish / Resume"
                              style={{ background: "transparent", border: "1px solid rgba(16,185,129,0.25)", color: "#10B981", borderRadius: "8px", padding: "6px", display: "flex", cursor: "pointer" }}
                            >
                              <Check style={{ height: "13px", width: "13px" }} />
                            </button>
                          ) : null}

                          {/* Rollback button */}
                          {release.status === "published" && (
                            <button
                              type="button"
                              onClick={() => handleToggleOtaStatus(release, "rolled_back")}
                              title="Rollback Release"
                              style={{ background: "transparent", border: "1px solid rgba(239,68,68,0.25)", color: "#EF4444", borderRadius: "8px", padding: "6px", display: "flex", cursor: "pointer" }}
                            >
                              <RefreshCw style={{ height: "13px", width: "13px" }} />
                            </button>
                          )}

                          {/* Delete Space Reclaiming Button */}
                          <div style={{ position: "relative", display: "inline-block" }}>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteOtaId(release.$id)}
                              title="Delete & Reclaim Storage Space"
                              style={{
                                background: "transparent",
                                border: "1px solid rgba(255,255,255,0.1)",
                                color: "rgba(255, 255, 255, 0.4)",
                                borderRadius: "8px",
                                padding: "6px",
                                display: "flex",
                                cursor: "pointer",
                                transition: "all 0.15s ease"
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.color = "#ef4444";
                                e.currentTarget.style.border = "1px solid rgba(239,68,68,0.3)";
                                e.currentTarget.style.background = "rgba(239,68,68,0.05)";
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.color = "rgba(255, 255, 255, 0.4)";
                                e.currentTarget.style.border = "1px solid rgba(255,255,255,0.1)";
                                e.currentTarget.style.background = "transparent";
                              }}
                            >
                              <Trash2 style={{ height: "13px", width: "13px" }} />
                            </button>

                            <AnimatePresence>
                              {confirmDeleteOtaId === release.$id && (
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
                                    width: "210px",
                                    boxShadow: "0 8px 30px rgba(0,0,0,0.6)",
                                    textAlign: "left"
                                  }}
                                >
                                  <p style={{ margin: "0 0 10px", fontSize: "11px", color: "rgba(255,255,255,0.7)", lineHeight: "1.4", fontFamily: "'Inter', sans-serif" }}>
                                    Delete and permanently remove ZIP bundle from storage?
                                  </p>
                                  <div style={{ display: "flex", gap: "6px" }}>
                                    <button
                                      type="button"
                                      onClick={(e) => { e.stopPropagation(); setConfirmDeleteOtaId(null); }}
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
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setConfirmDeleteOtaId(null);
                                        handleDeleteOta(release.$id, release.fileId);
                                      }}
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
                                      Clean
                                    </button>
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <PushConsole />
      )}

      {/* ── Site / App Changelog CRUD Modal ── */}
      {showLogModal && createPortal(
        <AnimatePresence>
          <motion.div
            key="overlay"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            style={{ position: "fixed", inset: 0, zIndex: 9998, background: "rgba(0,0,0,0.8)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}
            onClick={() => setShowLogModal(false)}
          >
            <motion.form
              key="modal"
              initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
              onSubmit={handleSaveLog}
              onClick={e => e.stopPropagation()}
              style={{
                background: "#111113",
                border: "1px solid rgba(255, 255, 255, 0.07)",
                borderLeft: activeTab === "site" ? "3px solid #E8B84B" : "3px solid #EC4899",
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
              <div style={{ display: "flex", alignItems: "center", justifyBetween: "space-between", padding: "16px 24px", borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div style={{ width: "28px", height: "28px", borderRadius: "8px", background: activeTab === "site" ? "rgba(232,184,75,0.1)" : "rgba(236,72,153,0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Megaphone style={{ height: "14px", width: "14px", color: activeTab === "site" ? "#E8B84B" : "#EC4899" }} />
                  </div>
                  <div>
                    <p style={{ margin: 0, fontWeight: 700, fontSize: "14px", color: "#fff" }}>
                      {editingLog ? `Edit ${activeTab === 'site' ? 'Website' : 'App'} Entry` : `New ${activeTab === 'site' ? 'Website' : 'App'} Entry`}
                    </p>
                    <p style={{ margin: 0, fontSize: "10px", color: "rgba(255,255,255,0.35)", textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: "'DM Mono', monospace" }}>Changelog System</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLogModal(false)}
                  style={{ width: "28px", height: "28px", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.1)", background: "transparent", color: "rgba(255,255,255,0.45)", cursor: "pointer" }}
                >
                  <X style={{ height: "16px", width: "16px" }} />
                </button>
              </div>

              {/* Scrollable body */}
              <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px", display: "flex", flexDirection: "column", gap: "16px" }}>
                
                {/* Title + version */}
                <div style={{ display: "grid", gap: "16px", gridTemplateColumns: "2fr 1fr" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: "rgba(255, 255, 255, 0.4)" }}>Title *</label>
                    <input
                      value={formTitle}
                      onChange={e => setFormTitle(e.target.value)}
                      placeholder="e.g. Redesigned landing page graphics"
                      required
                      style={{ height: "36px", width: "100%", boxSizing: "border-box", background: "rgba(255, 255, 255, 0.04)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: "8px", padding: "8px 12px", color: "#fff", fontSize: "13px", outline: "none" }}
                    />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: "rgba(255, 255, 255, 0.4)" }}>Version</label>
                    <input
                      value={formVersion}
                      onChange={e => setFormVersion(e.target.value)}
                      placeholder="v1.3.0"
                      style={{ height: "36px", width: "100%", boxSizing: "border-box", background: "rgba(255, 255, 255, 0.04)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: "8px", padding: "8px 12px", color: "#fff", fontSize: "13px", fontFamily: "'DM Mono', monospace", outline: "none" }}
                    />
                  </div>
                </div>

                {/* Short summary */}
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: "rgba(255, 255, 255, 0.4)" }}>Short Summary *</label>
                  <input
                    value={formShortSummary}
                    onChange={e => setFormShortSummary(e.target.value)}
                    placeholder="Provide a quick one-sentence highlight for client dashboards"
                    required
                    style={{ height: "36px", width: "100%", boxSizing: "border-box", background: "rgba(255, 255, 255, 0.04)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: "8px", padding: "8px 12px", color: "#fff", fontSize: "13px", outline: "none" }}
                  />
                </div>

                {/* Category Tags */}
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <label style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: "rgba(255, 255, 255, 0.4)" }}>Category Tags</label>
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
                            padding: "5px 12px",
                            borderRadius: "10px",
                            fontSize: "11px",
                            fontWeight: 600,
                            cursor: "pointer",
                            transition: "all 0.15s ease",
                            border: on ? `1px solid ${border}` : "1px solid rgba(255,255,255,0.06)",
                            background: on ? bg : "rgba(255,255,255,0.02)",
                            color: on ? color : "rgba(255,255,255,0.4)"
                          }}
                        >
                          {on && <Check style={{ height: "10px", width: "10px" }} />}
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* TipTap Rich Editor */}
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: "rgba(255, 255, 255, 0.4)" }}>Changelog Details *</label>
                  <div style={{ borderRadius: "12px", border: "1px solid rgba(255,255,255,0.1)", overflow: "hidden", background: "rgba(255,255,255,0.01)" }}>
                    <EditorMenuBar editor={editor} />
                    <EditorContent editor={editor} />
                  </div>
                </div>

                {/* Pinned / Published controls */}
                <div style={{ display: "flex", flexWrap: "wrap", gap: "24px", padding: "16px", borderRadius: "12px", background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.05)" }}>
                  <Toggle
                    checked={formPublished}
                    onChange={setFormPublished}
                    label="Publish live"
                    sub={`Instantly visible on the ${activeTab === 'site' ? 'website changelog feed' : 'Android app'}`}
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
                  onClick={() => setShowLogModal(false)}
                  disabled={saving}
                  style={{ padding: "8px 16px", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.12)", background: "transparent", fontSize: "13px", fontWeight: 600, color: "rgba(255,255,255,0.7)", cursor: "pointer" }}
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
                    background: activeTab === "site" ? "#E8B84B" : "#EC4899",
                    color: "#111113",
                    border: "none",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                    opacity: saving ? 0.6 : 1
                  }}
                >
                  {saving ? <Loader2 style={{ height: "14px", width: "14px", animation: "spin 1s linear infinite" }} /> : "Save Entry"}
                </button>
              </div>
            </motion.form>
          </motion.div>
        </AnimatePresence>,
        document.body
      )}

      {/* ── OTA Release Creation Modal ── */}
      {showOtaModal && createPortal(
        <AnimatePresence>
          <motion.div
            key="ota-overlay"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            style={{ position: "fixed", inset: 0, zIndex: 9998, background: "rgba(0,0,0,0.8)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}
            onClick={() => setShowOtaModal(false)}
          >
            <motion.form
              key="ota-modal"
              initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
              onSubmit={handleCreateOta}
              onClick={e => e.stopPropagation()}
              style={{
                background: "#111113",
                border: "1px solid rgba(255, 255, 255, 0.07)",
                borderLeft: "3px solid #E8B84B",
                borderRadius: "16px",
                width: "100%",
                maxWidth: "680px",
                display: "flex",
                flexDirection: "column",
                boxShadow: "0 20px 50px rgba(0,0,0,0.7)",
                maxHeight: "94vh"
              }}
            >
              {/* Modal header */}
              <div style={{ display: "flex", alignItems: "center", justifyBetween: "space-between", padding: "16px 24px", borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div style={{ width: "28px", height: "28px", borderRadius: "8px", background: "rgba(232,184,75,0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <CloudLightning style={{ height: "14px", width: "14px", color: "#E8B84B" }} />
                  </div>
                  <div>
                    <p style={{ margin: 0, fontWeight: 700, fontSize: "14px", color: "#fff" }}>Deploy New OTA Hotfix</p>
                    <p style={{ margin: 0, fontSize: "10px", color: "rgba(255,255,255,0.35)", textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: "'DM Mono', monospace" }}>Capawesome Updater Console</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowOtaModal(false)}
                  style={{ width: "28px", height: "28px", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.1)", background: "transparent", color: "rgba(255,255,255,0.45)", cursor: "pointer" }}
                >
                  <X style={{ height: "16px", width: "16px" }} />
                </button>
              </div>

               {/* Scrollable body */}
              <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px", display: "flex", flexDirection: "column", gap: "16px" }}>
                
                {/* Upload Mode Selector */}
                <div style={{ display: "flex", gap: "8px", borderBottom: "1px solid rgba(255,255,255,0.06)", paddingBottom: "8px" }}>
                  <button
                    type="button"
                    onClick={() => { setOtaUploadMode("folder"); setOtaFile(null); setOtaChecksum(""); }}
                    style={{
                      flex: 1,
                      padding: "8px 0",
                      borderRadius: "8px",
                      fontSize: "12px",
                      fontWeight: 600,
                      border: "none",
                      cursor: "pointer",
                      transition: "all 0.15s",
                      background: otaUploadMode === "folder" ? "rgba(232,184,75,0.12)" : "transparent",
                      color: otaUploadMode === "folder" ? "#E8B84B" : "rgba(255,255,255,0.4)"
                    }}
                  >
                    Select Build Folder (Auto-Zip)
                  </button>
                  <button
                    type="button"
                    onClick={() => { setOtaUploadMode("zip"); setOtaFile(null); setOtaChecksum(""); }}
                    style={{
                      flex: 1,
                      padding: "8px 0",
                      borderRadius: "8px",
                      fontSize: "12px",
                      fontWeight: 600,
                      border: "none",
                      cursor: "pointer",
                      transition: "all 0.15s",
                      background: otaUploadMode === "zip" ? "rgba(232,184,75,0.12)" : "transparent",
                      color: otaUploadMode === "zip" ? "#E8B84B" : "rgba(255,255,255,0.4)"
                    }}
                  >
                    Upload ZIP Archive (Manual)
                  </button>
                </div>

                {/* File Upload Area */}
                {otaUploadMode === "folder" ? (
                  <div style={{ padding: "18px", borderRadius: "12px", border: "1px dashed rgba(232, 184, 75, 0.25)", background: "rgba(232, 184, 75, 0.01)", display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", textAlign: "center" }}>
                    <CloudLightning style={{ height: "24px", width: "24px", color: otaFile ? "#E8B84B" : "rgba(255,255,255,0.3)", animation: zippingProgress ? "spin 1.5s linear infinite" : "none" }} />
                    <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                      <span style={{ fontSize: "12px", fontWeight: 600, color: "#fff" }}>
                        {zippingProgress ? "Zipping folder contents..." : otaFile ? `Folder loaded: ${otaFile.name}` : "Select build folder"}
                      </span>
                      <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.35)" }}>
                        Select the VITE compiled "dist" folder. We will automatically zip it and calculate the checksum!
                      </span>
                    </div>
                    <input
                      type="file"
                      webkitdirectory="true"
                      directory="true"
                      multiple
                      onChange={handleFolderSelect}
                      style={{ display: "none" }}
                      id="ota-folder-uploader"
                      disabled={zippingProgress}
                    />
                    <button
                      type="button"
                      disabled={zippingProgress}
                      onClick={() => document.getElementById("ota-folder-uploader")?.click()}
                      style={{
                        marginTop: "4px",
                        padding: "6px 14px",
                        borderRadius: "8px",
                        background: "rgba(232, 184, 75, 0.1)",
                        border: "1px solid rgba(232, 184, 75, 0.2)",
                        color: "#E8B84B",
                        fontSize: "11px",
                        fontWeight: 600,
                        cursor: zippingProgress ? "not-allowed" : "pointer"
                      }}
                    >
                      {zippingProgress ? "Zipping..." : otaFile ? "Change Folder" : "Select 'dist' Folder"}
                    </button>
                  </div>
                ) : (
                  <div style={{ padding: "18px", borderRadius: "12px", border: "1px dashed rgba(255,255,255,0.15)", background: "rgba(255,255,255,0.01)", display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", textAlign: "center" }}>
                    <CloudLightning style={{ height: "24px", width: "24px", color: otaFile ? "#E8B84B" : "rgba(255,255,255,0.3)" }} />
                    <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                      <span style={{ fontSize: "12px", fontWeight: 600, color: "#fff" }}>
                        {otaFile ? otaFile.name : "Select Web Bundle ZIP archive"}
                      </span>
                      <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.35)" }}>
                        Zip package containing VITE built dist/ files (max size 20MB)
                      </span>
                    </div>
                    <input
                      type="file"
                      accept=".zip"
                      onChange={(e) => setOtaFile(e.target.files?.[0] || null)}
                      style={{ display: "none" }}
                      id="ota-zip-uploader"
                    />
                    <button
                      type="button"
                      onClick={() => document.getElementById("ota-zip-uploader")?.click()}
                      style={{
                        marginTop: "4px",
                        padding: "6px 14px",
                        borderRadius: "8px",
                        background: "rgba(255,255,255,0.06)",
                        border: "1px solid rgba(255,255,255,0.1)",
                        color: "#fff",
                        fontSize: "11px",
                        fontWeight: 600,
                        cursor: "pointer"
                      }}
                    >
                      {otaFile ? "Change ZIP File" : "Choose ZIP Bundle"}
                    </button>
                  </div>
                )}

                {/* Staged Rollout Group, Target Group */}
                <div style={{ display: "grid", gap: "16px", gridTemplateColumns: "1fr 1fr" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: "rgba(255, 255, 255, 0.4)" }}>OTA Version Tag *</label>
                    <input
                      value={otaVersion}
                      onChange={e => setOtaVersion(e.target.value)}
                      placeholder="e.g. 1.3.1-ota"
                      required
                      style={{ height: "36px", width: "100%", boxSizing: "border-box", background: "rgba(255, 255, 255, 0.04)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: "8px", padding: "8px 12px", color: "#fff", fontSize: "13px", fontFamily: "'DM Mono', monospace", outline: "none" }}
                    />
                  </div>
                  
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: "rgba(255, 255, 255, 0.4)" }}>SHA-256 Checksum *</label>
                    <input
                      value={otaChecksum}
                      onChange={e => setOtaChecksum(e.target.value)}
                      placeholder="Integrity verification SHA hash..."
                      required
                      style={{ height: "36px", width: "100%", boxSizing: "border-box", background: "rgba(255, 255, 255, 0.04)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: "8px", padding: "8px 12px", color: "#fff", fontSize: "13px", fontFamily: "'DM Mono', monospace", outline: "none" }}
                    />
                  </div>
                </div>

                <div style={{ display: "grid", gap: "16px", gridTemplateColumns: "1fr 1fr" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: "rgba(255, 255, 255, 0.4)" }}>Staged Rollout Percent</label>
                    <select
                      value={otaRollout}
                      onChange={e => setOtaRollout(e.target.value)}
                      style={{ height: "36px", width: "100%", boxSizing: "border-box", background: "rgba(255, 255, 255, 0.04)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: "8px", padding: "8px 12px", color: "#fff", fontSize: "13px", cursor: "pointer", outline: "none" }}
                    >
                      {[10, 25, 50, 75, 90, 100].map(pct => (
                        <option key={pct} value={pct} style={{ background: "#111113", color: "#fff" }}>{pct}% users rollout</option>
                      ))}
                    </select>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: "rgba(255, 255, 255, 0.4)" }}>Target Channel Group</label>
                    <select
                      value={otaTargetGroup}
                      onChange={e => setOtaTargetGroup(e.target.value)}
                      style={{ height: "36px", width: "100%", boxSizing: "border-box", background: "rgba(255, 255, 255, 0.04)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: "8px", padding: "8px 12px", color: "#fff", fontSize: "13px", cursor: "pointer", outline: "none" }}
                    >
                      <option value="production" style={{ background: "#111113", color: "#fff" }}>Production Channel</option>
                      <option value="beta" style={{ background: "#111113", color: "#fff" }}>Beta Testers Group</option>
                    </select>
                  </div>
                </div>

                {/* Staged Native Version Floor and Ceiling limits */}
                <div style={{ display: "grid", gap: "16px", gridTemplateColumns: "1fr 1fr" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: "rgba(255, 255, 255, 0.4)" }}>Min Supported Native APK</label>
                    <input
                      value={otaMinVersion}
                      onChange={e => setOtaMinVersion(e.target.value)}
                      placeholder="e.g. 1.0.0"
                      style={{ height: "36px", width: "100%", boxSizing: "border-box", background: "rgba(255, 255, 255, 0.04)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: "8px", padding: "8px 12px", color: "#fff", fontSize: "13px", fontFamily: "'DM Mono', monospace", outline: "none" }}
                    />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: "rgba(255, 255, 255, 0.4)" }}>Max Supported Native APK</label>
                    <input
                      value={otaMaxVersion}
                      onChange={e => setOtaMaxVersion(e.target.value)}
                      placeholder="e.g. 9.9.9"
                      style={{ height: "36px", width: "100%", boxSizing: "border-box", background: "rgba(255, 255, 255, 0.04)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: "8px", padding: "8px 12px", color: "#fff", fontSize: "13px", fontFamily: "'DM Mono', monospace", outline: "none" }}
                    />
                  </div>
                </div>

                {/* Title + Short Alert message */}
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: "rgba(255, 255, 255, 0.4)" }}>Update Header Title *</label>
                  <input
                    value={otaTitle}
                    onChange={e => setOtaTitle(e.target.value)}
                    placeholder="e.g. Bug Fixes & Layout Overhaul"
                    required
                    style={{ height: "36px", width: "100%", boxSizing: "border-box", background: "rgba(255, 255, 255, 0.04)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: "8px", padding: "8px 12px", color: "#fff", fontSize: "13px", outline: "none" }}
                  />
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: "rgba(255, 255, 255, 0.4)" }}>Alert Notification Message *</label>
                  <input
                    value={otaShortMessage}
                    onChange={e => setOtaShortMessage(e.target.value)}
                    placeholder="A quick prompt message shown to the user on startup"
                    required
                    style={{ height: "36px", width: "100%", boxSizing: "border-box", background: "rgba(255, 255, 255, 0.04)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: "8px", padding: "8px 12px", color: "#fff", fontSize: "13px", outline: "none" }}
                  />
                </div>

                {/* TipTap Rich editor for release notes */}
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontFamily: "'DM Mono', monospace", fontSize: "10px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: "rgba(255, 255, 255, 0.4)" }}>Detailed Release Notes (Changelog) *</label>
                  <div style={{ borderRadius: "12px", border: "1px solid rgba(255,255,255,0.1)", overflow: "hidden", background: "rgba(255,255,255,0.01)" }}>
                    <EditorMenuBar editor={otaEditor} />
                    <EditorContent editor={otaEditor} />
                  </div>
                </div>

                {/* Mandatory Checkbox, Alert Checkbox & Cross Post Checkbox */}
                <div style={{ display: "flex", flexWrap: "wrap", gap: "24px", padding: "16px", borderRadius: "12px", background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.05)" }}>
                  <Toggle
                    checked={otaMandatory}
                    onChange={(val) => {
                      setOtaMandatory(val);
                      if (val) {
                        setOtaAlertUser(true);
                      }
                    }}
                    label="Mandatory Hotfix"
                    sub="Forces restart instantly without allowing 'Later' bypass"
                  />
                  <Toggle
                    checked={otaMandatory ? true : otaAlertUser}
                    onChange={setOtaAlertUser}
                    disabled={otaMandatory}
                    label="Alert User on Update"
                    sub={otaMandatory ? "Forced ON (Mandatory updates always prompt user)" : "If off, updates download & install silently in background"}
                  />
                  <Toggle
                    checked={crossPostToChangelog}
                    onChange={setCrossPostToChangelog}
                    label="Auto-post App Changelog"
                    sub="Synchronizes details immediately to App Update Logs"
                  />
                </div>

                {/* Progress bar inside form */}
                {uploadProgress !== null && (
                  <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "4px" }}>
                    <div style={{ display: "flex", justifyBetween: "space-between", fontSize: "11px", color: "rgba(255,255,255,0.45)", fontFamily: "'DM Mono', monospace" }}>
                      <span>Uploading zip bundle...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div style={{ width: "100%", height: "4px", background: "rgba(255,255,255,0.08)", borderRadius: "100px", overflow: "hidden" }}>
                      <div style={{ width: `${uploadProgress}%`, height: "100%", background: "#E8B84B", borderRadius: "100px", transition: "width 0.1s linear" }} />
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "10px", padding: "16px 24px", borderTop: "1px solid rgba(255,255,255,0.07)", shrink: 0 }}>
                <button
                  type="button"
                  onClick={() => setShowOtaModal(false)}
                  disabled={deployingOta}
                  style={{ padding: "8px 16px", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.12)", background: "transparent", fontSize: "13px", fontWeight: 600, color: "rgba(255,255,255,0.7)", cursor: "pointer" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deployingOta}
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
                    opacity: deployingOta ? 0.6 : 1
                  }}
                >
                  {deployingOta ? <><Loader2 style={{ height: "14px", width: "14px", animation: "spin 1s linear infinite" }} /> Deploying…</> : "Deploy Release"}
                </button>
              </div>
            </motion.form>
          </motion.div>
        </AnimatePresence>,
        document.body
      )}

      {/* Global Backdrop Blur overlay for CRUD and rollout actions */}
      <AnimatePresence>
        {saving || deployingOta ? (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            style={{ position: "fixed", inset: 0, zIndex: 9999, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(2px)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "12px" }}
          >
            <Loader2 style={{ height: "28px", width: "28px", color: "#E8B84B", animation: "spin 1s linear infinite" }} />
            <span style={{ fontSize: "12px", fontWeight: 600, color: "#fff", fontFamily: "'DM Mono', monospace" }}>Syncing Appwrite Services…</span>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export default AdminUpdates;