import { useState, useEffect, useRef } from "react";
import { databases, ID } from "@/lib/appwrite";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/context/ToastContext";
import { clearCache } from "@/lib/queryCache";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLLECTION_ID = import.meta.env.VITE_APPWRITE_COLLECTION_PROOFS || "proofs";

const GOLD = "#E8B84B";
const GOLD_DIM = "rgba(232,184,75,0.12)";

const CATEGORIES = [
  { id: "general", label: "General" },
  { id: "achievement", label: "Achievement" },
  { id: "social_media", label: "Social Media" },
  { id: "charity", label: "Charity" },
  { id: "public_records", label: "Public Records" },
  { id: "controversy", label: "Controversy" },
  { id: "milestones", label: "Milestones" },
];

const STATUSES = [
  { id: "published", label: "Published", color: "#86EFAC", bg: "rgba(134,239,172,0.1)", border: "rgba(134,239,172,0.25)" },
  { id: "draft", label: "Draft", color: "#E8B84B", bg: "rgba(232,184,75,0.1)", border: "rgba(232,184,75,0.25)" },
  { id: "pending_review", label: "Pending", color: "#7DD3FC", bg: "rgba(125,211,252,0.1)", border: "rgba(125,211,252,0.25)" },
];

const EMPTY_FORM = { title: "", description: "", tags: "", youtubeIds: "", status: "published", category_id: "general" };

function generateSlug(t) {
  return t.toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-").substring(0, 100);
}

/* ── Font injection ── */
function useFonts() {
  useEffect(() => {
    if (!document.getElementById("proofs-fonts")) {
      const l = document.createElement("link");
      l.id = "proofs-fonts";
      l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&display=swap";
      document.head.appendChild(l);
    }
  }, []);
}

/* ── Spinner ── */
function Spinner({ size = 14, color = GOLD }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ animation: "pf-spin 0.75s linear infinite", flexShrink: 0 }}>
      <style>{`@keyframes pf-spin{to{transform:rotate(360deg)}}`}</style>
      <circle cx="12" cy="12" r="9" stroke={color} strokeWidth="2.5" strokeDasharray="28 14" strokeLinecap="round" />
    </svg>
  );
}

/* ── Status badge ── */
function StatusBadge({ status }) {
  const s = STATUSES.find(x => x.id === status) || STATUSES[0];
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "2px 9px", borderRadius: 20, background: s.bg, border: `1px solid ${s.border}`, fontSize: 10, fontFamily: "'DM Mono', monospace", letterSpacing: "0.06em", color: s.color, whiteSpace: "nowrap" }}>
      <span style={{ width: 4, height: 4, borderRadius: "50%", background: s.color }} />
      {s.label}
    </span>
  );
}

/* ── Category chip ── */
function CatChip({ label }) {
  return (
    <span style={{ display: "inline-flex", padding: "2px 8px", borderRadius: 20, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", fontSize: 10, fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.4)", letterSpacing: "0.04em" }}>{label}</span>
  );
}

/* ── Input ── */
const inputBase = { width: "100%", boxSizing: "border-box", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "9px 12px", color: "#fff", fontSize: 13, fontFamily: "'Inter', sans-serif", outline: "none", transition: "border-color 0.15s" };

function FInput({ value, onChange, placeholder, required, type = "text", style: extra, onBlur }) {
  const [f, setF] = useState(false);
  return (
    <input
      type={type}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      required={required}
      onFocus={() => setF(true)}
      onBlur={(e) => {
        setF(false);
        if (onBlur) onBlur(e);
      }}
      style={{ ...inputBase, borderColor: f ? GOLD : "rgba(255,255,255,0.1)", ...extra }}
    />
  );
}

function FTextarea({ value, onChange, placeholder, onBlur }) {
  const [f, setF] = useState(false);
  return (
    <textarea
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      onFocus={() => setF(true)}
      onBlur={(e) => {
        setF(false);
        if (onBlur) onBlur(e);
      }}
      style={{ ...inputBase, minHeight: 88, resize: "vertical", lineHeight: 1.6, borderColor: f ? GOLD : "rgba(255,255,255,0.1)" }}
    />
  );
}

/* ── Custom dropdown ── */
function Dropdown({ value, options, onChange, disabled }) {
  const [open, setOpen] = useState(false);
  const ref = useRef();
  const current = options.find(o => o.id === value) || options[0];
  useEffect(() => {
    const fn = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, []);
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <div onClick={() => !disabled && setOpen(p => !p)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "9px 12px", borderRadius: 8, cursor: disabled ? "not-allowed" : "pointer", background: "rgba(255,255,255,0.05)", border: `1px solid ${open ? GOLD : "rgba(255,255,255,0.1)"}`, color: "rgba(255,255,255,0.75)", fontSize: 13, fontFamily: "'Inter', sans-serif", transition: "border-color 0.15s", userSelect: "none", opacity: disabled ? 0.5 : 1 }}>
        <span>{current.label}</span>
        <svg width="8" height="5" viewBox="0 0 8 5" fill="none" style={{ transition: "transform 0.15s", transform: open ? "rotate(180deg)" : "none", opacity: 0.4, flexShrink: 0 }}>
          <path d="M1 1l3 3 3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -4, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4, scale: 0.97 }} transition={{ duration: 0.1 }}
            style={{ position: "absolute", top: "calc(100% + 6px)", left: 0, right: 0, zIndex: 300, background: "#18181b", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, boxShadow: "0 12px 40px rgba(0,0,0,0.7)", padding: 4, minWidth: "100%" }}>
            {options.map(o => (
              <div key={o.id} onClick={() => { onChange(o.id); setOpen(false); }}
                style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px", borderRadius: 7, cursor: "pointer", background: o.id === value ? "rgba(255,255,255,0.06)" : "transparent", color: "rgba(255,255,255,0.7)", fontSize: 13 }}
                onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.07)"}
                onMouseLeave={e => e.currentTarget.style.background = o.id === value ? "rgba(255,255,255,0.06)" : "transparent"}>
                <span>{o.label}</span>
                {o.id === value && <span style={{ color: GOLD, fontSize: 11 }}>✓</span>}
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── Field wrapper ── */
function Field({ label, children }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={{ fontSize: 11, fontWeight: 500, color: "rgba(255,255,255,0.4)", letterSpacing: "0.05em", textTransform: "uppercase" }}>{label}</span>
      {children}
    </div>
  );
}

/* ── Confirm popover ── */
function ConfirmPopover({ message, onConfirm, onCancel }) {
  const ref = useRef();
  useEffect(() => {
    const fn = e => { if (ref.current && !ref.current.contains(e.target)) onCancel(); };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, [onCancel]);
  return (
    <motion.div ref={ref} initial={{ opacity: 0, scale: 0.93, y: -4 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.93, y: -4 }} transition={{ duration: 0.11 }}
      style={{ position: "absolute", right: 0, top: "calc(100% + 8px)", zIndex: 400, background: "#18181b", border: "1px solid rgba(220,60,60,0.3)", borderRadius: 10, padding: "13px 15px", width: 220, boxShadow: "0 10px 40px rgba(0,0,0,0.7)" }}>
      <p style={{ margin: "0 0 10px", fontSize: 12, color: "rgba(255,255,255,0.5)", lineHeight: 1.5 }}>{message}</p>
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={onCancel} style={{ flex: 1, padding: "6px 0", borderRadius: 7, cursor: "pointer", background: "transparent", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.45)", fontSize: 12 }}>Cancel</button>
        <button onClick={onConfirm} style={{ flex: 1, padding: "6px 0", borderRadius: 7, cursor: "pointer", background: "rgba(220,60,60,0.15)", border: "1px solid rgba(220,60,60,0.3)", color: "#f47373", fontSize: 12, fontWeight: 600 }}>Delete</button>
      </div>
    </motion.div>
  );
}

/* ── Proof row card ── */
function ProofRow({ proof, onEdit, onDelete }) {
  const [hovered, setHovered] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const cat = CATEGORIES.find(c => c.id === proof.category_id);

  return (
    <motion.div initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2 }}
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 16px", borderBottom: "1px solid rgba(255,255,255,0.05)", background: hovered ? "rgba(255,255,255,0.02)" : "transparent", transition: "background 0.12s" }}>

      {/* Thumbnail */}
      <div style={{ width: 52, height: 52, borderRadius: 9, overflow: "hidden", flexShrink: 0, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        {proof.image_urls?.length > 0
          ? <img src={proof.image_urls[0]} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          : <span style={{ fontSize: 20, opacity: 0.2 }}>🖼</span>}
      </div>

      {/* Info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: "#fff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 300 }}>{proof.title}</span>
          <StatusBadge status={proof.status} />
          {cat && <CatChip label={cat.label} />}
        </div>
        {proof.description && <p style={{ margin: 0, fontSize: 12, color: "rgba(255,255,255,0.3)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 480 }}>{proof.description}</p>}
        {Array.isArray(proof.tags) && proof.tags.length > 0 && (
          <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 5 }}>
            {proof.tags.slice(0, 4).map(t => (
              <span key={t} style={{ fontSize: 10, fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.25)", padding: "1px 7px", borderRadius: 20, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}>#{t}</span>
            ))}
          </div>
        )}
      </div>

      {/* Actions */}
      <div style={{ display: "flex", gap: 7, alignItems: "center", flexShrink: 0, opacity: hovered || confirmDelete ? 1 : 0.2, transition: "opacity 0.15s" }}>
        <button onClick={() => onEdit(proof)} style={{ padding: "5px 12px", borderRadius: 7, cursor: "pointer", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.5)", fontSize: 11, fontFamily: "'DM Mono', monospace" }}>edit</button>
        <div style={{ position: "relative" }}>
          <button onClick={() => setConfirmDelete(true)} style={{ padding: "5px 12px", borderRadius: 7, cursor: "pointer", background: "rgba(220,60,60,0.07)", border: "1px solid rgba(220,60,60,0.15)", color: "#f47373", fontSize: 11, fontFamily: "'DM Mono', monospace" }}>del</button>
          <AnimatePresence>
            {confirmDelete && <ConfirmPopover message={`Delete "${proof.title}"? This cannot be undone.`} onConfirm={() => { setConfirmDelete(false); onDelete(proof); }} onCancel={() => setConfirmDelete(false)} />}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}

const getPublicIdFromUrl = (url) => {
  if (!url || !url.includes("cloudinary.com")) return null;
  try {
    const parts = url.split("/");
    const idx = parts.indexOf("upload");
    if (idx === -1) return null;
    return parts.slice(idx + 2).join("/").replace(/\.[^/.]+$/, "");
  } catch { return null; }
};

const deleteFromCloudinary = async (publicId) => {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
  const apiKey = import.meta.env.VITE_CLOUDINARY_API_KEY;
  const apiSecret = import.meta.env.VITE_CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return;
  const timestamp = Math.round(Date.now() / 1000);
  try {
    const msgBuffer = new TextEncoder().encode(`public_id=${publicId}&timestamp=${timestamp}${apiSecret}`);
    const hashBuffer = await window.crypto.subtle.digest("SHA-1", msgBuffer);
    const signature = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, "0")).join("");
    const fd = new FormData();
    fd.append("public_id", publicId); fd.append("api_key", apiKey);
    fd.append("timestamp", String(timestamp)); fd.append("signature", signature);
    await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, { method: "POST", body: fd });
  } catch { }
};

const extractTagsFromLinks = (text) => {
  if (!text) return [];
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const urls = text.match(urlRegex);
  if (!urls) return [];

  const tags = [];
  urls.forEach(u => {
    try {
      const cleanUrlStr = u.replace(/[.,)\]"';\s]+$/, "");
      const url = new URL(cleanUrlStr);
      let domain = url.hostname.replace("www.", "");
      
      const parts = domain.split(".");
      if (parts.length >= 2) {
        const mainDomain = parts[parts.length - 2];
        if (mainDomain && mainDomain.length > 2 && !["com", "net", "org", "co", "io", "gov", "edu"].includes(mainDomain)) {
          tags.push(mainDomain);
        }
      }
      
      if (/twitter\.com|x\.com/.test(domain)) {
        tags.push("twitter");
        tags.push("social");
      } else if (/youtube\.com|youtu\.be/.test(domain)) {
        tags.push("youtube");
        tags.push("video");
      } else if (/spotify\.com/.test(domain)) {
        tags.push("spotify");
        tags.push("audio");
      } else if (/instagram\.com/.test(domain)) {
        tags.push("instagram");
        tags.push("social");
      } else if (/facebook\.com/.test(domain)) {
        tags.push("facebook");
        tags.push("social");
      } else if (/github\.com/.test(domain)) {
        tags.push("github");
        tags.push("developer");
      } else if (/reddit\.com/.test(domain)) {
        tags.push("reddit");
        tags.push("community");
      }
      
      const pathParts = url.pathname.split("/").filter(p => p.length > 3 && !/^\d+$/.test(p));
      pathParts.forEach(part => {
        const clean = part.toLowerCase().replace(/[^a-z0-9]/g, "").substring(0, 15);
        if (clean && clean.length > 3 && !["status", "watch", "channel", "users", "user", "embed"].includes(clean)) {
          tags.push(clean);
        }
      });
    } catch { }
  });

  return [...new Set(tags)];
};

const extractYoutubeId = (urlOrId) => {
  if (!urlOrId) return "";
  const trimmed = urlOrId.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  
  try {
    const url = new URL(trimmed);
    if (url.hostname.includes("youtube.com")) {
      return url.searchParams.get("v") || "";
    } else if (url.hostname.includes("youtu.be")) {
      return url.pathname.slice(1) || "";
    }
  } catch {
    const reg = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
    const match = trimmed.match(reg);
    if (match) return match[1];
  }
  return trimmed;
};

const autoExtractFromForm = (description, youtubeIds, currentTags) => {
  const tagsSet = new Set(
    currentTags.split(",")
      .map(t => t.trim().toLowerCase())
      .filter(Boolean)
  );

  const rawYoutubeParts = youtubeIds.split(",");
  const cleanIds = [];
  
  rawYoutubeParts.forEach(part => {
    const trimmed = part.trim();
    if (!trimmed) return;
    const cleanId = extractYoutubeId(trimmed);
    if (cleanId) {
      cleanIds.push(cleanId);
      tagsSet.add("youtube");
      tagsSet.add("video");
    }
    if (trimmed.includes("http")) {
      const extracted = extractTagsFromLinks(trimmed);
      extracted.forEach(t => tagsSet.add(t));
    }
  });

  const extractedFromDesc = extractTagsFromLinks(description);
  extractedFromDesc.forEach(t => tagsSet.add(t));

  return {
    cleanYoutubeIds: cleanIds.join(", "),
    tags: [...tagsSet].join(", ")
  };
};

/* ══════════════════════════════════════════
   MAIN
   ══════════════════════════════════════════ */
export function Proofs() {
  useFonts();
  const { showSuccess, showError } = useToast();

  const [proofs, setProofs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [editingProof, setEditingProof] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [imageUrls, setImageUrls] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        const res = await databases.listDocuments(DATABASE_ID, COLLECTION_ID);
        setProofs(res.documents);
      } catch (err) { showError("Failed to load proofs: " + err.message); }
      finally { setLoading(false); }
    })();
  }, []);

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const workerUrl = import.meta.env.VITE_WORKER_UPLOAD_URL;
    if (!workerUrl) { showError("Cloudflare Worker URL is missing in .env"); return; }
    setUploading(true);
    const fd = new FormData(); fd.append("file", file);
    try {
      const res = await fetch(workerUrl, { method: "POST", body: fd });
      const data = await res.json();
      if (data.secure_url) { setImageUrls(p => [...p, data.secure_url]); showSuccess("Image uploaded!"); }
      else throw new Error("No URL returned");
    } catch (err) { showError("Upload failed: " + err.message); }
    finally { setUploading(false); }
  };

  const handleEdit = (proof) => {
    setEditingProof(proof);
    setForm({
      title: proof.title || "", description: proof.description || "",
      tags: Array.isArray(proof.tags) ? proof.tags.join(", ") : proof.tags || "",
      youtubeIds: Array.isArray(proof.youtube_ids) ? proof.youtube_ids.join(", ") : proof.youtube_ids || "",
      status: proof.status || "published", category_id: proof.category_id || "general",
    });
    setImageUrls(Array.isArray(proof.image_urls) ? proof.image_urls : []);
    setIsCreating(true);
    setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 50);
  };

  const handleAutoExtract = (showAlert = true) => {
    const result = autoExtractFromForm(form.description, form.youtubeIds, form.tags);
    setForm(f => ({
      ...f,
      tags: result.tags,
      youtubeIds: result.cleanYoutubeIds
    }));
    if (showAlert) showSuccess("Auto-extracted tags & clean YouTube IDs!");
  };

  const handleAutoExtractOnBlur = () => {
    const hasLink = /https?:\/\/[^\s]+/.test(form.description) || form.youtubeIds.includes("http") || form.youtubeIds.includes("/");
    if (hasLink) {
      const result = autoExtractFromForm(form.description, form.youtubeIds, form.tags);
      setForm(f => ({
        ...f,
        tags: result.tags,
        youtubeIds: result.cleanYoutubeIds
      }));
    }
  };

  const resetForm = () => {
    // Delete any newly uploaded (unsaved) images from Cloudinary before resetting
    imageUrls.forEach(url => {
      const wasSaved = editingProof && Array.isArray(editingProof.image_urls) && editingProof.image_urls.includes(url);
      if (!wasSaved) {
        const pid = getPublicIdFromUrl(url);
        if (pid) deleteFromCloudinary(pid);
      }
    });

    setIsCreating(false);
    setEditingProof(null);
    setForm(EMPTY_FORM);
    setImageUrls([]);
  };

  const handleRemoveImage = (index) => {
    const urlToRemove = imageUrls[index];
    const wasSaved = editingProof && Array.isArray(editingProof.image_urls) && editingProof.image_urls.includes(urlToRemove);
    setImageUrls(p => p.filter((_, x) => x !== index));
    if (!wasSaved) {
      const pid = getPublicIdFromUrl(urlToRemove);
      if (pid) deleteFromCloudinary(pid);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) { showError("Title is required."); return; }
    const tagsArr = form.tags.split(",").map(t => t.trim()).filter(Boolean);
    const youtubeArr = form.youtubeIds.split(",").map(t => t.trim()).filter(Boolean);
    const payload = { title: form.title.trim(), slug: generateSlug(form.title), description: form.description.trim(), image_urls: imageUrls, youtube_ids: youtubeArr, tags: tagsArr, category_id: form.category_id || "general", status: form.status, is_featured: false, created_at: editingProof ? editingProof.created_at : new Date().toISOString() };
    setSaving(true);
    try {
      if (editingProof) {
        const updated = await databases.updateDocument(DATABASE_ID, COLLECTION_ID, editingProof.$id, payload);
        setProofs(p => p.map(x => x.$id === updated.$id ? updated : x));
        showSuccess("Proof updated!");
        
        // Delete removed images from Cloudinary
        if (Array.isArray(editingProof.image_urls)) {
          const removedImages = editingProof.image_urls.filter(url => !imageUrls.includes(url));
          removedImages.forEach(url => {
            const pid = getPublicIdFromUrl(url);
            if (pid) deleteFromCloudinary(pid);
          });
        }
      } else {
        const created = await databases.createDocument(DATABASE_ID, COLLECTION_ID, ID.unique(), payload);
        setProofs(p => [created, ...p]);
        showSuccess("Proof published!");
      }
      clearCache("archive"); clearCache("home"); clearCache("proof");
      setImageUrls([]);
      resetForm();
    } catch (err) { showError("Failed to save: " + err.message); }
    finally { setSaving(false); }
  };

  const handleDelete = async (proof) => {
    try {
      await databases.deleteDocument(DATABASE_ID, COLLECTION_ID, proof.$id);
      setProofs(p => p.filter(x => x.$id !== proof.$id));
      clearCache("archive"); clearCache("home"); clearCache(`proof::${proof.$id}`);
      showSuccess("Proof deleted.");

      // Delete images from Cloudinary
      if (Array.isArray(proof.image_urls)) {
        proof.image_urls.forEach(url => {
          const pid = getPublicIdFromUrl(url);
          if (pid) deleteFromCloudinary(pid);
        });
      }
    } catch (err) { showError("Failed to delete: " + err.message); }
  };

  const filtered = proofs.filter(p => {
    const q = searchQuery.toLowerCase();
    const matchQ = !q || p.title?.toLowerCase().includes(q) || (Array.isArray(p.tags) && p.tags.some(t => t.toLowerCase().includes(q)));
    const matchS = statusFilter === "all" || p.status === statusFilter;
    return matchQ && matchS;
  });

  const statusFilterOptions = [{ id: "all", label: "All" }, ...STATUSES.map(s => ({ id: s.id, label: s.label }))];

  return (
    <div style={{ fontFamily: "'Inter', system-ui, sans-serif", color: "#fff", minHeight: "100vh", background: "linear-gradient(160deg, #0e0e10 0%, #111113 100%)", padding: "clamp(20px,4vw,40px) clamp(16px,4vw,32px)" }}>
      <div style={{ maxWidth: 860, margin: "0 auto" }}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, marginBottom: 28, flexWrap: "wrap" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: GOLD }} />
              <h1 style={{ margin: 0, fontFamily: "'Instrument Serif', serif", fontSize: "clamp(22px,4vw,30px)", fontWeight: 400 }}>Manage Proofs</h1>
            </div>
            <p style={{ margin: "0 0 0 18px", fontSize: 12, color: "rgba(255,255,255,0.3)", fontFamily: "'DM Mono', monospace" }}>{proofs.length} proof{proofs.length !== 1 ? "s" : ""} in archive</p>
          </div>
          <button
            onClick={() => { resetForm(); setIsCreating(p => !p); }}
            style={{ display: "inline-flex", alignItems: "center", gap: 7, padding: "9px 20px", borderRadius: 9, cursor: "pointer", background: isCreating ? GOLD_DIM : GOLD, border: `1.5px solid ${GOLD}`, color: isCreating ? GOLD : "#111", fontSize: 13, fontWeight: 600, transition: "all 0.15s" }}>
            {isCreating ? "✕ Cancel" : "+ Add Proof"}
          </button>
        </div>

        {/* Create / Edit form */}
        <AnimatePresence>
          {isCreating && (
            <motion.div key="form" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}
              style={{ background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.08)", borderLeft: `3px solid ${GOLD}`, borderRadius: 12, padding: "20px 22px", marginBottom: 20 }}>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
                <span style={{ fontSize: 10, fontFamily: "'DM Mono', monospace", letterSpacing: "0.1em", color: GOLD, textTransform: "uppercase" }}>{editingProof ? "Edit Proof" : "New Proof"}</span>
                <button onClick={resetForm} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.3)", cursor: "pointer", fontSize: 20, lineHeight: 1, padding: 0 }}>×</button>
              </div>

              <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {/* Row 1: Title + Category + Status */}
                <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 12 }}>
                  <Field label="Title *">
                    <FInput value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g. Global Twitter Trend #1" required />
                  </Field>
                  <Field label="Category">
                    <Dropdown value={form.category_id} options={CATEGORIES.map(c => ({ id: c.id, label: c.label }))} onChange={v => setForm(f => ({ ...f, category_id: v }))} />
                  </Field>
                  <Field label="Status">
                    <Dropdown value={form.status} options={STATUSES.map(s => ({ id: s.id, label: s.label }))} onChange={v => setForm(f => ({ ...f, status: v }))} />
                  </Field>
                </div>

                {/* Description */}
                <Field label="Description">
                  <FTextarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Details about this proof…" onBlur={handleAutoExtractOnBlur} />
                </Field>

                {/* Tags + YouTube */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <Field label="Tags (comma-separated)">
                    <FInput value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} placeholder="achievement, milestone…" />
                  </Field>
                  <Field label="YouTube IDs (comma-separated)">
                    <FInput value={form.youtubeIds} onChange={e => setForm(f => ({ ...f, youtubeIds: e.target.value }))} placeholder="dQw4w9WgXcQ, abc123…" onBlur={handleAutoExtractOnBlur} />
                  </Field>
                  <div style={{ display: "flex", justifyContent: "flex-end", marginTop: -6, gridColumn: "span 2" }}>
                    <button type="button" onClick={() => handleAutoExtract(true)}
                      style={{ background: "rgba(232, 184, 75, 0.08)", border: "1px solid rgba(232, 184, 75, 0.25)", borderRadius: 6, color: GOLD, fontSize: 10, fontFamily: "'DM Mono', monospace", padding: "4px 8px", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4, transition: "all 0.15s" }}
                      onMouseEnter={e => { e.currentTarget.style.background = "rgba(232, 184, 75, 0.15)"; e.currentTarget.style.borderColor = GOLD; }}
                      onMouseLeave={e => { e.currentTarget.style.background = "rgba(232, 184, 75, 0.08)"; e.currentTarget.style.borderColor = "rgba(232, 184, 75, 0.25)"; }}>
                      ✨ Auto-Extract Tags & IDs from Links
                    </button>
                  </div>
                </div>

                {/* Image upload */}
                <Field label="Media">
                  <div style={{ display: "flex", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
                    <label style={{
                      display: "inline-flex", alignItems: "center", gap: 8, padding: "8px 16px",
                      borderRadius: 8, cursor: uploading ? "not-allowed" : "pointer",
                      background: "transparent", border: "1px dashed rgba(255,255,255,0.18)",
                      color: "rgba(255,255,255,0.45)", fontSize: 12, transition: "all 0.15s",
                    }}>
                      <input type="file" accept="image/*" onChange={handleImageUpload} disabled={uploading} style={{ display: "none" }} />
                      {uploading ? <><Spinner size={12} /> uploading…</> : "🖼 upload image"}
                    </label>
                    {imageUrls.map((url, i) => (
                      <div key={i} style={{ position: "relative", width: 56, height: 56, borderRadius: 8, overflow: "hidden", border: "1px solid rgba(255,255,255,0.1)", flexShrink: 0 }}>
                        <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        <button type="button" onClick={() => handleRemoveImage(i)}
                          style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.65)", border: "none", cursor: "pointer", color: "#f47373", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center", opacity: 0, transition: "opacity 0.15s" }}
                          onMouseEnter={e => e.currentTarget.style.opacity = 1}
                          onMouseLeave={e => e.currentTarget.style.opacity = 0}>✕</button>
                      </div>
                    ))}
                  </div>
                </Field>

                {/* Submit */}
                <button type="submit" disabled={saving || uploading}
                  style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 8, padding: "10px 24px", borderRadius: 9, cursor: saving ? "not-allowed" : "pointer", background: saving ? GOLD_DIM : GOLD, border: `1.5px solid ${GOLD}`, color: saving ? GOLD : "#111", fontSize: 13, fontWeight: 600, opacity: saving || uploading ? 0.8 : 1, transition: "all 0.15s" }}>
                  {saving ? <><Spinner size={13} color="#111" /> {editingProof ? "Saving…" : "Publishing…"}</> : editingProof ? "Save Changes" : "Publish Proof"}
                </button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* List card */}
        <div style={{ background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.08)", borderLeft: `3px solid ${GOLD}`, borderRadius: 12, overflow: "visible" }}>
          {/* Toolbar */}
          <div style={{ display: "flex", gap: 10, padding: "12px 16px", borderBottom: "1px solid rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.02)", flexWrap: "wrap", alignItems: "center", borderRadius: "9px 9px 0 0" }}>
            {/* Search */}
            <div style={{ position: "relative", flex: 1, minWidth: 180 }}>
              <span style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: searchFocused ? GOLD : "rgba(255,255,255,0.25)", fontSize: 14, pointerEvents: "none", transition: "color 0.15s" }}>⌕</span>
              <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} onFocus={() => setSearchFocused(true)} onBlur={() => setSearchFocused(false)} placeholder="Search proofs…"
                style={{ ...inputBase, padding: "7px 12px 7px 30px", borderColor: searchFocused ? GOLD : "rgba(255,255,255,0.1)" }} />
            </div>
            {/* Status filter */}
            <div style={{ width: 130 }}>
              <Dropdown value={statusFilter} options={statusFilterOptions} onChange={setStatusFilter} />
            </div>
            <span style={{ fontSize: 11, fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.2)", whiteSpace: "nowrap" }}>{filtered.length} / {proofs.length}</span>
          </div>

          {/* Column header */}
          {!loading && filtered.length > 0 && (
            <div style={{ display: "flex", padding: "7px 16px", background: "rgba(255,255,255,0.015)", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
              <span style={{ flex: 1, fontSize: 10, fontFamily: "'DM Mono', monospace", letterSpacing: "0.1em", color: "rgba(255,255,255,0.18)", textTransform: "uppercase" }}>Proof</span>
              <span style={{ fontSize: 10, fontFamily: "'DM Mono', monospace", letterSpacing: "0.1em", color: "rgba(255,255,255,0.18)", textTransform: "uppercase" }}>Actions</span>
            </div>
          )}

          {/* Body */}
          {loading ? (
            <div style={{ padding: 56, display: "flex", justifyContent: "center", alignItems: "center", gap: 12 }}>
              <Spinner size={20} /><span style={{ fontFamily: "'DM Mono', monospace", fontSize: 12, color: "rgba(255,255,255,0.3)", letterSpacing: "0.08em" }}>loading proofs…</span>
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: 56, textAlign: "center" }}>
              <p style={{ margin: 0, fontSize: 28, opacity: 0.12 }}>◎</p>
              <p style={{ margin: "10px 0 0", fontSize: 13, color: "rgba(255,255,255,0.3)" }}>{searchQuery || statusFilter !== "all" ? "No proofs match your filters." : "No proofs yet. Add one to get started."}</p>
            </div>
          ) : (
            filtered.map(proof => <ProofRow key={proof.$id} proof={proof} onEdit={handleEdit} onDelete={handleDelete} />)
          )}
        </div>

        {!loading && filtered.length > 0 && (
          <p style={{ marginTop: 12, textAlign: "right", fontSize: 11, fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.13)" }}>hover a row to reveal actions</p>
        )}
      </div>
    </div>
  );
}