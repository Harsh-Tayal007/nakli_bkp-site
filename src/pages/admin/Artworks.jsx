import { useState } from "react";
import { Link } from "react-router-dom";
import { databases, ID } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey, clearCache, setCache } from "@/lib/queryCache";
import { useToast } from "@/context/ToastContext";
import { useAuthStore } from "@/store/useAuthStore";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Check, X, Trash2, ShieldAlert, Clock, 
  ExternalLink, Eye, Image as ImageIcon, Loader2, 
  AlertCircle, Upload 
} from "lucide-react";
import { awardXP } from "@/lib/xp";

const DB = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const ART = "artworks";
const UPLOAD_URL = import.meta.env.VITE_WORKER_UPLOAD_URL;

const STATUS_STYLES = {
  pending: { color: "#E8B84B", bg: "rgba(232,184,75,0.08)", border: "rgba(232,184,75,0.2)" },
  approved: { color: "#10B981", bg: "rgba(16,185,129,0.08)", border: "rgba(16,185,129,0.2)" },
  rejected: { color: "#EF4444", bg: "rgba(239,68,68,0.08)", border: "rgba(239,68,68,0.2)" },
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

const primaryButtonStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  background: "#E8B84B",
  border: "none",
  color: "#111113",
  fontFamily: "'Inter', sans-serif",
  fontSize: "12px",
  fontWeight: 600,
  padding: "8px 16px",
  borderRadius: "8px",
  cursor: "pointer",
  transition: "all 0.15s ease",
};

function StatusPill({ status }) {
  const s = STATUS_STYLES[status] ?? STATUS_STYLES.rejected;
  return (
    <span style={{
      display: "inline-flex",
      alignItems: "center",
      gap: "6px",
      padding: "3px 10px",
      borderRadius: "20px",
      border: `1px solid ${s.border}`,
      background: s.bg,
      color: s.color,
      fontSize: "10px",
      fontWeight: "bold",
      fontFamily: "'DM Mono', monospace",
      letterSpacing: "0.1em",
      textTransform: "uppercase",
      whiteSpace: "nowrap"
    }}>
      <span style={{
        width: "5px",
        height: "5px",
        borderRadius: "50%",
        background: s.color,
        flexShrink: 0
      }} />
      {status}
    </span>
  );
}

/* ─── Bulk Upload Modal ───────────────────────────────────────── */
function BulkUploadModal({ onClose, onSuccess }) {
  const { user } = useAuthStore();
  const { showSuccess, showError } = useToast();
  const [files, setFiles] = useState([]);
  const [artistUsername, setArtistUsername] = useState("");
  const [artistCredit, setArtistCredit] = useState("");
  const [artistCreditLink, setArtistCreditLink] = useState("");
  const [baseTitle, setBaseTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState("");
  const [uploadingBulk, setUploadingBulk] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ current: 0, total: 0 });
  const [focusedField, setFocusedField] = useState(null);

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
          artist_credit_link: artistCreditLink.trim(),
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

  const inputStyle = (id) => ({
    width: "100%",
    background: "rgba(255,255,255,0.05)",
    border: focusedField === id ? "1px solid #E8B84B" : "1px solid rgba(255,255,255,0.08)",
    borderRadius: "8px",
    padding: "10px 14px",
    color: "#fff",
    fontSize: "13px",
    fontFamily: "'Inter', sans-serif",
    outline: "none",
    boxSizing: "border-box",
    transition: "border-color 0.15s ease"
  });

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9997,
        background: "rgba(0,0,0,0.85)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        overflowY: "auto"
      }}
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.92, opacity: 0 }}
        style={{
          background: "#111113",
          border: "1px solid rgba(255,255,255,0.07)",
          borderLeft: "3px solid #E8B84B",
          borderRadius: "12px",
          width: "100%",
          maxWidth: "520px",
          padding: "24px",
          boxShadow: "0 20px 40px rgba(0,0,0,0.8)",
          margin: "32px auto",
          boxSizing: "border-box"
        }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
          <h2 style={{
            margin: 0,
            fontSize: "22px",
            fontFamily: "'Instrument Serif', serif",
            fontStyle: "italic",
            fontWeight: 400,
            color: "#fff",
            display: "flex",
            alignItems: "center",
            gap: "8px"
          }}>
            <Upload style={{ height: "18px", width: "18px", color: "#E8B84B" }} />
            Bulk Upload Fan Artworks
          </h2>
          <button 
            onClick={onClose} 
            style={{
              background: "transparent",
              border: "none",
              color: "rgba(255,255,255,0.45)",
              cursor: "pointer",
              padding: "4px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "color 0.15s ease"
            }}
            onMouseEnter={e => e.currentTarget.style.color = "#fff"}
            onMouseLeave={e => e.currentTarget.style.color = "rgba(255,255,255,0.45)"}
          >
            <X style={{ height: "20px", width: "20px" }} />
          </button>
        </div>

        {uploadingBulk ? (
          <div style={{ padding: "40px 0", display: "flex", flexDirection: "column", alignItems: "center", justifyContext: "center", gap: "16px" }}>
            <Loader2 style={{ height: "32px", width: "32px", color: "#E8B84B", animation: "spin 1s linear infinite" }} />
            <p style={{ margin: 0, fontSize: "14px", fontWeight: 500, color: "#fff" }}>Uploading and registering items...</p>
            <div style={{
              width: "100%",
              maxWidth: "360px",
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: "999px",
              height: "10px",
              overflow: "hidden",
              position: "relative"
            }}>
              <div 
                style={{
                  background: "#E8B84B",
                  height: "100%",
                  transition: "width 0.3s ease",
                  width: `${(uploadProgress.current / uploadProgress.total) * 100}%`
                }}
              />
            </div>
            <p style={{ margin: 0, fontSize: "12px", fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.45)" }}>
              Processed {uploadProgress.current} / {uploadProgress.total} files
            </p>
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          </div>
        ) : (
          <form onSubmit={handleBulkUploadSubmit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {/* Multi-file input */}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={labelStyle}>Select Artworks (Multiple files) *</span>
              <label 
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  height: "110px",
                  border: "2px dashed rgba(255,255,255,0.1)",
                  borderRadius: "10px",
                  cursor: "pointer",
                  background: "rgba(255,255,255,0.015)",
                  transition: "all 0.15s ease",
                  padding: "12px",
                  boxSizing: "border-box"
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.borderColor = "rgba(232, 184, 75, 0.4)";
                  e.currentTarget.style.background = "rgba(232, 184, 75, 0.02)";
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)";
                  e.currentTarget.style.background = "rgba(255,255,255,0.015)";
                }}
              >
                <input 
                  type="file" 
                  style={{ display: "none" }} 
                  accept="image/*" 
                  multiple 
                  onChange={handleFileChange}
                />
                <ImageIcon style={{ height: "24px", width: "24px", color: "rgba(255,255,255,0.3)", marginBottom: "4px" }} />
                <span style={{ fontSize: "12px", color: "rgba(255,255,255,0.5)", fontWeight: 600 }}>Click to choose images</span>
                {files.length > 0 && (
                  <span style={{ fontSize: "11px", color: "#E8B84B", fontFamily: "'DM Mono', monospace", fontWeight: "bold", marginTop: "6px" }}>
                    {files.length} files selected
                  </span>
                )}
              </label>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              {/* Artist Username */}
              <div style={{ display: "flex", flexDirection: "column" }}>
                <label htmlFor="bulk-artist" style={labelStyle}>Artist Username *</label>
                <input
                  id="bulk-artist"
                  value={artistUsername}
                  onChange={e => setArtistUsername(e.target.value)}
                  onFocus={() => setFocusedField("artistUsername")}
                  onBlur={() => setFocusedField(null)}
                  placeholder="e.g. emiway_fc_2"
                  required
                  style={inputStyle("artistUsername")}
                />
              </div>

              {/* Artist Social Handle Credit */}
              <div style={{ display: "flex", flexDirection: "column" }}>
                <label htmlFor="bulk-credit" style={labelStyle}>Insta Handle / Credit *</label>
                <input
                  id="bulk-credit"
                  value={artistCredit}
                  onChange={e => setArtistCredit(e.target.value)}
                  onFocus={() => setFocusedField("artistCredit")}
                  onBlur={() => setFocusedField(null)}
                  placeholder="e.g. @emiway_fc_2"
                  required
                  style={inputStyle("artistCredit")}
                />
              </div>
            </div>

            {/* Artist Credit Link */}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <label htmlFor="bulk-credit-link" style={labelStyle}>Artist Profile Link / Redirect URL</label>
              <input
                id="bulk-credit-link"
                value={artistCreditLink}
                onChange={e => setArtistCreditLink(e.target.value)}
                onFocus={() => setFocusedField("artistCreditLink")}
                onBlur={() => setFocusedField(null)}
                placeholder="e.g. https://instagram.com/emiway_fc_2"
                style={inputStyle("artistCreditLink")}
              />
            </div>

            {/* Base Title */}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <label htmlFor="bulk-title" style={labelStyle}>Base Title *</label>
              <input
                id="bulk-title"
                value={baseTitle}
                onChange={e => setBaseTitle(e.target.value)}
                onFocus={() => setFocusedField("baseTitle")}
                onBlur={() => setFocusedField(null)}
                placeholder="e.g. Emiway Live Tour"
                required
                style={inputStyle("baseTitle")}
              />
            </div>

            {/* Description */}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <label htmlFor="bulk-desc" style={labelStyle}>Description (applied to all)</label>
              <textarea
                id="bulk-desc"
                value={description}
                onChange={e => setDescription(e.target.value)}
                onFocus={() => setFocusedField("description")}
                onBlur={() => setFocusedField(null)}
                style={{
                  ...inputStyle("description"),
                  minHeight: "60px",
                  resize: "vertical"
                }}
                placeholder="Description details..."
              />
            </div>

            {/* Tags */}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <label htmlFor="bulk-tags" style={labelStyle}>Tags (comma-separated)</label>
              <input
                id="bulk-tags"
                value={tags}
                onChange={e => setTags(e.target.value)}
                onFocus={() => setFocusedField("tags")}
                onBlur={() => setFocusedField(null)}
                placeholder="live, bkp, graphic"
                style={inputStyle("tags")}
              />
            </div>

            <button 
              type="submit" 
              style={{
                ...primaryButtonStyle,
                width: "100%",
                height: "38px",
                marginTop: "4px"
              }}
              onMouseEnter={e => e.currentTarget.style.background = "#dca93a"}
              onMouseLeave={e => e.currentTarget.style.background = "#E8B84B"}
            >
              Bulk Upload {files.length > 0 && `(${files.length} Files)`}
            </button>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", justifyContent: "center", marginTop: "2px" }}>
              <AlertCircle style={{ height: "12px", width: "12px", color: "#10B981", flexShrink: 0 }} />
              <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.4)", fontFamily: "'Inter', sans-serif" }}>
                Bulk-uploaded artworks will bypass moderation and go live instantly.
              </span>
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
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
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
    <div style={{ display: "flex", flexDirection: "column", gap: "24px", paddingBottom: "40px" }}>
      
      {/* ── Header ── */}
      <div style={{ display: "flex", flexDirection: "column", gap: "16px", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "1px solid rgba(255,255,255,0.08)", paddingBottom: "24px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <ShieldAlert style={{ height: "16px", width: "16px", color: "#E8B84B" }} />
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
            Moderate Fan Artworks
          </h1>
          <p style={{ margin: 0, fontSize: "14px", color: "rgba(255,255,255,0.45)", maxWidth: "560px", lineHeight: "1.5" }}>
            Review and moderate fan submissions for the Artwork Gallery. Keep the collection spam-free and high-quality!
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px", marginTop: "8px" }}>
          <button
            onClick={() => setShowBulkModal(true)}
            style={{
              ...primaryButtonStyle,
              height: "32px",
              padding: "0 16px"
            }}
            onMouseEnter={e => e.currentTarget.style.background = "#dca93a"}
            onMouseLeave={e => e.currentTarget.style.background = "#E8B84B"}
          >
            <Upload style={{ height: "14px", width: "14px" }} /> Bulk Upload
          </button>

          {/* Filters */}
          <div style={{
            display: "flex",
            alignItems: "center",
            gap: "4px",
            padding: "3px",
            background: "rgba(255,255,255,0.02)",
            border: "1px solid rgba(255,255,255,0.07)",
            borderRadius: "10px"
          }}>
            {["all", "pending", "approved", "rejected"].map(tab => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                style={{
                  padding: "5px 12px",
                  borderRadius: "7px",
                  fontSize: "11px",
                  fontWeight: 600,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  border: "none",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                  background: filter === tab ? "#E8B84B" : "transparent",
                  color: filter === tab ? "#111113" : "rgba(255, 255, 255, 0.45)"
                }}
                onMouseEnter={e => {
                  if (filter !== tab) {
                    e.currentTarget.style.color = "#fff";
                    e.currentTarget.style.background = "rgba(255,255,255,0.02)";
                  }
                }}
                onMouseLeave={e => {
                  if (filter !== tab) {
                    e.currentTarget.style.color = "rgba(255, 255, 255, 0.45)";
                    e.currentTarget.style.background = "transparent";
                  }
                }}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      {loading && artworks.length === 0 ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "100px 0", gap: "12px" }}>
          <Loader2 style={{ height: "24px", width: "24px", color: "#E8B84B", animation: "spin 1s linear infinite" }} />
          <p style={{ fontSize: "12px", color: "rgba(255,255,255,0.45)", fontFamily: "'DM Mono', monospace" }}>Loading submissions…</p>
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      ) : filteredArtworks.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "80px 0",
            gap: "16px"
          }}
        >
          <div 
            style={{
              width: "56px",
              height: "56px",
              borderRadius: "16px",
              background: "rgba(255,255,255,0.02)",
              border: "1px solid rgba(255,255,255,0.07)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}
          >
            <ImageIcon style={{ height: "24px", width: "24px", color: "rgba(255,255,255,0.25)" }} />
          </div>
          <div style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: "4px" }}>
            <p style={{ margin: 0, fontWeight: 600, fontSize: "14px", color: "#fff" }}>No submissions found</p>
            <p style={{ margin: 0, fontSize: "12px", color: "rgba(255,255,255,0.35)" }}>
              {filter === "all" 
                ? "No fan art has been submitted to the platform yet." 
                : `There are no artworks currently matching the "${filter}" status.`}
            </p>
          </div>
        </motion.div>
      ) : (
        <motion.div
          layout
          style={{
            display: "grid",
            gap: "20px",
            gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))"
          }}
        >
          <AnimatePresence mode="popLayout">
            {filteredArtworks.map((art, i) => {
              const isUpdating = updatingId === art.$id;
              const isDeleting = deletingId === art.$id;
              const isBusy = isUpdating || isDeleting;
              const date = new Date(art.created_at || art.$createdAt).toLocaleDateString(undefined, {
                month: "short", day: "numeric", year: "numeric",
              });

              return (
                <motion.div
                  key={art.$id}
                  layout
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: i * 0.02, duration: 0.2 }}
                  style={{
                    position: "relative",
                    display: "flex",
                    flexDirection: "column",
                    borderRadius: "10px",
                    border: "1px solid rgba(255, 255, 255, 0.07)",
                    borderLeft: "3px solid #E8B84B",
                    background: "rgba(255, 255, 255, 0.025)",
                    overflow: "hidden",
                    opacity: art.status === "rejected" ? 0.6 : 1,
                    transition: "opacity 0.2s"
                  }}
                >
                  {/* Visual Image */}
                  <div style={{
                    position: "relative",
                    width: "100%",
                    aspectRatio: "16/9",
                    overflow: "hidden",
                    background: "rgba(255,255,255,0.01)",
                    borderBottom: "1px solid rgba(255, 255, 255, 0.07)"
                  }}>
                    <img
                      src={art.image_url}
                      alt={art.title}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover"
                      }}
                    />
                    
                    {/* Hover tools overlay */}
                    <div 
                      style={{
                        position: "absolute",
                        inset: 0,
                        background: "rgba(0,0,0,0.6)",
                        opacity: 0,
                        transition: "opacity 0.2s",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "8px"
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.opacity = 1}
                      onMouseLeave={(e) => e.currentTarget.style.opacity = 0}
                    >
                      <button 
                        type="button"
                        onClick={() => setLightboxUrl(art.image_url)}
                        style={{
                          width: "36px",
                          height: "36px",
                          borderRadius: "50%",
                          background: "rgba(255,255,255,0.1)",
                          border: "none",
                          color: "#fff",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                          transition: "background 0.2s"
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.25)"}
                        onMouseLeave={e => e.currentTarget.style.background = "rgba(255,255,255,0.1)"}
                        title="View Large"
                      >
                        <Eye style={{ height: "18px", width: "18px" }} />
                      </button>
                      <a 
                        href={art.image_url} 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        style={{
                          width: "36px",
                          height: "36px",
                          borderRadius: "50%",
                          background: "rgba(255,255,255,0.1)",
                          border: "none",
                          color: "#fff",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                          transition: "background 0.2s"
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.25)"}
                        onMouseLeave={e => e.currentTarget.style.background = "rgba(255,255,255,0.1)"}
                        title="Open Original"
                      >
                        <ExternalLink style={{ height: "18px", width: "18px" }} />
                      </a>
                    </div>

                    {/* Status Pill */}
                    <div style={{ position: "absolute", top: "10px", left: "10px" }}>
                      <StatusPill status={art.status} />
                    </div>

                    {/* Edited revision badge */}
                    {art.is_edited && (
                      <span style={{
                        position: "absolute",
                        top: "10px",
                        right: "10px",
                        fontSize: "9px",
                        fontFamily: "'DM Mono', monospace",
                        fontWeight: "bold",
                        background: "#F97316",
                        color: "#fff",
                        padding: "3px 10px",
                        borderRadius: "20px",
                        border: "1px solid rgba(249,115,22,0.3)",
                        letterSpacing: "0.1em",
                        textTransform: "uppercase"
                      }}>
                        Revision
                      </span>
                    )}
                  </div>

                  {/* Details */}
                  <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "12px", flex: 1 }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                      <h3 
                        style={{
                          margin: 0,
                          fontFamily: "'Inter', sans-serif",
                          fontWeight: 600,
                          fontSize: "16px",
                          color: "#fff",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis"
                        }} 
                        title={art.title}
                      >
                        {art.title}
                      </h3>
                      
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span style={{
                          fontSize: "12px",
                          fontFamily: "'Inter', sans-serif",
                          color: "rgba(255,255,255,0.45)"
                        }}>
                          Submitted by:{" "}
                          <Link 
                            to={`/profile/${art.username}`} 
                            style={{
                              color: "#E8B84B",
                              textDecoration: "underline",
                              fontWeight: 500,
                              transition: "color 0.15s ease"
                            }}
                            onMouseEnter={e => e.currentTarget.style.color = "#dca93a"}
                            onMouseLeave={e => e.currentTarget.style.color = "#E8B84B"}
                          >
                            @{art.username}
                          </Link>
                        </span>
                        {art.artist_credit && (
                          art.artist_credit_link ? (
                            <a 
                              href={art.artist_credit_link}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                fontSize: "12px",
                                fontFamily: "'DM Mono', monospace",
                                fontWeight: 500,
                                color: "#E8B84B",
                                textDecoration: "underline",
                                transition: "color 0.15s ease"
                              }}
                              onMouseEnter={e => e.currentTarget.style.color = "#dca93a"}
                              onMouseLeave={e => e.currentTarget.style.color = "#E8B84B"}
                            >
                              Credit: {art.artist_credit}
                            </a>
                          ) : (
                            <span style={{
                              fontSize: "12px",
                              fontFamily: "'DM Mono', monospace",
                              fontWeight: 500,
                              color: "#E8B84B"
                            }}>
                              Credit: {art.artist_credit}
                            </span>
                          )
                        )}
                      </div>

                      {art.description && (
                        <p style={{
                          margin: 0,
                          fontSize: "12px",
                          fontFamily: "'Inter', sans-serif",
                          color: "rgba(255,255,255,0.35)",
                          lineClamp: 2,
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                          fontStyle: "italic",
                          lineHeight: "1.4"
                        }}>
                          "{art.description}"
                        </p>
                      )}

                      {art.tags?.length > 0 && (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", pt: "4px" }}>
                          {art.tags.map(t => (
                            <span 
                              key={t} 
                              style={{
                                fontSize: "9px",
                                fontFamily: "'DM Mono', monospace",
                                textTransform: "uppercase",
                                padding: "2px 6px",
                                background: "rgba(255,255,255,0.03)",
                                border: "1px solid rgba(255,255,255,0.06)",
                                borderRadius: "4px",
                                color: "rgba(255,255,255,0.5)"
                              }}
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      fontSize: "10px",
                      fontFamily: "'DM Mono', monospace",
                      color: "rgba(255,255,255,0.3)",
                      paddingBottom: "8px",
                      borderBottom: "1px solid rgba(255,255,255,0.05)"
                    }}>
                      <Clock style={{ height: "12px", width: "12px" }} />
                      <span>Submitted {date}</span>
                    </div>

                    {/* Actions */}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginTop: "auto" }}>
                      {art.status === "approved" ? (
                        <div style={{ display: "flex", gap: "8px", flex: 1 }}>
                          <span style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            color: "#10B981",
                            fontWeight: 600,
                            fontSize: "12px",
                            background: "rgba(16,185,129,0.08)",
                            border: "1px solid rgba(16,185,129,0.2)",
                            padding: "4px 10px",
                            borderRadius: "8px"
                          }}>
                            <Check style={{ height: "14px", width: "14px" }} /> Approved
                          </span>
                          <button
                            type="button"
                            onClick={() => handleStatusUpdate(art.$id, "rejected")}
                            disabled={isBusy}
                            style={{
                              background: "rgba(220,60,60,0.08)",
                              border: "1px solid rgba(220,60,60,0.25)",
                              color: "#ff8c8c",
                              fontSize: "12px",
                              fontWeight: 600,
                              padding: "4px 10px",
                              borderRadius: "8px",
                              cursor: "pointer",
                              transition: "all 0.15s ease",
                              opacity: isBusy ? 0.5 : 1
                            }}
                            onMouseEnter={e => {
                              if (!isBusy) {
                                e.currentTarget.style.background = "rgba(220,60,60,0.15)";
                                e.currentTarget.style.color = "#ffbaba";
                              }
                            }}
                            onMouseLeave={e => {
                              if (!isBusy) {
                                e.currentTarget.style.background = "rgba(220,60,60,0.08)";
                                e.currentTarget.style.color = "#ff8c8c";
                              }
                            }}
                          >
                            Reject
                          </button>
                        </div>
                      ) : art.status === "rejected" ? (
                        <div style={{ display: "flex", gap: "8px", flex: 1 }}>
                          <span style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            color: "#EF4444",
                            fontWeight: 600,
                            fontSize: "12px",
                            background: "rgba(239,68,68,0.08)",
                            border: "1px solid rgba(239,68,68,0.2)",
                            padding: "4px 10px",
                            borderRadius: "8px"
                          }}>
                            <X style={{ height: "14px", width: "14px" }} /> Rejected
                          </span>
                          <button
                            type="button"
                            onClick={() => handleStatusUpdate(art.$id, "approved")}
                            disabled={isBusy}
                            style={{
                              background: "#10B981",
                              border: "none",
                              color: "#fff",
                              fontSize: "12px",
                              fontWeight: 600,
                              padding: "4px 10px",
                              borderRadius: "8px",
                              cursor: "pointer",
                              transition: "all 0.15s ease",
                              opacity: isBusy ? 0.5 : 1
                            }}
                            onMouseEnter={e => { if (!isBusy) e.currentTarget.style.background = "#059669"; }}
                            onMouseLeave={e => { if (!isBusy) e.currentTarget.style.background = "#10B981"; }}
                          >
                            Approve
                          </button>
                        </div>
                      ) : (
                        /* Pending buttons */
                        <div style={{ display: "flex", gap: "8px", flex: 1 }}>
                          <button
                            type="button"
                            onClick={() => handleStatusUpdate(art.$id, "approved")}
                            disabled={isBusy}
                            style={{
                              flex: 1,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: "6px",
                              height: "32px",
                              borderRadius: "8px",
                              background: "#10B981",
                              border: "none",
                              color: "#fff",
                              fontSize: "12px",
                              fontWeight: 600,
                              cursor: "pointer",
                              transition: "all 0.15s ease",
                              opacity: isBusy ? 0.5 : 1
                            }}
                            onMouseEnter={e => { if (!isBusy) e.currentTarget.style.background = "#059669"; }}
                            onMouseLeave={e => { if (!isBusy) e.currentTarget.style.background = "#10B981"; }}
                          >
                            {isUpdating ? <Loader2 style={{ height: "14px", width: "14px", animation: "spin 1s linear infinite" }} /> : <Check style={{ height: "14px", width: "14px" }} />}
                            Approve
                          </button>

                          <button
                            type="button"
                            onClick={() => handleStatusUpdate(art.$id, "rejected")}
                            disabled={isBusy}
                            style={{
                              flex: 1,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: "6px",
                              height: "32px",
                              borderRadius: "8px",
                              background: "rgba(220,60,60,0.08)",
                              border: "1px solid rgba(220,60,60,0.25)",
                              color: "#ff8c8c",
                              fontSize: "12px",
                              fontWeight: 600,
                              cursor: "pointer",
                              transition: "all 0.15s ease",
                              opacity: isBusy ? 0.5 : 1
                            }}
                            onMouseEnter={e => {
                              if (!isBusy) {
                                e.currentTarget.style.background = "rgba(220,60,60,0.15)";
                                e.currentTarget.style.color = "#ffbaba";
                              }
                            }}
                            onMouseLeave={e => {
                              if (!isBusy) {
                                e.currentTarget.style.background = "rgba(220,60,60,0.08)";
                                e.currentTarget.style.color = "#ff8c8c";
                              }
                            }}
                          >
                            {isUpdating ? <Loader2 style={{ height: "14px", width: "14px", animation: "spin 1s linear infinite" }} /> : <X style={{ height: "14px", width: "14px" }} />}
                            Reject
                          </button>
                        </div>
                      )}

                      <div style={{ position: "relative" }}>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(art.$id)}
                          disabled={isBusy}
                          style={{
                            width: "32px",
                            height: "32px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            borderRadius: "8px",
                            border: "1px solid rgba(255, 255, 255, 0.1)",
                            background: "rgba(255,255,255,0.02)",
                            color: "rgba(255,255,255,0.45)",
                            cursor: "pointer",
                            transition: "all 0.15s ease",
                            flexShrink: 0
                          }}
                          onMouseEnter={e => {
                            e.currentTarget.style.color = "#ef4444";
                            e.currentTarget.style.border = "1px solid rgba(239,68,68,0.3)";
                            e.currentTarget.style.background = "rgba(239,68,68,0.05)";
                          }}
                          onMouseLeave={e => {
                            e.currentTarget.style.color = "rgba(255,255,255,0.45)";
                            e.currentTarget.style.border = "1px solid rgba(255, 255, 255, 0.1)";
                            e.currentTarget.style.background = "rgba(255,255,255,0.02)";
                          }}
                        >
                          {isDeleting ? <Loader2 style={{ height: "14px", width: "14px", animation: "spin 1s linear infinite" }} /> : <Trash2 style={{ height: "14px", width: "14px" }} />}
                        </button>

                        <AnimatePresence>
                          {confirmDeleteId === art.$id && (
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
                                boxShadow: "0 8px 30px rgba(0,0,0,0.6)"
                              }}
                            >
                              <p style={{ margin: "0 0 10px", fontSize: "11px", color: "rgba(255,255,255,0.7)", lineHeight: "1.4", fontFamily: "'Inter', sans-serif" }}>
                                Permanently delete this artwork?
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
                                  onClick={(e) => { e.stopPropagation(); setConfirmDeleteId(null); handleDelete(art.$id); }}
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
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>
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
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 9999,
              background: "rgba(0,0,0,0.9)",
              backdropFilter: "blur(4px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px"
            }}
            onClick={() => setLightboxUrl(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              style={{
                maxWidth: "100%",
                maxHeight: "90vh",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                position: "relative"
              }}
              onClick={e => e.stopPropagation()}
            >
              <img
                src={lightboxUrl}
                alt="Large View"
                style={{
                  maxHeight: "85vh",
                  maxWidth: "100%",
                  objectFit: "contain",
                  borderRadius: "8px"
                }}
              />
              <button
                style={{
                  position: "absolute",
                  top: "16px",
                  right: "16px",
                  background: "rgba(0,0,0,0.6)",
                  border: "none",
                  color: "#fff",
                  borderRadius: "50%",
                  padding: "8px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transition: "background 0.2s"
                }}
                onClick={() => setLightboxUrl(null)}
                onMouseEnter={e => e.currentTarget.style.background = "rgba(0,0,0,0.8)"}
                onMouseLeave={e => e.currentTarget.style.background = "rgba(0,0,0,0.6)"}
              >
                <X style={{ height: "20px", width: "20px" }} />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
