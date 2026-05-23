import { useState, useCallback, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { databases, ID } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey, clearCache, setCache } from "@/lib/queryCache";
import { useAuthStore } from "@/store/useAuthStore";
import { useToast } from "@/context/ToastContext";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Heart, Upload, X, Search, Palette, Loader2,
  ZoomIn, ChevronLeft, ChevronRight, Tag, ImageIcon,
  FolderOpen, User, Grid, Sparkles, AlertCircle, Edit,
  Download, Share2
} from "lucide-react";

const DB  = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const ART = "artworks";
const LIKES = "artwork_likes";
const UPLOAD_URL = import.meta.env.VITE_WORKER_UPLOAD_URL;

/* ─── Helper Actions ──────────────────────────────────────────── */
const handleDownloadImage = async (imageUrl, title, showToastSuccess) => {
  try {
    const response = await fetch(imageUrl);
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${title.replace(/\s+/g, "_")}_HailBantai.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
    if (showToastSuccess) showToastSuccess("Saved image to device gallery!");
  } catch (err) {
    window.open(imageUrl, "_blank");
  }
};

const handleShareArtwork = async (art, showToastSuccess, showToastError) => {
  const shareUrl = `${window.location.origin}/gallery?search=${encodeURIComponent(art.title)}`;
  const shareData = {
    title: `BKP Fan Art - ${art.title}`,
    text: `Check out this amazing fan art "${art.title}" by @${art.username} on HailBantai! 🔥`,
    url: shareUrl,
  };

  if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
    try {
      await navigator.share(shareData);
      showToastSuccess("Shared successfully!");
      return;
    } catch (err) {
      if (err.name !== "AbortError") {
        showToastError("Failed to share.");
      }
    }
  }

  try {
    await navigator.clipboard.writeText(shareUrl);
    showToastSuccess("Gallery link copied to clipboard!");
  } catch (err) {
    showToastError("Could not copy link.");
  }
};

/* ─── Lightbox ────────────────────────────────────────────────── */
function Lightbox({ items, initialIdx, onClose, onEditClick, currentUserId, isAdmin, onLike, likedIds, isLiking }) {
  const [idx, setIdx] = useState(initialIdx);
  const art = items[idx];
  const { showSuccess, showError } = useToast();

  const prev = () => setIdx(i => Math.max(0, i - 1));
  const next = () => setIdx(i => Math.min(items.length - 1, i + 1));

  const canEdit = currentUserId && (currentUserId === art.user_id || isAdmin);
  const isLiked = likedIds.has(art.$id);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[9998] bg-black/95 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      {/* Close */}
      <button
        className="absolute top-4 right-4 text-white/70 hover:text-white bg-white/10 rounded-full p-2 z-10"
        onClick={onClose}
      >
        <X className="h-6 w-6" />
      </button>

      {/* Prev */}
      {idx > 0 && (
        <button
          className="absolute left-4 top-1/2 -translate-y-1/2 text-white/70 hover:text-white bg-white/10 rounded-full p-3 z-10"
          onClick={e => { e.stopPropagation(); prev(); }}
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
      )}

      {/* Image */}
      <motion.div
        key={idx}
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.2 }}
        className="max-w-4xl max-h-[85vh] flex flex-col items-center gap-4"
        onClick={e => e.stopPropagation()}
      >
        <img
          src={art.image_url}
          alt={art.title}
          className="max-h-[60vh] max-w-full object-contain rounded-xl shadow-2xl bg-muted"
        />
        
        {/* Info & Action Controls */}
        <div className="text-center text-white space-y-2 flex flex-col items-center w-full max-w-lg">
          <div className="flex items-center gap-2">
            <p className="font-heading font-bold text-lg">{art.title}</p>
            {canEdit && (
              <button
                onClick={() => { onEditClick(art); onClose(); }}
                className="p-1 bg-white/10 hover:bg-white/20 rounded text-primary transition-colors"
                title="Edit Artwork Details"
              >
                <Edit className="h-4 w-4" />
              </button>
            )}
          </div>
          
          <p className="text-white/60 text-sm">
            by <Link to={`/profile/${art.username}`} className="hover:text-primary transition-colors underline">@{art.username}</Link>
          </p>

          {art.artist_credit && (
            <p className="text-primary text-xs font-black">Creator Credit: {art.artist_credit}</p>
          )}

          {art.description && <p className="text-white/70 text-sm max-w-md italic mt-1">"{art.description}"</p>}

          {/* Dynamic Lightbox Buttons */}
          <div className="flex items-center justify-center gap-3 pt-2 mt-1">
            {/* Heart */}
            <button
              onClick={() => onLike(art)}
              disabled={isLiking}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border transition-all ${
                isLiked
                  ? "bg-red-500/20 border-red-500/40 text-red-500"
                  : "bg-white/10 border-white/10 text-white/80 hover:bg-white/20 hover:text-white"
              }`}
            >
              <Heart className={`h-4 w-4 ${isLiked ? "fill-red-500" : ""}`} />
              <span>{art.like_count ?? 0}</span>
            </button>

            {/* Save/Download */}
            <button
              onClick={() => handleDownloadImage(art.image_url, art.title, showSuccess)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-white/10 border border-white/10 text-white/80 hover:bg-white/20 hover:text-white transition-all"
              title="Save Image to Gallery"
            >
              <Download className="h-4 w-4" />
              <span>Save</span>
            </button>

            {/* Share */}
            <button
              onClick={() => handleShareArtwork(art, showSuccess, showError)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-white/10 border border-white/10 text-white/80 hover:bg-white/20 hover:text-white transition-all"
              title="Share Artwork"
            >
              <Share2 className="h-4 w-4" />
              <span>Share</span>
            </button>
          </div>
        </div>
      </motion.div>

      {/* Next */}
      {idx < items.length - 1 && (
        <button
          className="absolute right-4 top-1/2 -translate-y-1/2 text-white/70 hover:text-white bg-white/10 rounded-full p-3 z-10"
          onClick={e => { e.stopPropagation(); next(); }}
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      )}
    </motion.div>
  );
}

/* ─── Submit Modal ────────────────────────────────────────────── */
function SubmitModal({ onClose, onSuccess }) {
  const { user, profile } = useAuthStore();
  const { showSuccess, showError } = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [artistCredit, setArtistCredit] = useState("");
  const [tags, setTags] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [preview, setPreview] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!UPLOAD_URL) { showError("Upload URL not configured."); return; }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(UPLOAD_URL, { method: "POST", body: fd });
      const data = await res.json();
      if (data.secure_url) {
        setImageUrl(data.secure_url);
        setPreview(data.secure_url);
        showSuccess("Image uploaded!");
      } else throw new Error("No URL returned");
    } catch (err) {
      showError("Upload failed: " + err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) { showError("Please sign in first."); return; }
    if (!title.trim()) { showError("Title is required."); return; }
    if (!imageUrl) { showError("Please upload an image first."); return; }
    if (!artistCredit.trim()) { showError("Artist credit/handle is required to verify authenticity."); return; }

    setSaving(true);
    try {
      const tagsArr = tags.split(",").map(t => t.trim()).filter(Boolean);
      await databases.createDocument(DB, ART, ID.unique(), {
        user_id:       user.$id,
        username:      profile?.username || user.name,
        avatar_url:    profile?.avatar_url || "",
        title:         title.trim(),
        description:   description.trim(),
        image_url:     imageUrl,
        tags:          tagsArr,
        status:        "pending",
        like_count:    0,
        artist_credit: artistCredit.trim(),
        is_edited:     false,
        created_at:    new Date().toISOString(),
      });
      showSuccess("Artwork submitted! It'll appear after admin review.");
      clearCache("gallery");
      onSuccess();
      onClose();
    } catch (err) {
      showError("Submit failed: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[9997] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.92, opacity: 0 }}
        className="bg-card border border-border rounded-2xl w-full max-w-lg p-6 shadow-2xl my-8"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-5">
          <h2 className="text-xl font-heading font-bold flex items-center gap-2">
            <Palette className="h-5 w-5 text-primary animate-pulse" /> Submit Your Artwork
          </h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Image upload */}
          <div className="space-y-2">
            <Label>Artwork Image *</Label>
            <div className="relative">
              {preview ? (
                <div className="relative rounded-xl overflow-hidden border border-border h-48 bg-muted">
                  <img src={preview} alt="Preview" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => { setImageUrl(""); setPreview(""); }}
                    className="absolute top-2 right-2 p-1 bg-black/60 rounded-full text-white hover:bg-black/80"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <label className={`flex flex-col items-center justify-center h-48 border-2 border-dashed border-border rounded-xl cursor-pointer hover:border-primary/50 transition-colors ${uploading ? "opacity-60 pointer-events-none" : ""}`}>
                  <input type="file" className="hidden" accept="image/*" onChange={handleUpload} disabled={uploading} />
                  {uploading ? (
                    <><Loader2 className="h-8 w-8 animate-spin text-primary mb-2" /><p className="text-sm text-muted-foreground">Uploading...</p></>
                  ) : (
                    <><Upload className="h-8 w-8 text-muted-foreground/50 mb-2" /><p className="text-sm text-muted-foreground">Click to upload your artwork</p><p className="text-xs text-muted-foreground/60 mt-1">PNG, JPG, WEBP — max 10MB</p></>
                  )}
                </label>
              )}
            </div>
          </div>

          {/* Title */}
          <div className="space-y-2">
            <Label htmlFor="art-title">Title *</Label>
            <Input
              id="art-title"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="e.g. Emiway x Street Art"
              required
            />
          </div>

          {/* Creator Credit */}
          <div className="space-y-2">
            <Label htmlFor="art-credit" className="flex items-center gap-1.5 text-primary">
              <Sparkles className="h-3.5 w-3.5" /> Creator Credit / Insta Handle *
            </Label>
            <Input
              id="art-credit"
              value={artistCredit}
              onChange={e => setArtistCredit(e.target.value)}
              placeholder="e.g. @emiway_fan_page or Artist Name"
              required
            />
            <p className="text-[10px] text-muted-foreground">To verify authenticity, provide a social handle or name credited for this OC art.</p>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="art-desc">Description (optional)</Label>
            <textarea
              id="art-desc"
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="flex min-h-[60px] w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary placeholder:text-muted-foreground"
              placeholder="Tell us about this artwork..."
              maxLength={500}
            />
          </div>

          {/* Tags */}
          <div className="space-y-2">
            <Label htmlFor="art-tags" className="flex items-center gap-1.5"><Tag className="h-3.5 w-3.5" /> Tags (comma-separated)</Label>
            <Input
              id="art-tags"
              value={tags}
              onChange={e => setTags(e.target.value)}
              placeholder="fanart, digital, rap"
            />
          </div>

          <Button type="submit" className="w-full font-bold" disabled={saving || uploading}>
            {saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting...</> : "Submit Artwork"}
          </Button>
          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground justify-center">
            <AlertCircle className="h-3 w-3 text-amber-500 shrink-0" />
            <span>Artworks undergo moderation before going live on the gallery.</span>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

/* ─── Edit Modal ──────────────────────────────────────────────── */
function EditModal({ art, onClose, onSuccess }) {
  const { showSuccess, showError } = useToast();
  const [title, setTitle] = useState(art.title || "");
  const [description, setDescription] = useState(art.description || "");
  const [artistCredit, setArtistCredit] = useState(art.artist_credit || "");
  const [tags, setTags] = useState(art.tags?.join(", ") || "");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) { showError("Title is required."); return; }
    if (!artistCredit.trim()) { showError("Artist credit/handle is required."); return; }

    setSaving(true);
    try {
      const tagsArr = tags.split(",").map(t => t.trim()).filter(Boolean);
      await databases.updateDocument(DB, ART, art.$id, {
        title:         title.trim(),
        description:   description.trim(),
        artist_credit: artistCredit.trim(),
        tags:          tagsArr,
        status:        "pending", // Send back for review
        is_edited:     true,      // Mark as edited
      });
      showSuccess("Artwork details updated! It has been sent back for moderation review.");
      clearCache("gallery");
      clearCache("admin");
      onSuccess(art.$id);
      onClose();
    } catch (err) {
      showError("Update failed: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[9997] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.92, opacity: 0 }}
        className="bg-card border border-border rounded-2xl w-full max-w-lg p-6 shadow-2xl my-8"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-5">
          <h2 className="text-xl font-heading font-bold flex items-center gap-2 text-primary">
            <Edit className="h-5 w-5" /> Edit Artwork Details
          </h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="edit-title">Title *</Label>
            <Input
              id="edit-title"
              value={title}
              onChange={e => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-credit">Creator Credit / Handle *</Label>
            <Input
              id="edit-credit"
              value={artistCredit}
              onChange={e => setArtistCredit(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-desc">Description</Label>
            <textarea
              id="edit-desc"
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="flex min-h-[80px] w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              maxLength={500}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-tags">Tags (comma-separated)</Label>
            <Input
              id="edit-tags"
              value={tags}
              onChange={e => setTags(e.target.value)}
            />
          </div>

          <div className="bg-amber-500/10 border border-amber-500/30 p-3 rounded-xl flex items-start gap-2.5">
            <AlertCircle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
            <p className="text-xs text-muted-foreground leading-snug">
              <strong>Please Note:</strong> Editing this artwork will revert its status back to <strong>Pending Review</strong>. It will be hidden from the gallery until approved by administrators.
            </p>
          </div>

          <Button type="submit" className="w-full font-bold" disabled={saving}>
            {saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</> : "Save changes & Submit for Review"}
          </Button>
        </form>
      </motion.div>
    </motion.div>
  );
}

/* ─── ArtworkCard ─────────────────────────────────────────────── */
function ArtworkCard({ art, onOpen, onEditClick, likedIds, onLike, isLiking, currentUserId, isAdmin }) {
  const isLiked = likedIds.has(art.$id);
  const canEdit = currentUserId && (currentUserId === art.user_id || isAdmin);
  const { showSuccess, showError } = useToast();

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="group relative rounded-2xl overflow-hidden border border-border bg-card hover:border-primary/40 hover:shadow-xl hover:shadow-primary/5 transition-all duration-300 flex flex-col justify-between"
    >
      {/* Image */}
      <div
        className="relative overflow-hidden cursor-zoom-in"
        style={{ paddingBottom: "85%" }}
        onClick={() => onOpen(art)}
      >
        <img
          src={art.image_url}
          alt={art.title}
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 bg-muted"
        />
        {/* Card Overlay Triggers */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3 justify-between z-10">
          <div className="flex gap-1.5">
            {canEdit && (
              <button
                onClick={(e) => { e.stopPropagation(); onEditClick(art); }}
                className="p-1.5 bg-black/60 hover:bg-black/80 rounded-lg text-primary hover:text-primary/80 transition-all border border-primary/20 flex items-center justify-center"
                title="Edit Artwork"
              >
                <Edit className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              onClick={(e) => { e.stopPropagation(); handleDownloadImage(art.image_url, art.title, showSuccess); }}
              className="p-1.5 bg-black/60 hover:bg-black/80 rounded-lg text-white hover:text-primary transition-all border border-border/20 flex items-center justify-center"
              title="Save Image to Gallery"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); handleShareArtwork(art, showSuccess, showError); }}
              className="p-1.5 bg-black/60 hover:bg-black/80 rounded-lg text-white hover:text-primary transition-all border border-border/20 flex items-center justify-center"
              title="Share Link"
            >
              <Share2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <ZoomIn className="h-5 w-5 text-white ml-auto" />
        </div>
      </div>

      {/* Info */}
      <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
        <div className="space-y-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-bold text-sm truncate" title={art.title}>{art.title}</h3>
            <button
              onClick={(e) => { e.stopPropagation(); onLike(art); }}
              disabled={isLiking}
              className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-bold border transition-all shrink-0 ${
                isLiked
                  ? "bg-red-500/10 border-red-500/30 text-red-500"
                  : "bg-muted border-border text-muted-foreground hover:border-red-500/30 hover:text-red-500"
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${isLiked ? "fill-red-500" : ""}`} />
              {art.like_count ?? 0}
            </button>
          </div>
          <div className="flex flex-col gap-0.5">
            <Link 
              to={`/profile/${art.username}`} 
              className="text-xs text-muted-foreground hover:text-primary transition-colors truncate font-medium self-start"
            >
              @{art.username}
            </Link>
            {art.artist_credit && (
              <span className="text-[10px] text-primary/80 font-black tracking-wide truncate">
                OC Credit: {art.artist_credit}
              </span>
            )}
          </div>
        </div>

        {art.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {art.tags.slice(0, 3).map(t => (
              <span key={t} className="text-[9px] px-2 py-0.5 bg-muted border border-border rounded-full text-muted-foreground font-medium">
                {t}
              </span>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

/* ─── Main Page ───────────────────────────────────────────────── */
export function ArtworkGallery() {
  const { user, profile } = useAuthStore();
  const navigate = useNavigate();
  const [showSubmit, setShowSubmit] = useState(false);
  const [editingArtwork, setEditingArtwork] = useState(null);
  const [lightboxIdx, setLightboxIdx] = useState(null);
  const [search, setSearch] = useState("");
  const [activeTag, setActiveTag] = useState("All");
  
  // Folder layout state
  const [viewMode, setViewMode] = useState("art"); // 'art' or 'artists'
  const [selectedArtist, setSelectedArtist] = useState(null); // username string or null

  const [likedIds, setLikedIds] = useState(new Set());
  const [likingId, setLikingId] = useState(null);
  const { showSuccess, showError } = useToast();

  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin" || profile?.role === "moderator";

  // Fetch approved artworks (cached 5 min)
  const { data: artworksRaw, loading, refetch, setData } = useQuery(
    cacheKey("gallery", "artworks"),
    async () => {
      const res = await databases.listDocuments(DB, ART, [
        Query.equal("status", "approved"),
        Query.orderDesc("$createdAt"),
        Query.limit(100),
      ]);
      return res.documents;
    },
    { ttl: 5 * 60 * 1000 }
  );
  const artworks = artworksRaw ?? [];

  // Reset likedIds on logout
  useEffect(() => {
    if (!user) {
      setLikedIds(new Set());
    }
  }, [user]);

  // Fetch which artworks the current user has liked (skip if not logged in)
  useQuery(
    cacheKey("gallery", "likes", user?.$id || "anon"),
    async () => {
      if (!user) return [];
      const res = await databases.listDocuments(DB, LIKES, [
        Query.equal("user_id", user.$id),
        Query.limit(200),
      ]);
      setLikedIds(new Set(res.documents.map(d => d.artwork_id)));
      return res.documents;
    },
    { ttl: 5 * 60 * 1000, enabled: !!user }
  );

  // Group artworks by artist to generate Album/Folder structure
  const artistFolders = Object.values(
    artworks.reduce((acc, art) => {
      if (!acc[art.username]) {
        acc[art.username] = {
          username: art.username,
          avatar_url: art.avatar_url,
          artworksCount: 0,
          artworksList: [],
          latestCover: art.image_url
        };
      }
      acc[art.username].artworksCount += 1;
      acc[art.username].artworksList.push(art);
      return acc;
    }, {})
  ).sort((a, b) => b.artworksCount - a.artworksCount);

  // Filter artworks: matches search, tag filter, and selected artist folder (if active)
  const filtered = artworks.filter(a => {
    const matchSearch = !search || a.title?.toLowerCase().includes(search.toLowerCase()) || a.username?.toLowerCase().includes(search.toLowerCase()) || a.artist_credit?.toLowerCase().includes(search.toLowerCase());
    const matchTag = activeTag === "All" || (a.tags ?? []).includes(activeTag);
    const matchArtist = !selectedArtist || a.username === selectedArtist;
    return matchSearch && matchTag && matchArtist;
  });

  // Derive tag list from current pool of artworks
  const activeArtworksPool = selectedArtist 
    ? artworks.filter(a => a.username === selectedArtist)
    : artworks;
  const allTags = ["All", ...Array.from(new Set(activeArtworksPool.flatMap(a => a.tags ?? [])))];

  const handleOpen = useCallback((art) => {
    const idx = filtered.findIndex(a => a.$id === art.$id);
    setLightboxIdx(idx >= 0 ? idx : 0);
  }, [filtered]);

  const handleLike = async (art) => {
    if (!user) { navigate("/login"); return; }
    if (likingId) return;

    const isLiked = likedIds.has(art.$id);
    setLikingId(art.$id);

    // 1. Optimistic Liked IDs state
    setLikedIds(prev => {
      const next = new Set(prev);
      isLiked ? next.delete(art.$id) : next.add(art.$id);
      return next;
    });

    // 2. Optimistic local state update (setData)
    const newCount = isLiked ? Math.max(0, (art.like_count ?? 0) - 1) : (art.like_count ?? 0) + 1;
    const updatedArt = { ...art, like_count: newCount };
    const cacheHit = artworksRaw ?? [];
    const updatedList = cacheHit.map(a => a.$id === art.$id ? updatedArt : a);
    
    // Inject directly into client-side query cache map and hook state instantly
    setCache(cacheKey("gallery", "artworks"), updatedList, 5 * 60 * 1000);
    setData(updatedList);

    try {
      if (isLiked) {
        const existing = await databases.listDocuments(DB, LIKES, [
          Query.equal("artwork_id", art.$id),
          Query.equal("user_id", user.$id),
          Query.limit(1),
        ]);
        if (existing.documents.length > 0) {
          await databases.deleteDocument(DB, LIKES, existing.documents[0].$id);
        }
        await databases.updateDocument(DB, ART, art.$id, { like_count: Math.max(0, (art.like_count ?? 0) - 1) });
      } else {
        await databases.createDocument(DB, LIKES, ID.unique(), {
          artwork_id: art.$id,
          user_id: user.$id,
        });
        await databases.updateDocument(DB, ART, art.$id, { like_count: (art.like_count ?? 0) + 1 });
      }
      clearCache("gallery");
    } catch (err) {
      // Rollback cache and Liked IDs on error
      setLikedIds(prev => {
        const next = new Set(prev);
        isLiked ? next.add(art.$id) : next.delete(art.$id);
        return next;
      });
      const rollbackArt = { ...art, like_count: art.like_count ?? 0 };
      const rolledBackList = cacheHit.map(a => a.$id === art.$id ? rollbackArt : a);
      setCache(cacheKey("gallery", "artworks"), rolledBackList, 5 * 60 * 1000);
      setData(rolledBackList);
      showError("Could not update like.");
    } finally {
      setLikingId(null);
    }
  };

  // Callback when artwork edit completes successfully
  const handleEditSuccess = (artworkId) => {
    // Remove the edited artwork from the local approved list instantly since its status went back to 'pending'
    const updatedList = artworks.filter(a => a.$id !== artworkId);
    setCache(cacheKey("gallery", "artworks"), updatedList, 5 * 60 * 1000);
    setData(updatedList);
  };

  return (
    <div className="container mx-auto px-6 py-12 min-h-screen flex flex-col justify-between">
      <div>
        {/* Header */}
        <div className="flex flex-col md:flex-row items-start md:items-end justify-between mb-10 gap-6">
          <div>
            <h1 className="text-4xl md:text-5xl font-black font-heading mb-3 flex items-center gap-3">
              <Palette className="h-10 w-10 text-primary animate-pulse" /> Fan Artwork Gallery
            </h1>
            <p className="text-muted-foreground text-lg max-w-xl">
              Community-made art celebrating Emiway Bantai — original designs and organic creator credits.
            </p>
          </div>
          <Button
            onClick={() => user ? setShowSubmit(true) : navigate("/login")}
            className="shrink-0 shadow-lg shadow-primary/20 font-bold"
            size="lg"
          >
            <Upload className="mr-2 h-4 w-4" />
            Submit Artwork
          </Button>
        </div>

        {/* View Mode Toggle & Search */}
        <div className="flex flex-col md:flex-row gap-5 items-stretch md:items-center justify-between mb-8">
          {/* Toggle */}
          <div className="flex bg-card border border-border p-1 rounded-xl shrink-0 self-start">
            <button
              onClick={() => { setViewMode("art"); setSelectedArtist(null); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors ${
                viewMode === "art" && !selectedArtist
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Grid className="h-4 w-4" /> All Artworks
            </button>
            <button
              onClick={() => { setViewMode("artists"); setSelectedArtist(null); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors ${
                viewMode === "artists" || selectedArtist
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <FolderOpen className="h-4 w-4" /> Artist Folders ({artistFolders.length})
            </button>
          </div>

          {/* Search bar */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-10 bg-card border-border"
              placeholder="Search art, tags, or creator handle..."
            />
          </div>
        </div>

        {/* Back Button if inside selected artist folder */}
        {selectedArtist && (
          <div className="flex items-center gap-3 mb-6">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedArtist(null)}
              className="border-border text-muted-foreground hover:text-foreground"
            >
              ← Back to folders
            </Button>
            <h2 className="text-xl font-bold font-heading">
              Collection of <span className="text-primary">@{selectedArtist}</span>
            </h2>
          </div>
        )}

        {/* Tag pills */}
        {allTags.length > 1 && (
          <div className="flex gap-2 flex-wrap mb-8">
            {allTags.map(tag => (
              <button
                key={tag}
                onClick={() => setActiveTag(tag)}
                className={`px-4 py-1.5 rounded-full text-[11px] font-black border uppercase tracking-wider transition-colors ${
                  activeTag === tag
                    ? "bg-primary text-primary-foreground border-primary"
                    : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-primary"
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        )}

        {/* Grid renders either Folders or Artworks */}
        {loading ? (
          <div className="flex justify-center items-center py-32">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (viewMode === "artists" && !selectedArtist) ? (
          /* Folders View Mode */
          artistFolders.length === 0 ? (
            <div className="py-24 text-center space-y-4">
              <div className="w-20 h-20 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto">
                <FolderOpen className="h-10 w-10 text-primary/60" />
              </div>
              <h2 className="text-2xl font-heading font-bold">No Artist Folders Yet</h2>
              <p className="text-muted-foreground text-sm max-w-sm mx-auto">
                Once artworks are submitted and approved, they'll automatically organize into dedicated artist portfolios!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
              {artistFolders.map(folder => (
                <motion.div
                  key={folder.username}
                  whileHover={{ scale: 1.02 }}
                  onClick={() => { setSelectedArtist(folder.username); }}
                  className="cursor-pointer group bg-card border border-border rounded-2xl p-4 flex flex-col justify-between hover:border-primary/30 transition-all shadow-md relative overflow-hidden"
                >
                  {/* Glowing Folder design */}
                  <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full blur-2xl pointer-events-none group-hover:bg-primary/10 transition-colors" />
                  
                  <div>
                    {/* album/cover preview */}
                    <div className="relative aspect-video rounded-xl overflow-hidden border border-border/80 mb-4 bg-muted">
                      <img
                        src={folder.latestCover}
                        alt=""
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-2">
                        <FolderOpen className="h-6 w-6 text-primary drop-shadow" />
                      </div>
                    </div>

                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-6 h-6 rounded-full overflow-hidden border border-border shrink-0 bg-muted">
                        {folder.avatar_url ? (
                          <img src={folder.avatar_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <User className="h-full w-full text-muted-foreground p-0.5" />
                        )}
                      </div>
                      <span className="font-bold text-sm truncate group-hover:text-primary transition-colors">
                        @{folder.username}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-border/50 text-xs text-muted-foreground font-black flex items-center justify-between">
                    <span>FOLDER ALBUM</span>
                    <span className="bg-primary/10 border border-primary/20 text-primary px-2 py-0.5 rounded-full">
                      {folder.artworksCount} Arts
                    </span>
                  </div>
                </motion.div>
              ))}
            </div>
          )
        ) : (
          /* Normal Artworks View Mode (or inside a Folder) */
          filtered.length === 0 ? (
            <div className="py-24 text-center space-y-4">
              <div className="w-20 h-20 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto">
                <Palette className="h-10 w-10 text-primary/60" />
              </div>
              <h2 className="text-2xl font-heading font-bold">
                {artworks.length === 0 ? "No artworks yet" : "Nothing matches your criteria"}
              </h2>
              <p className="text-muted-foreground">
                {artworks.length === 0
                  ? "Be the first to submit authenticated fan art!"
                  : "Try a different search term or tag."}
              </p>
            </div>
          ) : (
            <motion.div
              layout
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5"
            >
              {filtered.map(art => (
                <ArtworkCard
                  key={art.$id}
                  art={art}
                  onOpen={handleOpen}
                  onEditClick={(item) => setEditingArtwork(item)}
                  likedIds={likedIds}
                  onLike={handleLike}
                  isLiking={likingId === art.$id}
                  currentUserId={user?.$id}
                  isAdmin={isAdmin}
                />
              ))}
            </motion.div>
          )
        )}
      </div>

      {/* Modals */}
      <AnimatePresence>
        {showSubmit && (
          <SubmitModal
            onClose={() => setShowSubmit(false)}
            onSuccess={() => { refetch(); }}
          />
        )}
        {editingArtwork && (
          <EditModal
            art={editingArtwork}
            onClose={() => setEditingArtwork(null)}
            onSuccess={handleEditSuccess}
          />
        )}
        {lightboxIdx !== null && filtered.length > 0 && (
          <Lightbox
            items={filtered}
            initialIdx={lightboxIdx}
            onClose={() => setLightboxIdx(null)}
            onEditClick={(item) => setEditingArtwork(item)}
            currentUserId={user?.$id}
            isAdmin={isAdmin}
            onLike={handleLike}
            likedIds={likedIds}
            isLiking={likingId !== null}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
