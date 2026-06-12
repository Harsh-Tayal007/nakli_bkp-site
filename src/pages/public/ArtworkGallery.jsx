/**
 * ArtworkGallery — Redesigned
 * Fonts: Barlow Condensed (headings/labels) + DM Sans (body)
 * Logic fixes:
 *  - Lightbox index is stable (stored as art.$id, not filtered-array index)
 *  - viewMode collapsed into single `view` state: "all" | "folders" | "folder:{username}"
 *  - isLiking per-artwork, not global block
 *  - clearCache removed from optimistic path (only called after server success)
 *  - Folder search filters artist list
 *  - Tags shown only in artwork views
 *  - Modal inputs use consistent dark styling without shadcn Label/Input
 *  - Edit textarea properly styled with resize-none
 *  - AnimatePresence key fixes for modal stacking
 */

import { useState, useCallback, useEffect, useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import { databases, ID } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey, clearCache, setCache } from "@/lib/queryCache";
import { useAuthStore } from "@/store/useAuthStore";
import { useToast } from "@/context/ToastContext";
import { getSiteUrl } from "@/utils/url";
import { motion, AnimatePresence } from "framer-motion";
import {
  Upload, X, Search, Palette, Loader2,
  ZoomIn, ChevronLeft, ChevronRight, Tag, ImageIcon,
  FolderOpen, User, LayoutGrid, Sparkles, AlertCircle, Edit,
  Download, Share2, ArrowLeft, CheckCircle,
} from "lucide-react";
import { HeartFavorite } from "@/components/ui/heart-favorite-shadcnui";

const FONTS = `@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;600;700;800;900&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,300&display=swap');`;

const DB = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const ART = "artworks";
const LIKES = "artwork_likes";
const UPLOAD_URL = import.meta.env.VITE_WORKER_UPLOAD_URL;

/* ─── Helpers ────────────────────────────────────────────────── */
const downloadImage = async (imageUrl, title, onSuccess, onError) => {
  // On native Capacitor (Android/iOS), use the MediaStore-backed save flow.
  // On browser, fall back to anchor-download.
  if (Capacitor.isNativePlatform()) {
    const { saveImageToDevice } = await import("@/lib/saveMedia");
    const result = await saveImageToDevice(
      imageUrl,
      `${title.replace(/\s+/g, "_")}_BKP.jpg`
    );
    if (result.success) onSuccess?.(result.message || "Saved!");
    else onError?.(result.message || "Save failed.");
    return;
  }
  // Web browser path
  try {
    const res = await fetch(imageUrl);
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.replace(/\s+/g, "_")}_HailBantai.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    onSuccess?.("Saved to gallery");
  } catch {
    window.open(imageUrl, "_blank");
  }
};

const shareArtwork = async (art) => {
  const url = `${getSiteUrl()}/gallery?search=${encodeURIComponent(art.title)}`;
  window.dispatchEvent(new CustomEvent("trigger-share-modal", {
    detail: { url, title: art.title, type: "artwork" }
  }));
};

/* ─── Global CSS ─────────────────────────────────────────────── */
const GLOBAL_CSS = `
* { font-family: 'DM Sans', sans-serif; }

.gal-input {
  font-family: 'DM Sans', sans-serif;
  background: rgba(24,24,27,0.9);
  border: 1px solid rgba(63,63,70,0.7);
  border-radius: 8px;
  padding: 0 14px;
  height: 40px;
  font-size: 0.875rem;
  color: #e4e4e7;
  font-weight: 300;
  width: 100%;
  outline: none;
  transition: border-color 0.18s ease;
}
.gal-input::placeholder { color: #52525b; }
.gal-input:focus { border-color: rgba(225,29,72,0.45); }

.gal-textarea {
  font-family: 'DM Sans', sans-serif;
  background: rgba(24,24,27,0.9);
  border: 1px solid rgba(63,63,70,0.7);
  border-radius: 8px;
  padding: 10px 14px;
  font-size: 0.875rem;
  color: #e4e4e7;
  font-weight: 300;
  width: 100%;
  outline: none;
  resize: none;
  transition: border-color 0.18s ease;
  min-height: 80px;
}
.gal-textarea::placeholder { color: #52525b; }
.gal-textarea:focus { border-color: rgba(225,29,72,0.45); }

.gal-label {
  font-family: 'Barlow Condensed', sans-serif;
  font-weight: 700;
  font-size: 0.72rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #71717a;
  display: block;
  margin-bottom: 6px;
}
.gal-label.accent { color: #E11D48; }

.gal-submit-btn {
  font-family: 'Barlow Condensed', sans-serif;
  font-weight: 800;
  font-size: 0.8rem;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  width: 100%;
  padding: 12px;
  background: #E11D48;
  color: #fff;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  transition: opacity 0.18s ease, transform 0.15s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
.gal-submit-btn:hover:not(:disabled) { opacity: 0.88; }
.gal-submit-btn:active:not(:disabled) { transform: scale(0.98); }
.gal-submit-btn:disabled { opacity: 0.45; cursor: not-allowed; }

.gal-outline-btn {
  font-family: 'Barlow Condensed', sans-serif;
  font-weight: 700;
  font-size: 0.72rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  padding: 8px 16px;
  border: 1px solid rgba(63,63,70,0.8);
  border-radius: 8px;
  color: #71717a;
  background: transparent;
  cursor: pointer;
  transition: all 0.18s ease;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.gal-outline-btn:hover { border-color: rgba(225,29,72,0.4); color: #e4e4e7; }

.tag-pill {
  font-family: 'Barlow Condensed', sans-serif;
  font-weight: 700;
  font-size: 0.62rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  padding: 3px 10px;
  border-radius: 4px;
  border: 1px solid rgba(63,63,70,0.7);
  color: #52525b;
  background: rgba(24,24,27,0.7);
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}
.tag-pill:hover { border-color: rgba(225,29,72,0.35); color: #a1a1aa; }
.tag-pill.active { background: #E11D48; border-color: #E11D48; color: #fff; }

.view-tab {
  font-family: 'Barlow Condensed', sans-serif;
  font-weight: 700;
  font-size: 0.72rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  padding: 8px 14px;
  border-radius: 7px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  border: none;
  transition: all 0.18s ease;
  color: #52525b;
  background: transparent;
}
.view-tab:hover { color: #a1a1aa; background: rgba(63,63,70,0.4); }
.view-tab.active { background: #E11D48; color: #fff; }

.art-card {
  background: rgba(24,24,27,0.9);
  border: 1px solid rgba(63,63,70,0.65);
  border-radius: 12px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  transition: border-color 0.2s ease, transform 0.2s ease;
}
.art-card:hover { border-color: rgba(225,29,72,0.22); transform: translateY(-2px); }

/* Touch/Hover safety overlay for artwork cards */
.art-card-overlay {
  opacity: 0;
  transition: opacity 0.25s ease;
  pointer-events: none;
}
@media (hover: hover) {
  .art-card:hover .art-card-overlay {
    opacity: 1;
    pointer-events: auto;
  }
}
@media (hover: none), (pointer: coarse) {
  .art-card-overlay {
    display: none !important;
  }
}

.folder-card {
  background: rgba(24,24,27,0.9);
  border: 1px solid rgba(63,63,70,0.65);
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  transition: border-color 0.2s ease, transform 0.2s ease;
}
.folder-card:hover { border-color: rgba(225,29,72,0.25); transform: translateY(-2px); }
.folder-card:hover .folder-username { color: #E11D48; }

.modal-overlay {
  position: fixed; inset: 0;
  z-index: 9990;
  background: rgba(0,0,0,0.82);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  overflow-y: auto;
}
.modal-box {
  background: #111113;
  border: 1px solid rgba(63,63,70,0.8);
  border-radius: 16px;
  width: 100%;
  max-width: 480px;
  padding: 24px;
  margin: auto;
  position: relative;
}

.modal-title {
  font-family: 'Barlow Condensed', sans-serif;
  font-weight: 800;
  font-size: 1.3rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #e4e4e7;
}

.lightbox-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 9999px;
  font-family: 'Barlow Condensed', sans-serif;
  font-weight: 700;
  font-size: 0.72rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  border: 1px solid rgba(255,255,255,0.12);
  background: rgba(255,255,255,0.08);
  color: rgba(255,255,255,0.75);
  cursor: pointer;
  transition: all 0.18s ease;
}
.lightbox-btn:hover { background: rgba(255,255,255,0.16); color: #fff; }
.lightbox-btn.liked { background: rgba(239,68,68,0.15); border-color: rgba(239,68,68,0.35); color: #f87171; }

.scroll-hide { scrollbar-width: none; -ms-overflow-style: none; }
.scroll-hide::-webkit-scrollbar { display: none; }
`;

/* ─── Lightbox ────────────────────────────────────────────────── */
function Lightbox({ items, openId, onClose, onEditClick, currentUserId, isAdmin, onLike, likedIds, likingIds }) {
  const [id, setId] = useState(openId);
  const [saving, setSaving] = useState(false);
  const { showSuccess, showError } = useToast();

  // Sync if openId changes externally
  useEffect(() => { setId(openId); }, [openId]);

  const idx = items.findIndex(a => a.$id === id);
  const art = items[idx] ?? items[0];
  if (!art) return null;

  const hasPrev = idx > 0;
  const hasNext = idx < items.length - 1;
  const prev = () => hasPrev && setId(items[idx - 1].$id);
  const next = () => hasNext && setId(items[idx + 1].$id);
  const canEdit = currentUserId && (currentUserId === art.user_id || isAdmin);
  const isLiked = likedIds.has(art.$id);
  const isLiking = likingIds.has(art.$id);

  // Keyboard nav
  useEffect(() => {
    const handler = (e) => {
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [idx]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="modal-overlay"
      style={{ zIndex: 9998, paddingTop: "calc(24px + env(safe-area-inset-top, 0px))" }}
      onClick={onClose}
    >
      {/* Close */}
      <button
        className="absolute right-4 z-10 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/70 hover:text-white transition-all"
        style={{ top: "calc(16px + env(safe-area-inset-top, 0px))" }}
        onClick={onClose}
      >
        <X className="h-5 w-5" />
      </button>

      {/* Counter */}
      <div
        className="absolute left-1/2 -translate-x-1/2 z-10 font-display font-700 text-[11px] tracking-widest text-white/40 uppercase"
        style={{ top: "calc(16px + env(safe-area-inset-top, 0px))" }}
      >
        {idx + 1} / {items.length}
      </div>

      {/* Prev */}
      {hasPrev && (
        <button
          className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/70 hover:text-white transition-all"
          onClick={e => { e.stopPropagation(); prev(); }}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}

      {/* Content */}
      <motion.div
        key={art.$id}
        initial={{ scale: 0.93, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.18 }}
        className="flex flex-col items-center gap-5 max-w-3xl w-full mx-auto px-12"
        onClick={e => e.stopPropagation()}
      >
        {/* Image */}
        <img
          src={art.image_url}
          alt={art.title}
          className="max-h-[58vh] max-w-full object-contain rounded-xl shadow-2xl"
          style={{ background: "#18181b" }}
        />

        {/* Info */}
        <div className="text-center space-y-2 w-full max-w-md">
          <div className="flex items-center justify-center gap-2">
            <h3 className="font-display font-800 text-xl uppercase tracking-tight text-white">{art.title}</h3>
            {canEdit && (
              <button
                onClick={() => { onEditClick(art); onClose(); }}
                className="p-1.5 rounded bg-white/10 hover:bg-white/20 text-rose-400 transition-colors"
                title="Edit artwork"
              >
                <Edit className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <p className="font-body text-sm text-white/50 font-light">
            by{" "}
            <Link to={`/profile/${art.username}`} className="text-white/70 hover:text-rose-400 transition-colors underline underline-offset-2">
              @{art.username}
            </Link>
          </p>

          {art.artist_credit && (
            art.artist_credit_link ? (
              <a
                href={art.artist_credit_link}
                target="_blank"
                rel="noopener noreferrer"
                className="font-display font-700 text-[11px] uppercase tracking-wider text-rose-400 hover:text-rose-300 hover:underline block"
              >
                Creator: {art.artist_credit}
              </a>
            ) : (
              <p className="font-display font-700 text-[11px] uppercase tracking-wider text-rose-400">
                Creator: {art.artist_credit}
              </p>
            )
          )}

          {art.description && (
            <p className="font-body text-sm text-white/50 font-light italic leading-relaxed">"{art.description}"</p>
          )}

          {/* Action row */}
          <div className="flex items-center justify-center gap-2 pt-2">
            <HeartFavorite
              isLiked={isLiked}
              onClick={() => onLike(art)}
              disabled={isLiking}
              likeCount={art.like_count ?? 0}
              size="small"
              className=""
              buttonClassName={`lightbox-btn ${isLiked ? "liked" : ""}`}
              iconClassName={`h-3.5 w-3.5 transition-colors ${isLiked ? "fill-red-400 text-red-400" : "text-white/70"}`}
            />
            <button
              className={`lightbox-btn ${saving ? "opacity-60 cursor-not-allowed" : ""}`}
              disabled={saving}
              onClick={async () => {
                if (saving) return;
                setSaving(true);
                try {
                  await downloadImage(art.image_url, art.title, showSuccess, showError);
                } finally {
                  setSaving(false);
                }
              }}
            >
              {saving ? (
                <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving...</>
              ) : (
                <><Download className="h-3.5 w-3.5" /> Save</>
              )}
            </button>
            <button className="lightbox-btn" onClick={(e) => { e.stopPropagation(); shareArtwork(art); }}>
              <Share2 className="h-3.5 w-3.5" /> Share
            </button>
          </div>
        </div>
      </motion.div>

      {/* Next */}
      {hasNext && (
        <button
          className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/70 hover:text-white transition-all"
          onClick={e => { e.stopPropagation(); next(); }}
        >
          <ChevronRight className="h-5 w-5" />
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
  const [artistCreditLink, setArtistCreditLink] = useState("");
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
    if (!imageUrl) { showError("Please upload an image."); return; }
    if (!artistCredit.trim()) { showError("Creator credit is required."); return; }
    setSaving(true);
    try {
      await databases.createDocument(DB, ART, ID.unique(), {
        user_id: user.$id,
        username: profile?.username || user.name,
        avatar_url: profile?.avatar_url || "",
        title: title.trim(),
        description: description.trim(),
        image_url: imageUrl,
        tags: tags.split(",").map(t => t.trim()).filter(Boolean),
        status: "pending",
        like_count: 0,
        artist_credit: artistCredit.trim(),
        artist_credit_link: artistCreditLink.trim(),
        is_edited: false,
        created_at: new Date().toISOString(),
      });
      showSuccess("Artwork submitted! Goes live after review.");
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
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="modal-overlay" style={{ zIndex: 9997 }}
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.93, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.93, opacity: 0 }}
        className="modal-box" onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-rose-500/15 border border-rose-500/25 flex items-center justify-center">
              <Palette className="h-4 w-4 text-rose-400" />
            </div>
            <span className="modal-title">Submit Artwork</span>
          </div>
          <button onClick={onClose} className="text-zinc-600 hover:text-zinc-300 transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Image upload */}
          <div>
            <label className="gal-label">Artwork Image *</label>
            {preview ? (
              <div className="relative rounded-xl overflow-hidden border border-zinc-800 h-44 bg-zinc-900">
                <img src={preview} alt="Preview" className="w-full h-full object-cover" />
                <button type="button" onClick={() => { setImageUrl(""); setPreview(""); }}
                  className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/70 hover:bg-black flex items-center justify-center text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <label className={`flex flex-col items-center justify-center h-44 border-2 border-dashed border-zinc-800 rounded-xl cursor-pointer hover:border-rose-500/40 transition-colors ${uploading ? "opacity-60 pointer-events-none" : ""}`}>
                <input type="file" className="hidden" accept="image/*" onChange={handleUpload} disabled={uploading} />
                {uploading ? (
                  <><Loader2 className="h-7 w-7 animate-spin text-rose-500 mb-2" /><p className="font-body text-sm text-zinc-500 font-light">Uploading...</p></>
                ) : (
                  <>
                    <Upload className="h-7 w-7 text-zinc-700 mb-2" />
                    <p className="font-body text-sm text-zinc-500 font-light">Click to upload artwork</p>
                    <p className="font-body text-xs text-zinc-700 font-light mt-1">PNG, JPG, WEBP (max 10 MB)</p>
                  </>
                )}
              </label>
            )}
          </div>

          {/* Title */}
          <div>
            <label className="gal-label">Title *</label>
            <input className="gal-input" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Emiway x Street Art" required />
          </div>

          {/* Creator credit */}
          <div>
            <label className="gal-label accent flex items-center gap-1.5">
              <Sparkles className="h-3 w-3" /> Creator Credit / Handle *
            </label>
            <input className="gal-input" value={artistCredit} onChange={e => setArtistCredit(e.target.value)} placeholder="@emiway_fan_page or Artist Name" required />
            <p className="font-body text-[10px] text-zinc-600 font-light mt-1.5">Required to verify authenticity of original art.</p>
          </div>

          {/* Creator Profile Link */}
          <div>
            <label className="gal-label flex items-center gap-1.5">
              Creator Profile Link / URL (optional)
            </label>
            <input className="gal-input" value={artistCreditLink} onChange={e => setArtistCreditLink(e.target.value)} placeholder="e.g. https://instagram.com/artist_username" />
            <p className="font-body text-[10px] text-zinc-600 font-light mt-1.5">Redirect URL for when users click the creator credit.</p>
          </div>

          {/* Description */}
          <div>
            <label className="gal-label">Description</label>
            <textarea className="gal-textarea" value={description} onChange={e => setDescription(e.target.value)} placeholder="Tell us about this artwork..." maxLength={500} />
          </div>

          {/* Tags */}
          <div>
            <label className="gal-label flex items-center gap-1.5">
              <Tag className="h-3 w-3" /> Tags (comma-separated)
            </label>
            <input className="gal-input" value={tags} onChange={e => setTags(e.target.value)} placeholder="fanart, digital, rap" />
          </div>

          <button type="submit" className="gal-submit-btn" disabled={saving || uploading}>
            {saving ? <><Loader2 className="h-4 w-4 animate-spin" /> Submitting...</> : "Submit Artwork"}
          </button>

          <div className="flex items-center gap-2 text-[10px] text-zinc-600 font-body justify-center">
            <AlertCircle className="h-3 w-3 text-amber-500 shrink-0" />
            Artworks are reviewed by admins before going live.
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
  const [artistCreditLink, setArtistCreditLink] = useState(art.artist_credit_link || "");
  const [tags, setTags] = useState(art.tags?.join(", ") || "");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) { showError("Title is required."); return; }
    if (!artistCredit.trim()) { showError("Creator credit is required."); return; }
    setSaving(true);
    try {
      await databases.updateDocument(DB, ART, art.$id, {
        title: title.trim(),
        description: description.trim(),
        artist_credit: artistCredit.trim(),
        artist_credit_link: artistCreditLink.trim(),
        tags: tags.split(",").map(t => t.trim()).filter(Boolean),
        status: "pending",
        is_edited: true,
      });
      showSuccess("Artwork updated and sent back for review.");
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
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="modal-overlay" style={{ zIndex: 9997 }}
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.93, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.93, opacity: 0 }}
        className="modal-box" onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/12 border border-amber-500/25 flex items-center justify-center">
              <Edit className="h-4 w-4 text-amber-400" />
            </div>
            <span className="modal-title">Edit Artwork</span>
          </div>
          <button onClick={onClose} className="text-zinc-600 hover:text-zinc-300 transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Thumbnail preview */}
        <div className="rounded-xl overflow-hidden border border-zinc-800 h-36 mb-5 bg-zinc-900">
          <img src={art.image_url} alt={art.title} className="w-full h-full object-cover opacity-70" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="gal-label">Title *</label>
            <input className="gal-input" value={title} onChange={e => setTitle(e.target.value)} required />
          </div>
          <div>
            <label className="gal-label accent">Creator Credit / Handle *</label>
            <input className="gal-input" value={artistCredit} onChange={e => setArtistCredit(e.target.value)} required />
          </div>
          <div>
            <label className="gal-label">Creator Profile Link / URL</label>
            <input className="gal-input" value={artistCreditLink} onChange={e => setArtistCreditLink(e.target.value)} placeholder="e.g. https://instagram.com/artist_username" />
          </div>
          <div>
            <label className="gal-label">Description</label>
            <textarea className="gal-textarea" value={description} onChange={e => setDescription(e.target.value)} maxLength={500} />
          </div>
          <div>
            <label className="gal-label flex items-center gap-1.5">
              <Tag className="h-3 w-3" /> Tags
            </label>
            <input className="gal-input" value={tags} onChange={e => setTags(e.target.value)} placeholder="fanart, digital" />
          </div>

          {/* Warning */}
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/6 border border-amber-500/20">
            <AlertCircle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
            <p className="font-body text-[11px] text-zinc-500 font-light leading-relaxed">
              Saving will set this back to <strong className="text-amber-400 font-500">Pending Review</strong> and hide it from the gallery until approved again.
            </p>
          </div>

          <button type="submit" className="gal-submit-btn" style={{ background: "#b45309" }} disabled={saving}>
            {saving ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving...</> : "Save & Submit for Review"}
          </button>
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
    <div className="art-card group">
      {/* Image */}
      <div
        className="relative overflow-hidden cursor-zoom-in"
        style={{ paddingBottom: "90%" }}
        onClick={() => onOpen(art)}
      >
        <img
          src={art.image_url}
          alt={art.title}
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          style={{ background: "#18181b" }}
        />
        {/* Hover overlay */}
        <div className="art-card-overlay absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent z-10 flex items-end justify-between p-2.5">
          <div className="flex gap-1.5">
            {canEdit && (
              <button
                onClick={e => { e.stopPropagation(); onEditClick(art); }}
                className="w-7 h-7 rounded-lg bg-black/60 hover:bg-black flex items-center justify-center text-amber-400 border border-amber-500/20 transition-all"
                title="Edit"
              >
                <Edit className="h-3 w-3" />
              </button>
            )}
            <button
              onClick={e => { e.stopPropagation(); downloadImage(art.image_url, art.title, showSuccess, showError); }}
              className="w-7 h-7 rounded-lg bg-black/60 hover:bg-black flex items-center justify-center text-white/70 hover:text-white border border-white/10 transition-all"
              title="Download"
            >
              <Download className="h-3 w-3" />
            </button>
            <button
              onClick={e => { e.stopPropagation(); shareArtwork(art); }}
              className="w-7 h-7 rounded-lg bg-black/60 hover:bg-black flex items-center justify-center text-white/70 hover:text-white border border-white/10 transition-all"
              title="Share"
            >
              <Share2 className="h-3 w-3" />
            </button>
          </div>
          <ZoomIn className="h-4 w-4 text-white/60" />
        </div>
      </div>

      {/* Info */}
      <div className="p-3 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h3 className="font-display font-800 text-[13px] uppercase tracking-tight text-zinc-200 truncate leading-tight">{art.title}</h3>
            <Link
              to={`/profile/${art.username}`}
              className="font-body text-[11px] text-zinc-600 hover:text-rose-400 transition-colors font-light"
              onClick={e => e.stopPropagation()}
            >
              @{art.username}
            </Link>
            {art.artist_credit && (
              art.artist_credit_link ? (
                <a
                  href={art.artist_credit_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-display font-700 text-[10px] uppercase tracking-wider text-rose-500 hover:text-rose-400 hover:underline mt-0.5 truncate block"
                  onClick={e => e.stopPropagation()}
                >
                  {art.artist_credit}
                </a>
              ) : (
                <p className="font-display font-700 text-[10px] uppercase tracking-wider text-rose-500/80 mt-0.5 truncate">
                  {art.artist_credit}
                </p>
              )
            )}
          </div>
          {/* Like button */}
          <HeartFavorite
            isLiked={isLiked}
            onClick={e => { e.stopPropagation(); onLike(art); }}
            disabled={isLiking}
            likeCount={art.like_count ?? 0}
            size="small"
          />
        </div>

        {/* Tags */}
        {art.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {art.tags.slice(0, 3).map(t => (
              <span key={t} className="font-display font-700 text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-zinc-800/60 border border-zinc-700/50 text-zinc-600">
                {t}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Main Page ───────────────────────────────────────────────── */
export function ArtworkGallery() {
  const { user, profile } = useAuthStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const querySearch = searchParams.get("search") || "";

  const [showSubmit, setShowSubmit] = useState(false);
  const [editingArt, setEditingArt] = useState(null);
  const [lightboxId, setLightboxId] = useState(null); // art.$id, not array index
  const [search, setSearch] = useState(querySearch);
  const [activeTag, setActiveTag] = useState("All");
  const [view, setView] = useState("all"); // "all" | "folders" | "folder:{username}"
  const [likingIds, setLikingIds] = useState(new Set()); // set of art.$ids being liked
  const [likedIds, setLikedIds] = useState(new Set());
  const [likesDocMap, setLikesDocMap] = useState({});
  const { showSuccess, showError } = useToast();

  const isAdmin = ["admin", "super_admin", "moderator"].includes(profile?.role);
  const selectedArtist = view.startsWith("folder:") ? view.slice(7) : null;

  // Fetch artworks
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

  // Auto-open artwork from search query param (shared links)
  useEffect(() => {
    if (querySearch) {
      setSearch(querySearch);
    }
    if (artworks.length > 0 && querySearch) {
      const match = artworks.find(
        a => a.title?.toLowerCase() === querySearch.toLowerCase() || a.$id === querySearch
      );
      if (match) {
        setLightboxId(match.$id);
      }
    }
  }, [artworks, querySearch]);

  // Reset likes on logout
  useEffect(() => {
    if (!user) {
      setLikedIds(new Set());
      setLikesDocMap({});
    }
  }, [user]);

  // Fetch user's likes
  useQuery(
    cacheKey("gallery", "likes", user?.$id || "anon"),
    async () => {
      if (!user) return [];
      const res = await databases.listDocuments(DB, LIKES, [
        Query.equal("user_id", user.$id),
        Query.limit(200),
      ]);
      setLikedIds(new Set(res.documents.map(d => d.artwork_id)));

      const docMap = {};
      res.documents.forEach(d => {
        docMap[d.artwork_id] = d.$id;
      });
      setLikesDocMap(docMap);

      return res.documents;
    },
    { ttl: 5 * 60 * 1000, enabled: !!user }
  );

  // Derived: artist folders
  const artistFolders = useMemo(() => {
    const map = {};
    for (const art of artworks) {
      if (!map[art.username]) {
        map[art.username] = { username: art.username, avatar_url: art.avatar_url, count: 0, cover: art.image_url, list: [] };
      }
      map[art.username].count += 1;
      map[art.username].list.push(art);
    }
    return Object.values(map).sort((a, b) => b.count - a.count);
  }, [artworks]);

  // Filtered folders (search applies to artist name)
  const filteredFolders = useMemo(() =>
    artistFolders.filter(f => !search || f.username.toLowerCase().includes(search.toLowerCase())),
    [artistFolders, search]
  );

  // Pool of artworks relevant to current view
  const pool = useMemo(() =>
    selectedArtist ? artworks.filter(a => a.username === selectedArtist) : artworks,
    [artworks, selectedArtist]
  );

  // Tags for current pool
  const allTags = useMemo(() =>
    ["All", ...Array.from(new Set(pool.flatMap(a => a.tags ?? [])))],
    [pool]
  );

  // Reset tag when switching views
  useEffect(() => { setActiveTag("All"); }, [view]);

  // Filtered artworks
  const filtered = useMemo(() =>
    pool.filter(a => {
      const q = search.toLowerCase();
      const matchSearch = !search || a.title?.toLowerCase().includes(q) || a.username?.toLowerCase().includes(q) || a.artist_credit?.toLowerCase().includes(q);
      const matchTag = activeTag === "All" || (a.tags ?? []).includes(activeTag);
      return matchSearch && matchTag;
    }),
    [pool, search, activeTag]
  );

  const handleOpen = useCallback((art) => setLightboxId(art.$id), []);

  const handleLike = async (art) => {
    if (!user) { navigate("/login"); return; }
    if (likingIds.has(art.$id)) return;

    const wasLiked = likedIds.has(art.$id);
    const newCount = wasLiked ? Math.max(0, (art.like_count ?? 0) - 1) : (art.like_count ?? 0) + 1;

    // Lock the artwork like action
    setLikingIds(prev => {
      const next = new Set(prev);
      next.add(art.$id);
      return next;
    });

    // Optimistic UI updates
    setLikedIds(prev => {
      const next = new Set(prev);
      wasLiked ? next.delete(art.$id) : next.add(art.$id);
      return next;
    });

    const updated = (artworksRaw ?? []).map(a => a.$id === art.$id ? { ...a, like_count: newCount } : a);
    setCache(cacheKey("gallery", "artworks"), updated, 5 * 60 * 1000);
    setData(updated);

    try {
      if (wasLiked) {
        // Get the doc ID from our local map
        const docId = likesDocMap[art.$id];
        if (docId) {
          await databases.deleteDocument(DB, LIKES, docId);
        } else {
          // Fallback just in case
          const existing = await databases.listDocuments(DB, LIKES, [
            Query.equal("artwork_id", art.$id),
            Query.equal("user_id", user.$id),
          ]);
          for (const doc of existing.documents) {
            await databases.deleteDocument(DB, LIKES, doc.$id);
          }
        }
        await databases.updateDocument(DB, ART, art.$id, { like_count: newCount });

        setLikesDocMap(prev => {
          const next = { ...prev };
          delete next[art.$id];
          return next;
        });
      } else {
        // Prevent duplicate entries: double-check that we don't already have one in the database
        const existing = await databases.listDocuments(DB, LIKES, [
          Query.equal("artwork_id", art.$id),
          Query.equal("user_id", user.$id),
        ]);

        let newDocId;
        if (existing.documents.length > 0) {
          // If a document somehow already exists, just use it and don't create a new one
          newDocId = existing.documents[0].$id;
          // Delete any extra duplicates
          for (let i = 1; i < existing.documents.length; i++) {
            await databases.deleteDocument(DB, LIKES, existing.documents[i].$id);
          }
        } else {
          const created = await databases.createDocument(DB, LIKES, ID.unique(), {
            artwork_id: art.$id,
            user_id: user.$id,
          });
          newDocId = created.$id;
        }

        await databases.updateDocument(DB, ART, art.$id, { like_count: newCount });

        setLikesDocMap(prev => ({
          ...prev,
          [art.$id]: newDocId
        }));
      }
      clearCache("gallery");
    } catch (err) {
      // Rollback on error
      setLikedIds(prev => {
        const next = new Set(prev);
        wasLiked ? next.add(art.$id) : next.delete(art.$id);
        return next;
      });
      const rolled = (artworksRaw ?? []).map(a => a.$id === art.$id ? { ...a, like_count: art.like_count ?? 0 } : a);
      setCache(cacheKey("gallery", "artworks"), rolled, 5 * 60 * 1000);
      setData(rolled);
      showError("Could not update like.");
    } finally {
      setLikingIds(prev => {
        const next = new Set(prev);
        next.delete(art.$id);
        return next;
      });
    }
  };

  const handleEditSuccess = (artworkId) => {
    const updatedList = artworks.filter(a => a.$id !== artworkId);
    setCache(cacheKey("gallery", "artworks"), updatedList, 5 * 60 * 1000);
    setData(updatedList);
  };

  const showingFolders = view === "folders" && !selectedArtist;
  const showingArtworks = view === "all" || selectedArtist;

  return (
    <div className="min-h-screen">
      <style>{FONTS}{GLOBAL_CSS}</style>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14">

        {/* ── Header ── */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 mb-10">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-[10px] font-display font-700 tracking-[0.2em] uppercase text-rose-500 border border-rose-500/20 bg-rose-500/5 px-3 py-1.5 rounded-full">
              <Palette className="h-3 w-3" />
              Fan Gallery
            </div>
            <h1 className="font-display font-900 text-5xl sm:text-6xl uppercase tracking-tight leading-none text-white">
              Artwork <span className="text-rose-500">Gallery</span>
            </h1>
            <p className="font-body text-sm text-zinc-500 font-light max-w-lg leading-relaxed">
              Community-made art celebrating Emiway Bantai, featuring original designs with verified creator credits.
            </p>
          </div>

          <button
            onClick={() => user ? setShowSubmit(true) : navigate("/login")}
            className="gal-submit-btn shrink-0 w-auto px-6 py-3"
            style={{ width: "auto" }}
          >
            <Upload className="h-4 w-4" />
            Submit Artwork
          </button>
        </div>

        {/* ── Controls row ── */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-6">
          {/* View tabs */}
          <div className="flex p-1 rounded-lg bg-zinc-900 border border-zinc-800/70 shrink-0 self-start">
            <button className={`view-tab ${view === "all" ? "active" : ""}`}
              onClick={() => setView("all")}>
              <LayoutGrid className="h-3.5 w-3.5" /> All Art
            </button>
            <button className={`view-tab ${showingFolders || selectedArtist ? "active" : ""}`}
              onClick={() => setView("folders")}>
              <FolderOpen className="h-3.5 w-3.5" />
              Artist Folders
              <span className="font-body text-[10px] font-500 opacity-60">({artistFolders.length})</span>
            </button>
          </div>

          {/* Search */}
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-600 pointer-events-none" />
            <input
              className="gal-input"
              style={{ paddingLeft: "36px" }}
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={showingFolders ? "Search artists..." : "Search art, tags, creator..."}
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-zinc-400 text-base leading-none">×</button>
            )}
          </div>

          {/* Count */}
          {!loading && (
            <span className="font-display font-700 text-[11px] uppercase tracking-wider text-zinc-600 shrink-0">
              {showingFolders ? `${filteredFolders.length} artists` : `${filtered.length} works`}
            </span>
          )}
        </div>

        {/* ── Back button when inside folder ── */}
        {selectedArtist && (
          <div className="flex items-center gap-3 mb-5">
            <button onClick={() => setView("folders")} className="gal-outline-btn">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to folders
            </button>
            <div className="h-px flex-1 bg-zinc-800" />
            <span className="font-display font-800 text-lg uppercase tracking-tight text-white">
              @<span className="text-rose-500">{selectedArtist}</span>
            </span>
          </div>
        )}

        {/* ── Tag pills (only in artwork views) ── */}
        {showingArtworks && allTags.length > 1 && (
          <div className="flex flex-wrap gap-1.5 mb-6">
            {allTags.map(tag => (
              <button key={tag} onClick={() => setActiveTag(tag)} className={`tag-pill ${activeTag === tag ? "active" : ""}`}>
                {tag}
              </button>
            ))}
          </div>
        )}

        {/* ── Divider ── */}
        <div className="h-px mb-7" style={{ background: "linear-gradient(to right, rgba(225,29,72,0.3), rgba(63,63,70,0.4), transparent)" }} />

        {/* ── Content ── */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-28 gap-4 text-zinc-600">
            <Loader2 className="h-7 w-7 text-rose-500 animate-spin" />
            <span className="font-display font-700 text-xs uppercase tracking-[0.2em]">Loading gallery...</span>
          </div>
        ) : showingFolders ? (
          /* ── Folders grid ── */
          filteredFolders.length === 0 ? (
            <EmptyState icon={<FolderOpen className="h-9 w-9 text-zinc-700" />} title="No artist folders yet" subtitle="Approved artworks auto-organise into artist portfolios." />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {filteredFolders.map((folder, i) => (
                <motion.div
                  key={folder.username}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i * 0.04, 0.3) }}
                  className="folder-card"
                  onClick={() => setView(`folder:${folder.username}`)}
                >
                  {/* Cover */}
                  <div className="relative h-28 overflow-hidden bg-zinc-900">
                    <img src={folder.cover} alt="" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 opacity-80" />
                    <div className="absolute inset-0" style={{ background: "linear-gradient(to top, rgba(9,9,11,0.85) 0%, transparent 60%)" }} />
                    <div className="absolute bottom-2 right-2">
                      <span className="font-display font-700 text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-rose-500/80 text-white">
                        {folder.count} art{folder.count !== 1 ? "s" : ""}
                      </span>
                    </div>
                  </div>
                  {/* Info */}
                  <div className="p-3 flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full overflow-hidden border border-zinc-700 shrink-0 bg-zinc-800">
                      {folder.avatar_url
                        ? <img src={folder.avatar_url} alt="" className="w-full h-full object-cover" />
                        : <User className="h-full w-full text-zinc-600 p-1" />
                      }
                    </div>
                    <div className="min-w-0">
                      <p className="folder-username font-display font-800 text-[13px] uppercase tracking-tight text-zinc-200 truncate transition-colors">@{folder.username}</p>
                      <p className="font-body text-[10px] text-zinc-600 font-light">Artist Folder</p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )
        ) : (
          /* ── Artworks grid ── */
          filtered.length === 0 ? (
            <EmptyState
              icon={<ImageIcon className="h-9 w-9 text-zinc-700" />}
              title={artworks.length === 0 ? "No artworks yet" : "Nothing matches"}
              subtitle={artworks.length === 0 ? "Be the first to submit fan art!" : "Try a different search or tag."}
              action={search || activeTag !== "All"
                ? <button onClick={() => { setSearch(""); setActiveTag("All"); }} className="text-xs text-rose-500 underline underline-offset-2 font-body mt-1">Clear filters</button>
                : null}
            />
          ) : (
            <motion.div layout className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
              <AnimatePresence mode="popLayout">
                {filtered.map((art, i) => (
                  <motion.div
                    key={art.$id}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.18, delay: Math.min(i * 0.03, 0.3) }}
                  >
                    <ArtworkCard
                      art={art}
                      onOpen={handleOpen}
                      onEditClick={setEditingArt}
                      likedIds={likedIds}
                      onLike={handleLike}
                      isLiking={likingIds.has(art.$id)}
                      currentUserId={user?.$id}
                      isAdmin={isAdmin}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          )
        )}
      </div>

      {/* ── Modals ── */}
      <AnimatePresence>
        {showSubmit && (
          <SubmitModal key="submit" onClose={() => setShowSubmit(false)} onSuccess={refetch} />
        )}
        {editingArt && (
          <EditModal key="edit" art={editingArt} onClose={() => setEditingArt(null)} onSuccess={handleEditSuccess} />
        )}
        {lightboxId && filtered.length > 0 && (
          <Lightbox
            key="lightbox"
            items={filtered}
            openId={lightboxId}
            onClose={() => setLightboxId(null)}
            onEditClick={setEditingArt}
            currentUserId={user?.$id}
            isAdmin={isAdmin}
            onLike={handleLike}
            likedIds={likedIds}
            likingIds={likingIds}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─── EmptyState helper ───────────────────────────────────────── */
function EmptyState({ icon, title, subtitle, action }) {
  return (
    <div className="py-20 text-center flex flex-col items-center gap-3 border border-dashed border-zinc-800 rounded-2xl">
      {icon}
      <p className="font-display font-800 text-sm uppercase tracking-widest text-zinc-600">{title}</p>
      <p className="font-body text-xs text-zinc-700 font-light max-w-xs">{subtitle}</p>
      {action}
    </div>
  );
}