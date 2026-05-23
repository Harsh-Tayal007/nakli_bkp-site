import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { databases } from "@/lib/appwrite";
import { useAuthStore } from "@/store/useAuthStore";
import { useToast } from "@/context/ToastContext";
import { 
  Megaphone, Plus, Edit, Trash2, Pin, Eye, EyeOff, Loader2, 
  Calendar, Check, AlertTriangle, ArrowLeft, X, Bold, Italic, 
  List, ListOrdered, Quote, Undo, Redo, Heading1, Heading2, Heading3, Link as LinkIcon
} from "lucide-react";
import { sortUpdateLogs, updateLogsService } from "@/services/updates/updateLogsService";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Tiptap imports
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import LinkExtension from "@tiptap/extension-link";

// Scoped editor prose styles — injected once to fix list/heading rendering inside Tiptap
const EDITOR_STYLES = `
  .tiptap-editor-content { outline: none; min-height: 160px; max-height: 300px; overflow-y: auto; padding: 1rem; font-size: 0.875rem; color: inherit; background: transparent; }
  .tiptap-editor-content h1 { font-size: 1.4rem; font-weight: 800; margin: 1rem 0 0.5rem; }
  .tiptap-editor-content h2 { font-size: 1.2rem; font-weight: 700; margin: 0.875rem 0 0.4rem; }
  .tiptap-editor-content h3 { font-size: 1rem; font-weight: 600; margin: 0.75rem 0 0.35rem; }
  .tiptap-editor-content p { margin-bottom: 0.6rem; line-height: 1.65; }
  .tiptap-editor-content ul { list-style-type: disc !important; padding-left: 1.5rem !important; margin-bottom: 0.75rem; }
  .tiptap-editor-content ol { list-style-type: decimal !important; padding-left: 1.5rem !important; margin-bottom: 0.75rem; }
  .tiptap-editor-content li { display: list-item !important; margin-bottom: 0.2rem; }
  .tiptap-editor-content li p { margin-bottom: 0; }
  .tiptap-editor-content blockquote { border-left: 3px solid #E11D48; padding-left: 0.875rem; color: rgba(161,161,170,0.85); font-style: italic; margin: 0.875rem 0; }
  .tiptap-editor-content a { color: #E11D48; text-decoration: underline; }
  .tiptap-editor-content strong { font-weight: 700; }
  .tiptap-editor-content em { font-style: italic; }
  .tiptap-editor-content code { background: rgba(161,161,170,0.1); border-radius: 3px; padding: 0.1rem 0.3rem; font-size: 0.8rem; font-family: monospace; }
`;
if (typeof document !== 'undefined' && !document.getElementById('__tiptap-editor-styles__')) {
  const style = document.createElement('style');
  style.id = '__tiptap-editor-styles__';
  style.textContent = EDITOR_STYLES;
  document.head.appendChild(style);
}


const TAG_CLR = {
  feature:     "bg-blue-500/10 text-blue-400 border border-blue-500/20",
  fix:         "bg-green-500/10 text-green-400 border border-green-500/20",
  improvement: "bg-purple-500/10 text-purple-400 border border-purple-500/20",
  breaking:    "bg-red-500/10 text-red-400 border border-red-500/20",
};

const TAG_LABELS = {
  feature: "Feature",
  fix: "Fix",
  improvement: "Improvement",
  breaking: "Breaking Change"
};

// Rich Text Editor Toolbar Component
function EditorMenuBar({ editor }) {
  if (!editor) return null;

  const setLink = () => {
    const previousUrl = editor.getAttributes("link").href;
    const url = window.prompt("Enter URL:", previousUrl || "https://");
    if (url === null) return;
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url, target: "_blank" }).run();
  };

  return (
    <div className="flex flex-wrap items-center gap-1 p-2 bg-muted/80 border-b border-border rounded-t-xl">
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBold().run()}
        className={`p-1.5 rounded-lg hover:bg-muted transition-colors ${editor.isActive("bold") ? "text-primary bg-muted-foreground/15" : "text-muted-foreground"}`}
        title="Bold"
      >
        <Bold className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleItalic().run()}
        className={`p-1.5 rounded-lg hover:bg-muted transition-colors ${editor.isActive("italic") ? "text-primary bg-muted-foreground/15" : "text-muted-foreground"}`}
        title="Italic"
      >
        <Italic className="h-4 w-4" />
      </button>
      <div className="h-4 w-px bg-border mx-1" />
      
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        className={`p-1.5 rounded-lg hover:bg-muted transition-colors ${editor.isActive("heading", { level: 1 }) ? "text-primary bg-muted-foreground/15" : "text-muted-foreground"}`}
        title="Heading 1"
      >
        <Heading1 className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        className={`p-1.5 rounded-lg hover:bg-muted transition-colors ${editor.isActive("heading", { level: 2 }) ? "text-primary bg-muted-foreground/15" : "text-muted-foreground"}`}
        title="Heading 2"
      >
        <Heading2 className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        className={`p-1.5 rounded-lg hover:bg-muted transition-colors ${editor.isActive("heading", { level: 3 }) ? "text-primary bg-muted-foreground/15" : "text-muted-foreground"}`}
        title="Heading 3"
      >
        <Heading3 className="h-4 w-4" />
      </button>
      <div className="h-4 w-px bg-border mx-1" />

      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        className={`p-1.5 rounded-lg hover:bg-muted transition-colors ${editor.isActive("bulletList") ? "text-primary bg-muted-foreground/15" : "text-muted-foreground"}`}
        title="Bullet List"
      >
        <List className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        className={`p-1.5 rounded-lg hover:bg-muted transition-colors ${editor.isActive("orderedList") ? "text-primary bg-muted-foreground/15" : "text-muted-foreground"}`}
        title="Ordered List"
      >
        <ListOrdered className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        className={`p-1.5 rounded-lg hover:bg-muted transition-colors ${editor.isActive("blockquote") ? "text-primary bg-muted-foreground/15" : "text-muted-foreground"}`}
        title="Blockquote"
      >
        <Quote className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={setLink}
        className={`p-1.5 rounded-lg hover:bg-muted transition-colors ${editor.isActive("link") ? "text-primary bg-muted-foreground/15" : "text-muted-foreground"}`}
        title="Insert Link"
      >
        <LinkIcon className="h-4 w-4" />
      </button>
      
      <div className="h-4 w-px bg-border mx-1" />
      <button
        type="button"
        onClick={() => editor.chain().focus().undo().run()}
        disabled={!editor.can().undo()}
        className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground disabled:opacity-40 transition-colors"
        title="Undo"
      >
        <Undo className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().redo().run()}
        disabled={!editor.can().redo()}
        className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground disabled:opacity-40 transition-colors"
        title="Redo"
      >
        <Redo className="h-4 w-4" />
      </button>
    </div>
  );
}

export function AdminUpdates() {
  const { user, profile } = useAuthStore();
  const { showSuccess, showError } = useToast();
  
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Filtering states
  const [statusFilter, setStatusFilter] = useState("all"); // all, published, draft
  const [tagFilter, setTagFilter] = useState("all"); // all, feature, fix, improvement, breaking

  // Editor states
  const [editingLog, setEditingLog] = useState(null); // null if creating, log object if editing
  const [showEditorModal, setShowEditorModal] = useState(false);
  const [formTitle, setFormTitle] = useState("");
  const [formVersion, setFormVersion] = useState("");
  const [formTags, setFormTags] = useState([]);
  const [formPinned, setFormPinned] = useState(false);
  const [formIsPublished, setFormIsPublished] = useState(false);
  const [saving, setSaving] = useState(false);

  // Initialize Tiptap rich text editor
  const editor = useEditor({
    extensions: [
      StarterKit,
      LinkExtension.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: "text-primary underline",
        },
      }),
    ],
    content: "",
    editorProps: {
      attributes: {
        class: "tiptap-editor-content",
      },
    },
  });

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const data = await updateLogsService.list(false); // list all, including drafts
      const sorted = sortUpdateLogs(data);
      setLogs(sorted);
      setError(null);
    } catch (err) {
      console.error("Failed to load logs:", err);
      setError("Failed to fetch update logs from database.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  // Filter implementation
  const filteredLogs = logs.filter(log => {
    // 1. Status Filter
    if (statusFilter === "published" && !log.isPublished) return false;
    if (statusFilter === "draft" && log.isPublished) return false;

    // 2. Tag Filter
    if (tagFilter !== "all") {
      if (!log.tags || !log.tags.includes(tagFilter)) return false;
    }

    return true;
  });

  const handleOpenCreateModal = () => {
    setEditingLog(null);
    setFormTitle("");
    setFormVersion("");
    setFormTags([]);
    setFormPinned(false);
    setFormIsPublished(false);
    if (editor) editor.commands.setContent("");
    setShowEditorModal(true);
  };

  const handleOpenEditModal = (log) => {
    setEditingLog(log);
    setFormTitle(log.title);
    setFormVersion(log.version || "");
    setFormTags(log.tags || []);
    setFormPinned(log.pinned || false);
    setFormIsPublished(log.isPublished || false);
    if (editor) editor.commands.setContent(log.body || "");
    setShowEditorModal(true);
  };

  const handleToggleTag = (tag) => {
    if (formTags.includes(tag)) {
      setFormTags(prev => prev.filter(t => t !== tag));
    } else {
      setFormTags(prev => [...prev, tag]);
    }
  };

  const handleSaveLog = async (e) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      showError("Title is required.");
      return;
    }
    const htmlBody = editor ? editor.getHTML() : "";
    const textBody = editor ? editor.getText().trim() : "";
    
    if (!textBody) {
      showError("Changelog body content cannot be empty.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: formTitle.trim(),
        body: htmlBody,
        version: formVersion.trim(),
        tags: formTags,
        pinned: formPinned,
        isPublished: formIsPublished
      };

      if (editingLog) {
        await updateLogsService.update(editingLog.$id, payload);
        showSuccess("Changelog updated successfully!");
      } else {
        await updateLogsService.create(payload);
        showSuccess("Changelog created successfully!");
      }
      
      setShowEditorModal(false);
      fetchLogs(); // refresh list
    } catch (err) {
      console.error("Failed to save changelog:", err);
      showError(err.message || "Failed to save changelog.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLog = async (id) => {
    if (!window.confirm("Are you sure you want to permanently delete this changelog? This cannot be undone.")) {
      return;
    }
    try {
      await updateLogsService.delete(id);
      showSuccess("Changelog deleted successfully.");
      fetchLogs(); // refresh list
    } catch (err) {
      console.error("Failed to delete log:", err);
      showError("Failed to delete log.");
    }
  };

  const handleTogglePublish = async (log) => {
    try {
      await updateLogsService.update(log.$id, {
        isPublished: !log.isPublished
      });
      showSuccess(log.isPublished ? "Moved update back to drafts." : "Successfully published update!");
      fetchLogs();
    } catch (err) {
      showError("Failed to toggle publish status.");
    }
  };

  const handleTogglePin = async (log) => {
    try {
      await updateLogsService.update(log.$id, {
        pinned: !log.pinned
      });
      showSuccess(log.pinned ? "Unpinned changelog." : "Changelog pinned to top!");
      fetchLogs();
    } catch (err) {
      showError("Failed to toggle pinned status.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-heading font-black tracking-tight">Changelog Manager</h1>
          <p className="text-muted-foreground text-xs">Manage system update logs, publish drafts, and pin important announcements.</p>
        </div>
        <Button onClick={handleOpenCreateModal} className="font-bold flex items-center gap-1.5 shrink-0 self-start">
          <Plus className="h-4 w-4" /> Create Update Log
        </Button>
      </div>

      {/* Filter Toolbar */}
      <div className="p-4 bg-card border border-border rounded-2xl flex flex-wrap gap-4 items-center justify-between shadow-sm">
        {/* Left: Filter tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Status filter dropdown/button-group */}
          <span className="text-[10px] uppercase font-black tracking-wider text-muted-foreground">Status:</span>
          <div className="flex bg-muted/60 p-1 rounded-xl border border-border/40 text-xs">
            {["all", "published", "draft"].map(st => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-lg font-bold capitalize transition-colors ${
                  statusFilter === st ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="h-4 w-px bg-border/80 mx-2 hidden sm:block" />

          {/* Tag filters */}
          <span className="text-[10px] uppercase font-black tracking-wider text-muted-foreground">Category:</span>
          <div className="flex bg-muted/60 p-1 rounded-xl border border-border/40 text-xs">
            {["all", "feature", "fix", "improvement", "breaking"].map(tg => (
              <button
                key={tg}
                onClick={() => setTagFilter(tg)}
                className={`px-2.5 py-1 rounded-lg font-bold capitalize transition-colors ${
                  tagFilter === tg ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tg === "all" ? "All Tags" : TAG_LABELS[tg] || tg}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Results Count */}
        <div className="text-xs font-semibold text-muted-foreground">
          Showing {filteredLogs.length} updates
        </div>
      </div>

      {/* Main List Table */}
      {loading ? (
        <div className="py-20 flex flex-col justify-center items-center gap-3 text-muted-foreground text-sm">
          <Loader2 className="h-8 w-8 text-primary animate-spin" />
          <span className="font-bold">Loading changelogs...</span>
        </div>
      ) : error ? (
        <div className="p-6 text-center border border-red-500/20 bg-red-500/10 text-red-400 rounded-xl text-sm">
          {error}
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-border rounded-2xl max-w-md mx-auto space-y-2">
          <Megaphone className="h-8 w-8 mx-auto text-muted-foreground/30" />
          <h3 className="font-bold text-sm">No update logs match your filters</h3>
          <p className="text-xs text-muted-foreground">Adjust your filters above or create a new update log.</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs font-black text-muted-foreground uppercase tracking-wider">
                  <th className="p-4 pl-6">Title</th>
                  <th className="p-4">Version</th>
                  <th className="p-4">Tags</th>
                  <th className="p-4">Published At</th>
                  <th className="p-4 text-center">Pinned</th>
                  <th className="p-4 text-center">Status</th>
                  <th className="p-4 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-sm">
                {filteredLogs.map((log) => (
                  <tr key={log.$id} className="hover:bg-muted/10 transition-colors">
                    <td className="p-4 pl-6 font-bold truncate max-w-[200px]" title={log.title}>
                      {log.title}
                    </td>
                    <td className="p-4 font-mono text-xs">
                      {log.version ? `v${log.version}` : "-"}
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-1">
                        {log.tags && log.tags.map(tag => (
                          <span key={tag} className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${TAG_CLR[tag] || "bg-muted"}`}>
                            {tag}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="p-4 text-xs text-muted-foreground">
                      {log.publishedAt ? new Date(log.publishedAt).toLocaleDateString() : "Not published"}
                    </td>
                    <td className="p-4 text-center">
                      <button
                        onClick={() => handleTogglePin(log)}
                        className={`p-1.5 rounded-lg border transition-colors ${
                          log.pinned
                            ? "bg-amber-500/10 border-amber-500/30 text-amber-500 hover:bg-amber-500/20"
                            : "bg-muted/40 border-border text-muted-foreground hover:text-foreground"
                        }`}
                        title={log.pinned ? "Unpin update" : "Pin update to top"}
                      >
                        <Pin className={`h-4 w-4 ${log.pinned ? "fill-amber-500" : ""}`} />
                      </button>
                    </td>
                    <td className="p-4 text-center">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                        log.isPublished
                          ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                          : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                      }`}>
                        {log.isPublished ? "Published" : "Draft"}
                      </span>
                    </td>
                    <td className="p-4 pr-6 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleTogglePublish(log)}
                          className={`p-1.5 rounded-lg border transition-colors ${
                            log.isPublished
                              ? "bg-amber-500/10 border-amber-500/20 text-amber-500 hover:bg-amber-500/20"
                              : "bg-emerald-500/10 border-emerald-500/20 text-emerald-500 hover:bg-emerald-500/20"
                          }`}
                          title={log.isPublished ? "De-publish to Draft" : "Publish live"}
                        >
                          {log.isPublished ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                        <button
                          onClick={() => handleOpenEditModal(log)}
                          className="p-1.5 rounded-lg border border-border bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                          title="Edit update"
                        >
                          <Edit className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteLog(log.$id)}
                          className="p-1.5 rounded-lg border border-red-500/20 bg-red-500/10 hover:bg-red-500/20 text-red-500 hover:text-red-400 transition-colors"
                          title="Delete update"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Editor Overlay Modal */}
      {showEditorModal && createPortal(
        <div
          style={{ position: 'fixed', inset: 0, top: 0, left: 0, width: '100vw', height: '100vh', zIndex: 9999 }}
          className="bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveLog}
            className="bg-card border border-border rounded-3xl max-w-2xl w-full p-6 md:p-8 space-y-6 shadow-2xl relative flex flex-col"
            style={{ maxHeight: '90vh' }}
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setShowEditorModal(false)}
              className="absolute top-5 right-5 p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-all"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Modal Header */}
            <div>
              <h2 className="text-xl font-heading font-black tracking-tight flex items-center gap-2">
                <Megaphone className="h-5 w-5 text-primary" />
                {editingLog ? "Edit Changelog Entry" : "Create Changelog Entry"}
              </h2>
              <p className="text-muted-foreground text-xs mt-0.5">
                {editingLog ? "Modify this platform update log entry." : "Create and format a new platform update log entry."}
              </p>
            </div>

            {/* Scrollable content container */}
            <div className="flex-1 overflow-y-auto space-y-4 pr-1 no-scrollbar">
              {/* Title & Version fields */}
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="log-title" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Title *</Label>
                  <Input
                    id="log-title"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="e.g. Added Real-time Lyrics Translation"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="log-version" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Version</Label>
                  <Input
                    id="log-version"
                    value={formVersion}
                    onChange={(e) => setFormVersion(e.target.value)}
                    placeholder="e.g. 1.2.0"
                  />
                </div>
              </div>

              {/* Tags checkboxes */}
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block">Category Tags</Label>
                <div className="flex flex-wrap gap-2 pt-1">
                  {Object.keys(TAG_LABELS).map(tag => {
                    const isSelected = formTags.includes(tag);
                    return (
                      <button
                        type="button"
                        key={tag}
                        onClick={() => handleToggleTag(tag)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 ${
                          isSelected
                            ? "bg-primary/10 border-primary text-primary shadow-[0_0_15px_rgba(225,29,72,0.1)]"
                            : "bg-muted/40 border-border text-muted-foreground hover:text-foreground hover:bg-muted"
                        }`}
                      >
                        {isSelected && <Check className="h-3.5 w-3.5" />}
                        <span>{TAG_LABELS[tag]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tiptap rich-text editor */}
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Changelog Description *</Label>
                <div className="border border-border/80 rounded-xl overflow-hidden shadow-inner bg-background">
                  <EditorMenuBar editor={editor} />
                  <EditorContent editor={editor} />
                </div>
              </div>

              {/* Publish & Pinned status toggles */}
              <div className="flex flex-wrap gap-6 pt-2 bg-muted/20 border border-border/40 p-4 rounded-xl">
                <label className="flex items-center gap-2.5 cursor-pointer select-none group">
                  <input
                    type="checkbox"
                    checked={formIsPublished}
                    onChange={(e) => setFormIsPublished(e.target.checked)}
                    className="w-4 h-4 rounded border-border text-primary focus:ring-primary bg-background focus:ring-offset-background"
                  />
                  <div className="text-left">
                    <p className="text-xs font-bold group-hover:text-foreground transition-colors">Publish Live</p>
                    <p className="text-[10px] text-muted-foreground">Make this update instantly visible to the public.</p>
                  </div>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer select-none group">
                  <input
                    type="checkbox"
                    checked={formPinned}
                    onChange={(e) => setFormPinned(e.target.checked)}
                    className="w-4 h-4 rounded border-border text-primary focus:ring-primary bg-background focus:ring-offset-background"
                  />
                  <div className="text-left">
                    <p className="text-xs font-bold group-hover:text-foreground transition-colors">Pin Announcement</p>
                    <p className="text-[10px] text-muted-foreground">Float this changelog entry to the top of the feed.</p>
                  </div>
                </label>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex justify-end gap-3 pt-4 border-t border-border/60">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowEditorModal(false)}
                disabled={saving}
                className="font-bold border-border"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="font-bold min-w-[100px]"
              >
                {saving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...
                  </>
                ) : (
                  "Save Entry"
                )}
              </Button>
            </div>
          </form>
        </div>,
        document.body
      )}
    </div>
  );
}

export default AdminUpdates;
