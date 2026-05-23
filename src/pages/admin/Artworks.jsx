import { useState } from "react";
import { Link } from "react-router-dom";
import { databases, ID } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey, clearCache, setCache } from "@/lib/queryCache";
import { useToast } from "@/context/ToastContext";
import { useAuthStore } from "@/store/useAuthStore";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  Check, X, Trash2, ShieldAlert, Clock, 
  ExternalLink, Eye, Image as ImageIcon, Loader2, 
  AlertCircle, Upload, Plus, Tag, Heart
} from "lucide-react";
import { awardXP } from "@/lib/xp";

const DB = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const ART = "artworks";
const UPLOAD_URL = import.meta.env.VITE_WORKER_UPLOAD_URL;

/* ─── Bulk Upload Modal ───────────────────────────────────────── */
function BulkUploadModal({ onClose, onSuccess }) {
  const { user } = useAuthStore();
  const { showSuccess, showError } = useToast();
  const [files, setFiles] = useState([]);
  const [artistUsername, setArtistUsername] = useState("");
  const [artistCredit, setArtistCredit] = useState("");
  const [baseTitle, setBaseTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState("");
  const [uploadingBulk, setUploadingBulk] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ current: 0, total: 0 });

  const handleFileChange = (e) => {
    const selected = Array.from(e.target.files);
    setFiles(selected);
  };

  const handleBulkUploadSubmit = async (e) => {
    e.preventDefault();
    if (files.length === 0) { showError("Please select at least one file."); return; }
    if (!artistUsername.trim()) { showError("Default Artist Username is required."); return; }
    if (!artistCredit.trim()) { showError("Artist Social Credit Handle is required."); return; }
    if (!UPLOAD_URL) { showError("Upload Worker URL is not configured."); return; }

    setUploadingBulk(true);
    setUploadProgress({ current: 0, total: files.length });

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        
        // 1. Upload file to CDN via worker
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch(UPLOAD_URL, { method: "POST", body: fd });
        const data = await res.json();
        
        if (!data.secure_url) {
          throw new Error(`Upload failed for file "${file.name}"`);
        }

        // Generate incremental title
        const artTitle = files.length > 1
          ? `${baseTitle.trim() || "Fanart"} #${i + 1}`
          : baseTitle.trim() || file.name.split(".")[0];

        // 2. Create document directly as approved
        await databases.createDocument(DB, ART, ID.unique(), {
          user_id:       user?.$id || "admin_bulk",
          username:      artistUsername.trim(),
          avatar_url:    "",
          title:         artTitle,
          description:   description.trim() || "Bulk-uploaded by Administrator",
          image_url:     data.secure_url,
          tags:          tags.split(",").map(t => t.trim()).filter(Boolean),
          status:        "approved",
          like_count:    0,
          artist_credit: artistCredit.trim(),
          created_at:    new Date().toISOString(),
        });

        setUploadProgress(prev => ({ ...prev, current: i + 1 }));
      }

      showSuccess(`Successfully bulk-uploaded ${files.length} artworks!`);
      clearCache("gallery");
      clearCache("admin");
      onSuccess();
      onClose();
    } catch (err) {
      showError("Bulk upload failed: " + err.message);
    } finally {
      setUploadingBulk(false);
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
        className="bg-card border border-border rounded-2xl w-full max-w-xl p-6 shadow-2xl my-8"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-5">
          <h2 className="text-xl font-heading font-bold flex items-center gap-2">
            <Upload className="h-5 w-5 text-primary" /> Bulk Upload Fan Artworks
          </h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>

        {uploadingBulk ? (
          <div className="py-12 flex flex-col items-center justify-center space-y-4">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
            <p className="text-sm font-medium">Uploading and registering items...</p>
            <div className="w-full bg-muted border border-border rounded-full h-3 max-w-md overflow-hidden relative">
              <div 
                className="bg-primary h-full transition-all duration-300"
                style={{ width: `${(uploadProgress.current / uploadProgress.total) * 100}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Processed {uploadProgress.current} / {uploadProgress.total} files
            </p>
          </div>
        ) : (
          <form onSubmit={handleBulkUploadSubmit} className="space-y-4">
            {/* Multi-file input */}
            <div className="space-y-2">
              <Label>Select Artworks (Multiple files) *</Label>
              <label className="flex flex-col items-center justify-center h-32 border-2 border-dashed border-border rounded-xl cursor-pointer hover:border-primary/50 transition-colors">
                <input 
                  type="file" 
                  className="hidden" 
                  accept="image/*" 
                  multiple 
                  onChange={handleFileChange}
                />
                <ImageIcon className="h-7 w-7 text-muted-foreground/50 mb-1" />
                <span className="text-xs text-muted-foreground font-bold">Click to choose images</span>
                {files.length > 0 && (
                  <span className="text-xs text-primary font-black mt-1">
                    {files.length} files selected
                  </span>
                )}
              </label>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {/* Artist Username */}
              <div className="space-y-2">
                <Label htmlFor="bulk-artist">Artist Username *</Label>
                <Input
                  id="bulk-artist"
                  value={artistUsername}
                  onChange={e => setArtistUsername(e.target.value)}
                  placeholder="e.g. emiway_fc_2"
                  required
                />
              </div>

              {/* Artist Social Handle Credit */}
              <div className="space-y-2">
                <Label htmlFor="bulk-credit">Insta Handle / OC Credit *</Label>
                <Input
                  id="bulk-credit"
                  value={artistCredit}
                  onChange={e => setArtistCredit(e.target.value)}
                  placeholder="e.g. @emiway_fc_2"
                  required
                />
              </div>
            </div>

            {/* Base Title */}
            <div className="space-y-2">
              <Label htmlFor="bulk-title">Base Title *</Label>
              <Input
                id="bulk-title"
                value={baseTitle}
                onChange={e => setBaseTitle(e.target.value)}
                placeholder="e.g. Emiway Live Tour (will add #1, #2...)"
                required
              />
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="bulk-desc">Description (applied to all)</Label>
              <textarea
                id="bulk-desc"
                value={description}
                onChange={e => setDescription(e.target.value)}
                className="flex min-h-[60px] w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary placeholder:text-muted-foreground"
                placeholder="Description details..."
              />
            </div>

            {/* Tags */}
            <div className="space-y-2">
              <Label htmlFor="bulk-tags">Tags (comma-separated)</Label>
              <Input
                id="bulk-tags"
                value={tags}
                onChange={e => setTags(e.target.value)}
                placeholder="live, bkp, graphic"
              />
            </div>

            <Button type="submit" className="w-full font-bold">
              Bulk Upload {files.length > 0 && `(${files.length} Files)`}
            </Button>
            <div className="flex items-center gap-1.5 justify-center text-[10px] text-muted-foreground">
              <AlertCircle className="h-3 w-3 text-emerald-500" />
              <span>Bulk-uploaded artworks will bypass moderation and go live instantly.</span>
            </div>
          </form>
        )}
      </motion.div>
    </motion.div>
  );
}

/* ─── Main Admin Panel ─── */
export function AdminArtworks() {
  const { showSuccess, showError } = useToast();
  const [updatingId, setUpdatingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [filter, setFilter] = useState("all"); // 'all', 'pending', 'approved', 'rejected'
  const [lightboxUrl, setLightboxUrl] = useState(null);
  const [showBulkModal, setShowBulkModal] = useState(false);

  // Fetch ALL artworks
  const { data: artworksRaw, loading, refetch } = useQuery(
    cacheKey("admin", "artworks"),
    async () => {
      const res = await databases.listDocuments(DB, ART, [
        Query.orderDesc("$createdAt"),
        Query.limit(200),
      ]);
      return res.documents;
    },
    { ttl: 30 * 1000 } // fast caching for moderator panel
  );

  const artworks = artworksRaw ?? [];

  // Sort: Pending first, then by $createdAt desc
  const sortedArtworks = [...artworks].sort((a, b) => {
    if (a.status === "pending" && b.status !== "pending") return -1;
    if (a.status !== "pending" && b.status === "pending") return 1;
    return new Date(b.$createdAt) - new Date(a.$createdAt);
  });

  const filteredArtworks = sortedArtworks.filter(art => {
    if (filter === "all") return true;
    return art.status === filter;
  });

  const handleStatusUpdate = async (id, newStatus) => {
    setUpdatingId(id);

    // Optimistic UI update in Cache
    const cacheHit = artworksRaw ?? [];
    const updatedList = cacheHit.map(art => 
      art.$id === id 
        ? { ...art, status: newStatus, is_edited: newStatus === "approved" ? false : art.is_edited } 
        : art
    );
    setCacheLocal(cacheKey("admin", "artworks"), updatedList);

    try {
      const artItem = artworks.find(a => a.$id === id);
      const wasApprovedBefore = artItem?.status === "approved";

      const payload = { status: newStatus };
      if (newStatus === "approved") {
        payload.is_edited = false;
      }
      await databases.updateDocument(DB, ART, id, payload);
      showSuccess(`Artwork marked as ${newStatus}!`);

      if (newStatus === "approved" && !wasApprovedBefore && artItem?.user_id) {
        await awardXP(artItem.user_id, 15, "Artwork approved");
      }

      clearCache("gallery"); // clear public gallery cache
      clearCache("admin"); // clear admin cache
    } catch (err) {
      showError("Could not update status: " + err.message);
      refetch(); // Rollback
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to permanently delete this artwork? This action is irreversible.")) return;
    setDeletingId(id);

    // Optimistic UI update in Cache
    const cacheHit = artworksRaw ?? [];
    const updatedList = cacheHit.filter(art => art.$id !== id);
    setCacheLocal(cacheKey("admin", "artworks"), updatedList);

    try {
      await databases.deleteDocument(DB, ART, id);
      showSuccess("Artwork permanently deleted!");
      clearCache("gallery");
      clearCache("admin");
    } catch (err) {
      showError("Could not delete artwork: " + err.message);
      refetch();
    } finally {
      setDeletingId(null);
    }
  };

  // Safe named ESM cache writer
  const setCacheLocal = (key, data) => {
    setCache(key, data, 30 * 1000);
    refetch();
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 border-b border-border pb-6">
        <div>
          <h1 className="text-3xl font-heading font-black tracking-tight flex items-center gap-3">
            <ShieldAlert className="h-8 w-8 text-primary animate-pulse" /> Moderate Fan Artworks
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Review and moderate fan submissions for the Artwork Gallery. Keep the collection spam-free and high-quality!
          </p>
        </div>
        
        {/* Buttons / Actions */}
        <div className="flex items-center gap-3 self-start md:self-auto">
          <Button
            onClick={() => setShowBulkModal(true)}
            variant="default"
            className="font-bold flex items-center gap-2"
          >
            <Upload className="h-4 w-4" /> Bulk Upload
          </Button>

          {/* Filters */}
          <div className="flex gap-2 bg-card border border-border p-1 rounded-xl shrink-0">
            {["all", "pending", "approved", "rejected"].map(tab => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors ${
                  filter === tab
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Grid */}
      {loading && artworks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-32 space-y-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Loading submissions...</p>
        </div>
      ) : filteredArtworks.length === 0 ? (
        <div className="py-20 text-center bg-card border border-border rounded-2xl p-8 space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mx-auto text-muted-foreground">
            <ImageIcon className="h-8 w-8" />
          </div>
          <h2 className="text-xl font-bold">No submissions found</h2>
          <p className="text-muted-foreground text-sm max-w-xs mx-auto">
            {filter === "all" 
              ? "No fan art has been submitted to the platform yet." 
              : `There are no artworks currently matching the "${filter}" status.`}
          </p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredArtworks.map((art) => {
            const isUpdating = updatingId === art.$id;
            const isDeleting = deletingId === art.$id;

            return (
              <motion.div
                key={art.$id}
                layout
                className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm flex flex-col justify-between"
              >
                {/* Visual Image */}
                <div className="relative group overflow-hidden aspect-video bg-muted border-b border-border">
                  <img
                    src={art.image_url}
                    alt={art.title}
                    className="w-full h-full object-cover bg-muted"
                  />
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <button 
                      onClick={() => setLightboxUrl(art.image_url)}
                      className="p-2 bg-white/10 text-white rounded-full hover:bg-white/20 transition-colors"
                      title="View Large"
                    >
                      <Eye className="h-5 w-5" />
                    </button>
                    <a 
                      href={art.image_url} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="p-2 bg-white/10 text-white rounded-full hover:bg-white/20 transition-colors"
                      title="Open Original"
                    >
                      <ExternalLink className="h-5 w-5" />
                    </a>
                  </div>

                  {/* Status Pill */}
                  <span className={`absolute top-3 left-3 text-[10px] font-black uppercase px-2 py-0.5 rounded-full border tracking-wider ${
                    art.status === "pending"
                      ? "bg-amber-500/10 border-amber-500/30 text-amber-500"
                      : art.status === "approved"
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-500"
                      : "bg-red-500/10 border-red-500/30 text-red-500"
                  }`}>
                    {art.status}
                  </span>

                  {/* Edited revision badge */}
                  {art.is_edited && (
                    <span className="absolute top-3 right-3 text-[9px] font-black bg-orange-500 text-white uppercase px-2 py-0.5 rounded-full tracking-wider animate-pulse border border-orange-600 shadow-md">
                      REVISION
                    </span>
                  )}
                </div>

                {/* Details */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <h3 className="font-bold text-base truncate" title={art.title}>{art.title}</h3>
                    
                    <div className="flex flex-col gap-0.5">
                      <p className="text-xs text-muted-foreground truncate">
                        Submitted by: <Link to={`/profile/${art.username}`} className="hover:text-primary transition-colors underline font-medium">@{art.username}</Link>
                      </p>
                      {art.artist_credit && (
                        <p className="text-xs text-primary font-black truncate">
                          Credit: {art.artist_credit}
                        </p>
                      )}
                    </div>

                    {art.description && (
                      <p className="text-xs text-muted-foreground/80 line-clamp-2 italic">
                        "{art.description}"
                      </p>
                    )}

                    {art.tags?.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {art.tags.map(t => (
                          <span key={t} className="text-[10px] px-2 py-0.5 bg-muted rounded border border-border text-muted-foreground font-medium">
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground pb-2 border-b border-border/50">
                    <Clock className="h-3 w-3 shrink-0" />
                    <span>Submitted {new Date(art.$createdAt).toLocaleDateString()}</span>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-between gap-3 pt-2">
                    {/* If Approved, show Approved check badge, but let admin Reject it */}
                    {art.status === "approved" ? (
                      <div className="flex items-center gap-2">
                        <span className="flex items-center gap-1.5 text-emerald-500 font-bold text-xs bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 rounded-lg">
                          <Check className="h-4 w-4" /> Approved
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleStatusUpdate(art.$id, "rejected")}
                          disabled={isUpdating || isDeleting}
                          className="border-red-500/20 text-red-500 hover:bg-red-500/10 text-xs py-1.5 px-2"
                        >
                          Reject
                        </Button>
                      </div>
                    ) : art.status === "rejected" ? (
                      /* If Rejected, show Rejected badge, but let them Approve it */
                      <div className="flex items-center gap-2">
                        <span className="flex items-center gap-1.5 text-red-500 font-bold text-xs bg-red-500/10 border border-red-500/30 px-3 py-1.5 rounded-lg">
                          <X className="h-4 w-4" /> Rejected
                        </span>
                        <Button
                          size="sm"
                          onClick={() => handleStatusUpdate(art.$id, "approved")}
                          disabled={isUpdating || isDeleting}
                          className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-1.5 px-2"
                        >
                          Approve
                        </Button>
                      </div>
                    ) : (
                      /* Pending buttons */
                      <div className="flex gap-2 flex-1">
                        <Button
                          size="sm"
                          onClick={() => handleStatusUpdate(art.$id, "approved")}
                          disabled={isUpdating || isDeleting}
                          className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                        >
                          {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Check className="mr-1.5 h-4 w-4" /> Approve</>}
                        </Button>

                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleStatusUpdate(art.$id, "rejected")}
                          disabled={isUpdating || isDeleting}
                          className="flex-1 border-red-500/20 text-red-500 hover:bg-red-500/10 font-bold"
                        >
                          {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : <><X className="mr-1.5 h-4 w-4" /> Reject</>}
                        </Button>
                      </div>
                    )}

                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDelete(art.$id)}
                      disabled={isUpdating || isDeleting}
                      className="text-muted-foreground hover:text-red-500 hover:bg-red-500/10 shrink-0"
                    >
                      {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Bulk Upload Modal */}
      <AnimatePresence>
        {showBulkModal && (
          <BulkUploadModal
            onClose={() => setShowBulkModal(false)}
            onSuccess={() => refetch()}
          />
        )}
      </AnimatePresence>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {lightboxUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9999] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setLightboxUrl(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="max-w-4xl max-h-[90vh] flex items-center justify-center relative"
              onClick={e => e.stopPropagation()}
            >
              <img
                src={lightboxUrl}
                alt="Large View"
                className="max-h-[85vh] max-w-full object-contain rounded-lg"
              />
              <button
                className="absolute top-4 right-4 bg-black/60 text-white rounded-full p-2 hover:bg-black/80 transition-colors"
                onClick={() => setLightboxUrl(null)}
              >
                <X className="h-5 w-5" />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
