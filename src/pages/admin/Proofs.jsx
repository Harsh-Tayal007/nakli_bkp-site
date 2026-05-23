import { useState, useEffect } from "react";
import { databases, ID } from "@/lib/appwrite";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Plus, Search, Image as ImageIcon, Trash2,
  Loader2, Edit2, X, Hash,
} from "lucide-react";
import { useToast } from "@/context/ToastContext";
import { clearCache } from "@/lib/queryCache";

// lucide-react doesn't export Youtube - use inline SVG
function YoutubeIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M23.498 6.163a3.003 3.003 0 0 0-2.11-2.11C19.518 3.545 12 3.545 12 3.545s-7.518 0-9.388.508a3.003 3.003 0 0 0-2.11 2.11C0 8.033 0 12 0 12s0 3.967.502 5.837a3.003 3.003 0 0 0 2.11 2.11c1.87.508 9.388.508 9.388.508s7.518 0 9.388-.508a3.003 3.003 0 0 0 2.11-2.11C24 15.967 24 12 24 12s0-3.967-.502-5.837zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
    </svg>
  );
}

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLLECTION_ID = import.meta.env.VITE_APPWRITE_COLLECTION_PROOFS || "proofs";

function generateSlug(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .substring(0, 100);
}

const CATEGORIES = [
  { id: "general", label: "General" },
  { id: "achievement", label: "Achievement" },
  { id: "social_media", label: "Social Media" },
  { id: "charity", label: "Charity" },
  { id: "public_records", label: "Public Records" },
  { id: "controversy", label: "Controversy" },
  { id: "milestones", label: "Milestones" },
];

const EMPTY_FORM = {
  title: "", description: "", tags: "", youtubeIds: "", status: "published", category_id: "general",
};

export function Proofs() {
  const [proofs, setProofs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [editingProof, setEditingProof] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const { showSuccess, showError } = useToast();

  // Form state
  const [form, setForm] = useState(EMPTY_FORM);
  const [imageUrls, setImageUrls] = useState([]);

  /* ─── Fetch all proofs ─── */
  const fetchProofs = async () => {
    try {
      setLoading(true);
      const res = await databases.listDocuments(DATABASE_ID, COLLECTION_ID);
      setProofs(res.documents);
    } catch (err) {
      console.error("Failed to fetch proofs:", err);
      showError("Failed to load proofs: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchProofs();
  }, []);

  // (Removed showMessage definition)

  /* ─── Image upload via Cloudflare Worker ─── */
  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const workerUrl = import.meta.env.VITE_WORKER_UPLOAD_URL;
    if (!workerUrl) { alert("Cloudflare Worker URL is missing in .env"); return; }

    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch(workerUrl, { method: "POST", body: formData });
      const data = await res.json();
      if (data.secure_url) {
        setImageUrls(prev => [...prev, data.secure_url]);
        showSuccess("Image uploaded successfully!");
      } else {
        throw new Error("No URL returned from Cloudinary");
      }
    } catch (err) {
      console.error("Upload failed:", err);
      showError("Image upload failed: " + err.message);
    } finally {
      setUploading(false);
    }
  };

  /* ─── Open edit form ─── */
  const handleEdit = (proof) => {
    setEditingProof(proof);
    setForm({
      title: proof.title || "",
      description: proof.description || "",
      tags: Array.isArray(proof.tags) ? proof.tags.join(", ") : proof.tags || "",
      youtubeIds: Array.isArray(proof.youtube_ids) ? proof.youtube_ids.join(", ") : proof.youtube_ids || "",
      status: proof.status || "published",
      category_id: proof.category_id || "general",
    });
    setImageUrls(Array.isArray(proof.image_urls) ? proof.image_urls : []);
    setIsCreating(true);
  };

  const resetForm = () => {
    setIsCreating(false);
    setEditingProof(null);
    setForm(EMPTY_FORM);
    setImageUrls([]);
  };

  /* ─── Submit (create or update) ─── */
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) { showError("Title is required."); return; }

    const slug = generateSlug(form.title);
    const tagsArr = form.tags.split(",").map(t => t.trim()).filter(Boolean);
    const youtubeArr = form.youtubeIds.split(",").map(t => t.trim()).filter(Boolean);

    const payload = {
      title: form.title.trim(),
      slug,
      description: form.description.trim(),
      image_urls: imageUrls,
      youtube_ids: youtubeArr,
      tags: tagsArr,
      category_id: form.category_id || "general",
      status: form.status,
      is_featured: false,
      created_at: editingProof ? editingProof.created_at : new Date().toISOString(),
    };

    setSaving(true);
    try {
      if (editingProof) {
        const updated = await databases.updateDocument(DATABASE_ID, COLLECTION_ID, editingProof.$id, payload);
        setProofs(prev => prev.map(p => p.$id === updated.$id ? updated : p));
        showSuccess("Proof updated successfully!");
      } else {
        const created = await databases.createDocument(DATABASE_ID, COLLECTION_ID, ID.unique(), payload);
        setProofs(prev => [created, ...prev]);
        showSuccess("Proof published successfully!");
      }
      // Bust public-facing caches so Archive/Home re-fetch on next visit
      clearCache("archive");
      clearCache("home");
      clearCache("proof");
      resetForm();
    } catch (err) {
      console.error("Failed to save proof:", err);
      showError("Failed to save proof: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  /* ─── Delete ─── */
  const handleDelete = async (proof) => {
    if (!confirm(`Delete "${proof.title}"? This cannot be undone.`)) return;
    try {
      await databases.deleteDocument(DATABASE_ID, COLLECTION_ID, proof.$id);
      setProofs(prev => prev.filter(p => p.$id !== proof.$id));
      // Bust public caches
      clearCache("archive");
      clearCache("home");
      clearCache(`proof::${proof.$id}`);
      showSuccess("Proof deleted.");
    } catch (err) {
      console.error("Failed to delete proof:", err);
      showError("Failed to delete: " + err.message);
    }
  };

  const filteredProofs = proofs.filter(p =>
    p.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (Array.isArray(p.tags) && p.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase())))
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-heading mb-1">Manage Proofs</h1>
          <p className="text-sm text-muted-foreground">{proofs.length} proof{proofs.length !== 1 ? "s" : ""} in archive</p>
        </div>
        <Button onClick={() => { resetForm(); setIsCreating(true); }}>
          <Plus className="mr-2 h-4 w-4" /> Add Proof
        </Button>
      </div>



      {/* Create / Edit Form */}
      <AnimatePresence>
        {isCreating && (
          <motion.div
            key="form"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-card p-6 rounded-2xl border border-border shadow-sm overflow-hidden"
          >
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-xl font-heading">{editingProof ? "Edit Proof" : "Create New Proof"}</h2>
              <button onClick={resetForm} className="text-muted-foreground hover:text-foreground transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Title, Category & Status */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2 sm:col-span-1">
                  <Label htmlFor="proof-title">Title *</Label>
                  <Input
                    id="proof-title"
                    value={form.title}
                    onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                    placeholder="e.g. Global Twitter Trend #1"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="proof-category">Category</Label>
                  <select
                    id="proof-category"
                    value={form.category_id}
                    onChange={e => setForm(f => ({ ...f, category_id: e.target.value }))}
                    className="flex h-9 w-full rounded-md border border-border bg-background px-3 py-1 text-sm outline-none focus:ring-2 focus:ring-primary"
                  >
                    {CATEGORIES.map(c => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="proof-status">Status</Label>
                  <select
                    id="proof-status"
                    value={form.status}
                    onChange={e => setForm(f => ({ ...f, status: e.target.value }))}
                    className="flex h-9 w-full rounded-md border border-border bg-background px-3 py-1 text-sm outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="pending_review">Pending Review</option>
                  </select>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <Label htmlFor="proof-desc">Description</Label>
                <textarea
                  id="proof-desc"
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  className="flex min-h-[90px] w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary placeholder:text-muted-foreground"
                  placeholder="Details about this proof..."
                />
              </div>

              {/* Tags & YouTube IDs */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="proof-tags" className="flex items-center gap-1.5">
                    <Hash className="h-3.5 w-3.5" /> Tags (comma-separated)
                  </Label>
                  <Input
                    id="proof-tags"
                    value={form.tags}
                    onChange={e => setForm(f => ({ ...f, tags: e.target.value }))}
                    placeholder="achievement, milestone, social media"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="proof-yt" className="flex items-center gap-1.5">
                    <YoutubeIcon className="h-3.5 w-3.5 text-red-500" /> YouTube IDs (comma-separated)
                  </Label>
                  <Input
                    id="proof-yt"
                    value={form.youtubeIds}
                    onChange={e => setForm(f => ({ ...f, youtubeIds: e.target.value }))}
                    placeholder="dQw4w9WgXcQ, abc123..."
                  />
                </div>
              </div>

              {/* Image Upload */}
              <div className="space-y-3">
                <Label>Media (Cloudinary)</Label>
                <Button type="button" variant="outline" className="relative" disabled={uploading}>
                  <input
                    type="file"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    accept="image/*"
                    onChange={handleImageUpload}
                    disabled={uploading}
                  />
                  {uploading
                    ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Uploading...</>
                    : <><ImageIcon className="mr-2 h-4 w-4" /> Upload Image</>
                  }
                </Button>
                {imageUrls.length > 0 && (
                  <div className="flex gap-3 flex-wrap">
                    {imageUrls.map((url, i) => (
                      <div key={i} className="relative w-24 h-24 rounded-lg overflow-hidden border border-border group">
                        <img src={url} alt="" className="object-cover w-full h-full" />
                        <button
                          type="button"
                          onClick={() => setImageUrls(prev => prev.filter((_, idx) => idx !== i))}
                          className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <Button type="submit" className="w-full" disabled={saving || uploading}>
                {saving
                  ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{editingProof ? "Saving..." : "Publishing..."}</>
                  : editingProof ? "Save Changes" : "Publish Proof"
                }
              </Button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Proofs List */}
      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <div className="p-4 border-b border-border">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search proofs..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div className="p-12 flex justify-center">
            <Loader2 className="h-8 w-8 text-primary animate-spin" />
          </div>
        ) : filteredProofs.length === 0 ? (
          <div className="p-10 text-center text-muted-foreground">
            {searchQuery ? "No proofs match your search." : "No proofs yet. Create one to get started!"}
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filteredProofs.map(proof => (
              <div key={proof.$id} className="p-4 flex items-center justify-between gap-4 hover:bg-muted/30 transition-colors">
                <div className="flex items-center gap-4 min-w-0">
                  {proof.image_urls?.length > 0 ? (
                    <img src={proof.image_urls[0]} alt="" className="w-16 h-16 rounded-lg object-cover border border-border shrink-0" />
                  ) : (
                    <div className="w-16 h-16 rounded-lg bg-muted flex items-center justify-center border border-border shrink-0">
                      <ImageIcon className="h-6 w-6 text-muted-foreground" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="font-semibold truncate">{proof.title}</h3>
                    <p className="text-sm text-muted-foreground truncate max-w-sm">{proof.description}</p>
                    <div className="flex gap-1.5 flex-wrap mt-1">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${
                        proof.status === "published"
                          ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                          : proof.status === "draft"
                          ? "bg-amber-500/10 border-amber-500/20 text-amber-400"
                          : "bg-muted border-border text-muted-foreground"
                      }`}>
                        {proof.status}
                      </span>
                      {Array.isArray(proof.tags) && proof.tags.slice(0, 3).map(tag => (
                        <span key={tag} className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-muted border border-border text-muted-foreground">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <Button variant="outline" size="sm" onClick={() => handleEdit(proof)}>
                    <Edit2 className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="destructive" size="sm" onClick={() => handleDelete(proof)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
