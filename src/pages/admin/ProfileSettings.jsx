import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useAuthStore } from "@/store/useAuthStore";
import { databases, ID } from "@/lib/appwrite";
import {
  Loader2, Camera, Share2, Check, AlertTriangle,
  Upload, Award, Clock, X, User, FileText
} from "lucide-react";
import { Permission, Role, Query } from "appwrite";
import { CoverCropModal } from "@/components/profile/CoverCropModal";

/* ─────────────────────────────────────────
   Google Fonts: Barlow Condensed (display) + DM Sans (body)
───────────────────────────────────────── */
const FONT_IMPORT = `
  @import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;600;700;800&family=DM+Sans:wght@400;500;600&display=swap');
  
  :root {
    --red: #D0021B;
    --red-dark: #a80015;
    --bg: #0c0c0c;
    --surface: #151515;
    --surface2: #1c1c1c;
    --border: #272727;
    --border-hover: #3a3a3a;
    --text: #f0f0f0;
    --text-muted: #777;
    --text-dim: #444;
    --font-display: 'Barlow Condensed', sans-serif;
    --font-body: 'DM Sans', sans-serif;
    --radius: 8px;
    --radius-sm: 4px;
    --transition: 0.18s ease;
  }

  .ps-wrap * { box-sizing: border-box; }
  .ps-wrap input, .ps-wrap textarea { font-family: var(--font-body); }
  .ps-wrap input::placeholder, .ps-wrap textarea::placeholder { color: var(--text-dim); }

  .ps-input {
    width: 100%;
    background: var(--surface2);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    color: var(--text);
    font-family: var(--font-body);
    font-size: 14px;
    padding: 11px 14px;
    outline: none;
    transition: border-color var(--transition), box-shadow var(--transition);
    line-height: 1.4;
  }
  .ps-input:focus {
    border-color: var(--red);
    box-shadow: 0 0 0 3px rgba(208,2,27,0.12);
  }
  .ps-input:disabled {
    background: #101010;
    color: var(--text-dim);
    cursor: not-allowed;
  }
  .ps-textarea {
    resize: vertical;
    min-height: 96px;
  }

  .ps-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    font-family: var(--font-display);
    font-weight: 700;
    font-size: 15px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    padding: 13px 28px;
    border: none;
    border-radius: var(--radius-sm);
    cursor: pointer;
    transition: background var(--transition), opacity var(--transition), transform 0.1s;
  }
  .ps-btn:active { transform: scale(0.98); }
  .ps-btn:disabled { opacity: 0.45; cursor: not-allowed; pointer-events: none; }
  .ps-btn-primary { background: var(--red); color: #fff; }
  .ps-btn-primary:hover { background: var(--red-dark); }
  .ps-btn-ghost { background: transparent; border: 1px solid var(--border); color: var(--text-muted); }
  .ps-btn-ghost:hover { border-color: var(--border-hover); color: var(--text); }
  .ps-btn-full { width: 100%; }

  .ps-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    overflow: hidden;
  }
  .ps-card-header {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 16px 20px;
    border-bottom: 1px solid var(--border);
  }
  .ps-card-body { padding: 20px; }

  .ps-label {
    display: block;
    font-family: var(--font-body);
    font-size: 12px;
    font-weight: 600;
    color: var(--text-muted);
    margin-bottom: 6px;
    letter-spacing: 0.01em;
  }

  /* Social row card */
  .ps-social-row {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 14px 16px;
    background: var(--surface2);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    transition: border-color var(--transition);
  }
  .ps-social-row:focus-within {
    border-color: var(--red);
    box-shadow: 0 0 0 3px rgba(208,2,27,0.08);
  }
  .ps-social-icon-wrap {
    width: 36px;
    height: 36px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .ps-social-row input {
    background: transparent;
    border: none;
    outline: none;
    flex: 1;
    font-family: var(--font-body);
    font-size: 13.5px;
    color: var(--text);
    min-width: 0;
  }
  .ps-social-row input::placeholder { color: var(--text-dim); }

  /* Proof upload zone */
  .ps-upload-zone {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 130px;
    border: 1.5px dashed var(--border);
    border-radius: var(--radius-sm);
    cursor: pointer;
    transition: border-color var(--transition), background var(--transition);
    background: var(--surface2);
  }
  .ps-upload-zone:hover {
    border-color: var(--red);
    background: rgba(208,2,27,0.04);
  }

  /* History item */
  .ps-history-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 11px 14px;
    background: var(--surface2);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    transition: border-color var(--transition);
  }
  .ps-history-item:hover { border-color: var(--border-hover); }

  .ps-badge {
    font-family: var(--font-display);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    padding: 3px 9px;
    border-radius: 30px;
    flex-shrink: 0;
  }
  .ps-badge-pending { background: rgba(255,170,0,0.12); color: #ffaa00; border: 1px solid rgba(255,170,0,0.25); }
  .ps-badge-approved { background: rgba(0,190,90,0.12); color: #00be5a; border: 1px solid rgba(0,190,90,0.25); }
  .ps-badge-rejected { background: rgba(208,2,27,0.12); color: #ff4455; border: 1px solid rgba(208,2,27,0.25); }

  /* Alert */
  .ps-alert {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 13px 16px;
    border-radius: var(--radius-sm);
    font-family: var(--font-body);
    font-size: 13px;
    line-height: 1.5;
  }
  .ps-alert-success { background: rgba(0,190,90,0.08); border: 1px solid rgba(0,190,90,0.22); color: #00be5a; }
  .ps-alert-error { background: rgba(208,2,27,0.08); border: 1px solid rgba(208,2,27,0.22); color: #ff4455; }

  /* Crop modal */
  .ps-modal-overlay {
    position: fixed; inset: 0; z-index: 9999;
    background: rgba(0,0,0,0.88);
    backdrop-filter: blur(4px);
    display: flex; align-items: center; justify-content: center;
    padding: 16px;
  }
  .ps-modal {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 28px 24px;
    width: 100%;
    max-width: 380px;
    position: relative;
  }
  .ps-modal-accent {
    position: absolute; top: 0; left: 0; right: 0; height: 3px;
    background: var(--red); border-radius: var(--radius) var(--radius) 0 0;
  }

  /* Avatar hover */
  .ps-avatar-overlay {
    position: absolute; inset: 0; border-radius: 50%;
    background: rgba(208,2,27,0.8);
    display: flex; align-items: center; justify-content: center;
    opacity: 0; transition: opacity var(--transition); cursor: pointer;
  }
  .ps-avatar-wrap:hover .ps-avatar-overlay { opacity: 1; }

  /* Section header icon */
  .ps-section-icon {
    width: 30px; height: 30px;
    background: var(--red);
    border-radius: 6px;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0;
  }

  /* Spin */
  @keyframes ps-spin { to { transform: rotate(360deg); } }
  .ps-spin { animation: ps-spin 0.9s linear infinite; }

  /* Range input */
  .ps-range {
    width: 100%;
    accent-color: var(--red);
    cursor: pointer;
  }

  /* Scrollbar */
  .ps-scroll::-webkit-scrollbar { width: 4px; }
  .ps-scroll::-webkit-scrollbar-track { background: transparent; }
  .ps-scroll::-webkit-scrollbar-thumb { background: var(--border); border-radius: 4px; }
  .ps-scroll::-webkit-scrollbar-thumb:hover { background: var(--red); }

  @media (max-width: 560px) {
    .ps-card-body { padding: 16px; }
    .ps-card-header { padding: 13px 16px; }
  }
`;

/* ─────────────────────────────────────────
   Icon components — clean line style
───────────────────────────────────────── */
function InstagramIcon({ size = 18, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="20" x="2" y="2" rx="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}
function TwitterIcon({ size = 18, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
    </svg>
  );
}
function DiscordIcon({ size = 18, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 127.14 96.36" fill={color}>
      <path d="M107.7,8.07A105.15,105.15,0,0,0,77.26,0a77.19,77.19,0,0,0-3.3,6.83A96.67,96.67,0,0,0,53.22,6.83,77.19,77.19,0,0,0,49.88,0,105.15,105.15,0,0,0,19.44,8.07C3.66,31.58-1.95,54.65,1,77.53a107.84,107.84,0,0,0,32,16.15,86.39,86.39,0,0,0,6.85-11.11,68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.65-2a75.58,75.58,0,0,0,71,0c.85.68,1.74,1.36,2.65,2a68.28,68.28,0,0,1-10.85,5.18,86.78,86.78,0,0,0,6.85,11.11,107.84,107.84,0,0,0,32-16.15C129.66,48.24,123.63,25.41,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53S36.18,40.36,42.45,40.36,53.83,46,53.83,53,48.72,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.24,60,73.24,53S78.41,40.36,84.69,40.36,96.07,46,96.07,53,91,65.69,84.69,65.69Z" />
    </svg>
  );
}
function RedditIcon({ size = 18, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill={color}>
      <path d="M17.16,8.74a2.21,2.21,0,0,0-3.66-1.57,11.89,11.89,0,0,0-5.18-1.63l1.1-3.46,3,1a1.64,1.64,0,1,0,1.63-1.63,1.62,1.62,0,0,0-1.55,1.15l-3.26-1.07a.4.4,0,0,0-.49.25L7.49,6.07A11.9,11.9,0,0,0,2.5,7.17,2.21,2.21,0,0,0,1,10.74c0,.08,0,.16,0,.24a4.91,4.91,0,0,0,2.15,3.9c-.06.27-.1.55-.1.83C3,18.06,6.15,20,10,20s7-1.94,7-4.29c0-.28,0-.56-.1-.83A4.91,4.91,0,0,0,19,11c0-.08,0-.16,0-.24A2.22,2.22,0,0,0,17.16,8.74ZM6.67,11.39A1.33,1.33,0,1,1,8,12.72,1.33,1.33,0,0,1,6.67,11.39Zm7.19,3.78c-1.12,1.12-3.23,1.21-3.86,1.21s-2.74-.09-3.86-1.21a.34.34,0,1,1,.48-.48c.91.91,2.69,1,3.38,1s2.47-.09,3.38-1a.34.34,0,1,1,.48.48Zm-.52-2.45A1.33,1.33,0,1,1,14.67,11.39,1.33,1.33,0,0,1,13.34,12.72Z" />
    </svg>
  );
}

/* ─────────────────────────────────────────
   Appwrite config
───────────────────────────────────────── */
const DATABASE_ID = "nakli_bkp_db";
const COLLECTION_ID = "users";
const CONCERT_COLL = "concert_proofs";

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

/* ─────────────────────────────────────────
   Sub-components
───────────────────────────────────────── */
function SectionCard({ icon: Icon, title, subtitle, children }) {
  return (
    <div className="ps-card">
      <div className="ps-card-header">
        <div className="ps-section-icon">
          <Icon size={15} color="#fff" />
        </div>
        <div>
          <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 18, letterSpacing: "0.04em", color: "var(--text)", textTransform: "uppercase" }}>
            {title}
          </div>
          {subtitle && <div style={{ fontFamily: "var(--font-body)", fontSize: 12, color: "var(--text-muted)", marginTop: 1 }}>{subtitle}</div>}
        </div>
      </div>
      <div className="ps-card-body">{children}</div>
    </div>
  );
}

function FieldGroup({ label, hint, children }) {
  return (
    <div>
      {label && <label className="ps-label">{label}</label>}
      {children}
      {hint && <p style={{ fontSize: 11, color: "var(--text-dim)", marginTop: 4, fontFamily: "var(--font-body)" }}>{hint}</p>}
    </div>
  );
}

function SocialRow({ icon: Icon, iconBg, label, value, onChange, placeholder }) {
  return (
    <div className="ps-social-row">
      <div className="ps-social-icon-wrap" style={{ background: iconBg }}>
        <Icon size={17} color="#fff" />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 10, fontFamily: "var(--font-display)", fontWeight: 700, letterSpacing: "0.06em", color: "var(--text-muted)", textTransform: "uppercase", marginBottom: 2 }}>{label}</div>
        <input
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          style={{ background: "transparent", border: "none", outline: "none", width: "100%", fontFamily: "var(--font-body)", fontSize: 13.5, color: "var(--text)", minWidth: 0 }}
        />
      </div>
    </div>
  );
}

function Alert({ type, text }) {
  if (!text) return null;
  const ok = type === "success";
  return (
    <div className={`ps-alert ${ok ? "ps-alert-success" : "ps-alert-error"}`}>
      {ok ? <Check size={15} style={{ flexShrink: 0, marginTop: 1 }} /> : <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} />}
      <span>{text}</span>
    </div>
  );
}

/* ─────────────────────────────────────────
   Main
───────────────────────────────────────── */
export function ProfileSettings() {
  const { user, setProfile: setGlobalProfile } = useAuthStore();
  const [profile, setProfile] = useState(null);
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [instagram, setInstagram] = useState("");
  const [twitter, setTwitter] = useState("");
  const [discord, setDiscord] = useState("");
  const [reddit, setReddit] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    const container = document.querySelector("main") || 
                      document.querySelector(".dashboard-content") || 
                      document.querySelector(".main-content") || 
                      document.documentElement || 
                      document.body;
    if (container) {
      container.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const [showCoverCropModal, setShowCoverCropModal] = useState(false);
  const [coverCropImageSrc, setCoverCropImageSrc] = useState("");
  const [coverCropFileType, setCoverCropFileType] = useState("image/jpeg");

  const [showName, setShowName] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [proofPreview, setProofPreview] = useState("");
  const [uploadingProof, setUploadingProof] = useState(false);
  const [savingProof, setSavingProof] = useState(false);
  const [proofsHistory, setProofsHistory] = useState([]);

  const [showCropModal, setShowCropModal] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState("");
  const [cropFileType, setCropFileType] = useState("image/jpeg");
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [croppingAndUploading, setCroppingAndUploading] = useState(false);
  const [touchStartDist, setTouchStartDist] = useState(0);
  const [touchStartZoom, setTouchStartZoom] = useState(1);
  const [imgDims, setImgDims] = useState({ width: 192, height: 192 });
  const viewportRef = useRef(null);

  // Inject styles
  useEffect(() => {
    const el = document.createElement("style");
    el.textContent = FONT_IMPORT;
    document.head.appendChild(el);
    return () => document.head.removeChild(el);
  }, []);

  // Fetch profile
  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        setLoading(true);
        const doc = await databases.getDocument(DATABASE_ID, COLLECTION_ID, user.$id);
        setProfile(doc);
        setUsername(doc.username || "");
        setBio(doc.bio || "");
        setAvatarUrl(doc.avatar_url || "");
        setCoverUrl(doc.cover_url || "");
        setInstagram(doc.instagram_link || "");
        setTwitter(doc.twitter_link || "");
        setDiscord(doc.discord_link || "");
        setReddit(doc.reddit_link || "");
      } catch (error) {
        if (error.code === 404) {
          const defaultUsername = user.name.toLowerCase().replace(/[^a-z0-9]/g, "") + Math.floor(Math.random() * 1000);
          try {
            const listAll = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [Query.limit(1)]);
            const newDoc = await databases.createDocument(
              DATABASE_ID, COLLECTION_ID, user.$id,
              { user_id: user.$id, username: defaultUsername, bio: "", avatar_url: "", cover_url: "", role: listAll.total === 0 ? "super_admin" : "user", join_date: new Date().toISOString(), instagram_link: "", twitter_link: "", discord_link: "", reddit_link: "" },
              [Permission.read(Role.any()), Permission.update(Role.user(user.$id)), Permission.delete(Role.user(user.$id))]
            );
            setProfile(newDoc); setGlobalProfile(newDoc); setUsername(defaultUsername); setCoverUrl("");
          } catch { setMessage({ type: "error", text: "Failed to initialize profile." }); }
        } else {
          setMessage({ type: "error", text: error.message || "Failed to load profile." });
        }
      } finally { setLoading(false); }
    })();
  }, [user, setGlobalProfile]);

  // Fetch proofs
  useEffect(() => {
    if (!user) return;
    databases.listDocuments(DATABASE_ID, CONCERT_COLL, [Query.equal("user_id", user.$id), Query.orderDesc("created_at"), Query.limit(20)])
      .then(r => setProofsHistory(r.documents)).catch(console.error);
  }, [user]);

  // Crop handlers
  const handleAvatarUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setCropFileType(file.type || "image/jpeg");
    const reader = new FileReader();
    reader.onload = () => { setCropImageSrc(reader.result); setZoom(1); setPosition({ x: 0, y: 0 }); setShowCropModal(true); };
    reader.readAsDataURL(file);
  };
  const handleImageLoad = (e) => {
    const { naturalWidth: nw, naturalHeight: nh } = e.target;
    const s = 192;
    setImgDims(nw > nh ? { width: s * nw / nh, height: s } : { width: s, height: s * nh / nw });
  };
  const handleMouseDown = (e) => { e.preventDefault(); setIsDragging(true); setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y }); };
  const handleMouseMove = (e) => { if (!isDragging) return; setPosition({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y }); };
  const handleMouseUp = () => setIsDragging(false);
  const handleTouchStart = (e) => {
    if (e.touches.length === 1) { setIsDragging(true); setDragStart({ x: e.touches[0].clientX - position.x, y: e.touches[0].clientY - position.y }); setTouchStartDist(0); }
    else if (e.touches.length === 2) {
      setIsDragging(false);
      const dx = e.touches[0].clientX - e.touches[1].clientX, dy = e.touches[0].clientY - e.touches[1].clientY;
      setTouchStartDist(Math.sqrt(dx * dx + dy * dy)); setTouchStartZoom(zoom);
    }
  };
  const handleTouchMove = (e) => {
    if (e.touches.length === 1 && isDragging) { setPosition({ x: e.touches[0].clientX - dragStart.x, y: e.touches[0].clientY - dragStart.y }); }
    else if (e.touches.length === 2 && touchStartDist > 0) {
      const dx = e.touches[0].clientX - e.touches[1].clientX, dy = e.touches[0].clientY - e.touches[1].clientY;
      setZoom(Math.min(Math.max(touchStartZoom * Math.sqrt(dx * dx + dy * dy) / touchStartDist, 1), 3));
    }
  };
  const handleTouchEnd = () => { setIsDragging(false); setTouchStartDist(0); };
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e) => { e.preventDefault(); setZoom(p => Math.min(Math.max(p + (e.deltaY < 0 ? 0.05 : -0.05), 1), 3)); };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [showCropModal]);

  const handleCropAndSave = async () => {
    const workerUrl = import.meta.env.VITE_WORKER_UPLOAD_URL;
    if (!workerUrl) { setMessage({ type: "error", text: "Upload URL missing." }); setShowCropModal(false); return; }
    setCroppingAndUploading(true);
    try {
      const img = new Image(); img.src = cropImageSrc;
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
      const { naturalWidth: nw, naturalHeight: nh } = img;
      const s = 192;
      const [dispW, dispH] = nw > nh ? [s * nw / nh, s] : [s, s * nh / nw];
      const cs = 256, canvas = document.createElement("canvas");
      canvas.width = canvas.height = cs;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, cs, cs);
      ctx.translate(cs / 2, cs / 2);
      const sf = cs / 192;
      ctx.translate(position.x * sf, position.y * sf);
      ctx.scale(zoom * sf, zoom * sf);
      ctx.drawImage(img, -dispW / 2, -dispH / 2, dispW, dispH);
      const blob = await new Promise(res => canvas.toBlob(res, cropFileType, 0.95));
      if (!blob) throw new Error("Crop failed");
      const fd = new FormData(); fd.append("file", new File([blob], "avatar.jpg", { type: cropFileType }));
      setUploading(true);
      const res = await fetch(workerUrl, { method: "POST", body: fd });
      const data = await res.json();
      if (!data.secure_url) throw new Error("Missing URL");
      const oldUrl = avatarUrl;
      await databases.updateDocument(DATABASE_ID, COLLECTION_ID, user.$id, { avatar_url: data.secure_url });
      setAvatarUrl(data.secure_url);
      const updatedDoc = { ...profile, avatar_url: data.secure_url };
      setProfile(updatedDoc); setGlobalProfile(updatedDoc);
      setMessage({ type: "success", text: "Avatar updated successfully." });
      setShowCropModal(false);
      if (oldUrl) { const pid = getPublicIdFromUrl(oldUrl); if (pid) deleteFromCloudinary(pid); }
    } catch (err) {
      setMessage({ type: "error", text: err.message || "Upload failed." });
    } finally { setCroppingAndUploading(false); setUploading(false); }
  };

  const handleCoverUploadTrigger = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setCoverCropFileType(file.type || "image/jpeg");
    const reader = new FileReader();
    reader.onload = () => {
      setCoverCropImageSrc(reader.result);
      setShowCoverCropModal(true);
    };
    reader.readAsDataURL(file);
  };

  const handleCoverCropConfirm = async (secureUrl) => {
    try {
      setUploading(true);
      const oldUrl = coverUrl;
      await databases.updateDocument(DATABASE_ID, COLLECTION_ID, user.$id, { cover_url: secureUrl });
      setCoverUrl(secureUrl);
      const updatedDoc = { ...profile, cover_url: secureUrl };
      setProfile(updatedDoc);
      setGlobalProfile(updatedDoc);
      setMessage({ type: "success", text: "Cover banner updated successfully." });
      setShowCoverCropModal(false);
      scrollToTop();
      if (oldUrl) {
        const pid = getPublicIdFromUrl(oldUrl);
        if (pid) deleteFromCloudinary(pid);
      }
    } catch (err) {
      setMessage({ type: "error", text: err.message || "Failed to save cover photo." });
      scrollToTop();
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveCover = async () => {
    if (!confirm("Are you sure you want to remove your cover photo?")) return;
    try {
      setUploading(true);
      const oldUrl = coverUrl;
      await databases.updateDocument(DATABASE_ID, COLLECTION_ID, user.$id, { cover_url: "" });
      setCoverUrl("");
      const updatedDoc = { ...profile, cover_url: "" };
      setProfile(updatedDoc);
      setGlobalProfile(updatedDoc);
      setMessage({ type: "success", text: "Cover banner removed." });
      scrollToTop();
      if (oldUrl) {
        const pid = getPublicIdFromUrl(oldUrl);
        if (pid) deleteFromCloudinary(pid);
      }
    } catch (err) {
      setMessage({ type: "error", text: "Failed to remove cover banner." });
      scrollToTop();
    } finally {
      setUploading(false);
    }
  };

  const handleProofUpload = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    const workerUrl = import.meta.env.VITE_WORKER_UPLOAD_URL; if (!workerUrl) return;
    setUploadingProof(true);
    try {
      const fd = new FormData(); fd.append("file", file);
      const res = await fetch(workerUrl, { method: "POST", body: fd });
      const data = await res.json();
      if (data.secure_url) { setProofUrl(data.secure_url); setProofPreview(data.secure_url); }
    } catch (err) { console.error(err); }
    finally { setUploadingProof(false); }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!user || !profile) return;
    if (!username.trim() || username.length < 3) { setMessage({ type: "error", text: "Username must be at least 3 characters." }); return; }
    setSaving(true); setMessage({ type: "", text: "" });
    try {
      const clean = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
      const oldUsername = profile.username;
      const updatedDoc = { ...profile, username: clean, bio: bio.trim(), avatar_url: avatarUrl, cover_url: coverUrl, instagram_link: instagram.trim(), twitter_link: twitter.trim(), discord_link: discord.trim(), reddit_link: reddit.trim() };
      
      // 1. Update primary user profile document
      await databases.updateDocument(DATABASE_ID, COLLECTION_ID, user.$id, { username: clean, bio: updatedDoc.bio, avatar_url: updatedDoc.avatar_url, cover_url: updatedDoc.cover_url, instagram_link: updatedDoc.instagram_link, twitter_link: updatedDoc.twitter_link, discord_link: updatedDoc.discord_link, reddit_link: updatedDoc.reddit_link });

      // 2. If the username changed, propagate to low-frequency public tables to avoid anomalies
      if (clean !== oldUsername) {
        // Propagate to concert_proofs (badges)
        try {
          const proofs = await databases.listDocuments(DATABASE_ID, CONCERT_COLL, [
            Query.equal("user_id", user.$id),
            Query.limit(100)
          ]);
          for (const doc of proofs.documents) {
            await databases.updateDocument(DATABASE_ID, CONCERT_COLL, doc.$id, { username: clean });
          }
        } catch (err) {
          console.warn("Failed to propagate username to concert_proofs:", err);
        }

        // Propagate to artworks (gallery)
        try {
          const artworks = await databases.listDocuments(DATABASE_ID, "artworks", [
            Query.equal("user_id", user.$id),
            Query.limit(100)
          ]);
          for (const doc of artworks.documents) {
            await databases.updateDocument(DATABASE_ID, "artworks", doc.$id, { username: clean });
          }
        } catch (err) {
          console.warn("Failed to propagate username to artworks:", err);
        }

        // Propagate to fan_wall_posts (fan wall)
        try {
          const posts = await databases.listDocuments(DATABASE_ID, "fan_wall_posts", [
            Query.equal("user_id", user.$id),
            Query.limit(100)
          ]);
          for (const doc of posts.documents) {
            await databases.updateDocument(DATABASE_ID, "fan_wall_posts", doc.$id, { username: clean });
          }
        } catch (err) {
          console.warn("Failed to propagate username to fan_wall_posts:", err);
        }
      }

      setProfile(updatedDoc); setGlobalProfile(updatedDoc);
      setMessage({ type: "success", text: "Profile saved successfully!" });
      scrollToTop();
    } catch (err) {
      setMessage({ type: "error", text: err.message?.includes("unique") ? "Username is already taken." : err.message || "Save failed." });
      scrollToTop();
    } finally { setSaving(false); }
  };

  const handleSaveProofSubmit = async (e) => {
    e.preventDefault();
    if (!showName.trim() || !proofUrl) return;
    setSavingProof(true);
    try {
      const newDoc = await databases.createDocument(DATABASE_ID, CONCERT_COLL, ID.unique(), {
        user_id: user.$id, username: profile?.username || user.name,
        ticket_image_url: proofUrl, show_name: showName.trim(),
        status: "pending", created_at: new Date().toISOString(),
      });
      setProofsHistory(p => [newDoc, ...p]);
      setShowName(""); setProofUrl(""); setProofPreview("");
      setMessage({ type: "success", text: "Concert memory submitted! Badge will be added once approved." });
    } catch { setMessage({ type: "error", text: "Submission failed." }); }
    finally { setSavingProof(false); }
  };

  if (loading) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 400, background: "#0c0c0c" }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: 13, letterSpacing: "0.2em", color: "#D0021B", marginBottom: 12, textTransform: "uppercase" }}>Loading</div>
        <Loader2 size={22} color="#D0021B" className="ps-spin" />
      </div>
    </div>
  );

  return (
    <div className="ps-wrap" style={{ maxWidth: 720, margin: "0 auto", background: "var(--bg)", minHeight: "100vh", padding: "0 0 80px", fontFamily: "var(--font-body)" }}>

      {/* ─── Page header ─── */}
      <div style={{ padding: "36px 24px 28px", borderBottom: "1px solid var(--border)", position: "relative" }}>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 3, background: "var(--red)" }} />
        <div style={{ paddingLeft: 16 }}>
          <div style={{ fontFamily: "var(--font-display)", fontSize: 11, fontWeight: 700, letterSpacing: "0.3em", color: "var(--red)", textTransform: "uppercase", marginBottom: 6 }}>Account</div>
          <h1 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: "clamp(26px,5vw,38px)", letterSpacing: "0.06em", color: "var(--text)", textTransform: "uppercase", margin: 0, lineHeight: 1 }}>
            Profile Settings
          </h1>
        </div>
      </div>

      {/* ─── Content ─── */}
      <div style={{ display: "flex", flexDirection: "column", gap: 16, padding: "20px 16px 0" }}>
        <Alert type={message.type} text={message.text} />

        {/* Cover Photo */}
        <SectionCard icon={Camera} title="Profile Cover Banner" subtitle="Click the upload button to change your banner image (3:1 aspect ratio)">
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {coverUrl ? (
              <div style={{ position: "relative", width: "100%", height: 120, borderRadius: "var(--radius-sm)", overflow: "hidden", border: "1px solid var(--border)" }}>
                <img src={coverUrl} alt="Cover Banner" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                <button
                  type="button"
                  onClick={handleRemoveCover}
                  style={{ position: "absolute", top: 8, right: 8, background: "rgba(0,0,0,0.7)", border: "none", borderRadius: "50%", width: 26, height: 26, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
                >
                  <X size={13} color="#fff" />
                </button>
              </div>
            ) : (
              <div style={{ width: "100%", height: 120, background: "var(--surface2)", borderRadius: "var(--radius-sm)", border: "1px dashed var(--border)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                <Camera size={24} color="var(--text-dim)" style={{ marginBottom: 6 }} />
                <span style={{ fontSize: 12, color: "var(--text-muted)", fontFamily: "var(--font-body)" }}>No cover banner uploaded yet</span>
              </div>
            )}
            <div>
              <label className="ps-btn ps-btn-ghost" style={{ cursor: "pointer", display: "inline-flex" }}>
                <Upload size={14} /> Upload Cover Banner
                <input type="file" style={{ display: "none" }} accept="image/*" onChange={handleCoverUploadTrigger} disabled={uploading} />
              </label>
              <span style={{ fontSize: 13, color: "var(--text-muted)", marginLeft: 12, fontFamily: "var(--font-body)" }}>
                Supports JPG, PNG, WEBP. Cropped to 3:1 ratio.
              </span>
            </div>
          </div>
        </SectionCard>

        {/* Avatar */}
        <SectionCard icon={User} title="Profile Avatar" subtitle="Click the avatar to change your photo">
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 20 }}>
            <div className="ps-avatar-wrap" style={{ position: "relative", flexShrink: 0 }}>
              <div style={{ width: 84, height: 84, borderRadius: "50%", border: "2px solid var(--red)", background: "var(--surface2)", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
                {avatarUrl
                  ? <img src={avatarUrl} alt="Avatar" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  : <User size={28} color="var(--text-dim)" />}
              </div>
              <label className="ps-avatar-overlay">
                <input type="file" style={{ display: "none" }} accept="image/*" onChange={handleAvatarUpload} disabled={uploading} />
                <Camera size={20} color="#fff" />
              </label>
            </div>
            <div>
              <div style={{ fontFamily: "var(--font-body)", fontSize: 14, color: "var(--text-muted)", lineHeight: 1.6 }}>
                Supports JPG, PNG, WEBP (max 2MB).<br />
                Your photo is cropped into a circle.
              </div>
              {uploading && (
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8, color: "var(--red)" }}>
                  <Loader2 size={13} className="ps-spin" />
                  <span style={{ fontFamily: "var(--font-display)", fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase" }}>Uploading...</span>
                </div>
              )}
            </div>
          </div>
        </SectionCard>

        {/* Identity + Social + Save (one form) */}
        <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <SectionCard icon={FileText} title="Identity" subtitle="Your public display name and bio">
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 16, marginBottom: 16 }}>
              <FieldGroup label="Username" hint="Letters, numbers, underscores only">
                <input
                  className="ps-input"
                  value={username}
                  onChange={e => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                  placeholder="e.g. bantai_fan_01"
                  required
                />
              </FieldGroup>
              <FieldGroup label="Email" hint="Cannot be changed">
                <input className="ps-input" value={user?.email || ""} disabled />
              </FieldGroup>
            </div>
            <FieldGroup label="Biography">
              <textarea
                className="ps-input ps-textarea"
                value={bio}
                onChange={e => setBio(e.target.value)}
                maxLength={500}
                placeholder="Tell the community about yourself..."
              />
              <div style={{ textAlign: "right", fontSize: 11, color: "var(--text-dim)", marginTop: 4 }}>{bio.length}/500</div>
            </FieldGroup>
          </SectionCard>

          <SectionCard icon={Share2} title="Social Links" subtitle="Links appear as icons on your public profile card">
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <SocialRow
                icon={InstagramIcon} iconBg="linear-gradient(135deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888)"
                label="Instagram" value={instagram} onChange={e => setInstagram(e.target.value)}
                placeholder="https://instagram.com/yourhandle"
              />
              <SocialRow
                icon={TwitterIcon} iconBg="#1da1f2"
                label="Twitter / X" value={twitter} onChange={e => setTwitter(e.target.value)}
                placeholder="https://twitter.com/yourhandle"
              />
              <SocialRow
                icon={DiscordIcon} iconBg="#5865f2"
                label="Discord" value={discord} onChange={e => setDiscord(e.target.value)}
                placeholder="https://discord.gg/invite or username"
              />
              <SocialRow
                icon={RedditIcon} iconBg="#ff4500"
                label="Reddit" value={reddit} onChange={e => setReddit(e.target.value)}
                placeholder="https://reddit.com/user/you"
              />
            </div>
          </SectionCard>

          <button type="submit" className="ps-btn ps-btn-primary ps-btn-full" disabled={saving || uploading}>
            {saving ? <><Loader2 size={15} className="ps-spin" /> Saving...</> : "Save Profile Settings"}
          </button>
        </form>

        {/* Concert Badges */}
        <SectionCard icon={Award} title="Concert Memory Badges" subtitle="Submit proof to earn verified badges on your profile">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 24 }}>

            {/* Submit form */}
            <form onSubmit={handleSaveProofSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <FieldGroup label="Concert / Show Name *">
                <input
                  className="ps-input"
                  value={showName}
                  onChange={e => setShowName(e.target.value)}
                  placeholder="e.g. Bantai Live Mumbai 2025"
                  required
                />
              </FieldGroup>

              <FieldGroup label="Proof Image: Ticket or Live Photo *">
                {proofPreview ? (
                  <div style={{ position: "relative", height: 130, borderRadius: "var(--radius-sm)", overflow: "hidden", border: "1px solid var(--border)" }}>
                    <img src={proofPreview} alt="Proof" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    <button
                      type="button"
                      onClick={() => { setProofUrl(""); setProofPreview(""); }}
                      style={{ position: "absolute", top: 8, right: 8, background: "rgba(0,0,0,0.7)", border: "none", borderRadius: "50%", width: 26, height: 26, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
                    >
                      <X size={13} color="#fff" />
                    </button>
                  </div>
                ) : (
                  <label className="ps-upload-zone">
                    <input type="file" style={{ display: "none" }} accept="image/*" onChange={handleProofUpload} disabled={uploadingProof} />
                    {uploadingProof
                      ? <><Loader2 size={20} color="var(--red)" className="ps-spin" style={{ marginBottom: 8 }} /><span style={{ fontSize: 12, color: "var(--text-muted)", fontFamily: "var(--font-display)", fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase" }}>Uploading...</span></>
                      : <><Upload size={20} color="var(--text-dim)" style={{ marginBottom: 8 }} /><span style={{ fontSize: 12, color: "var(--text-muted)", fontFamily: "var(--font-display)", fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase" }}>Choose File</span><span style={{ fontSize: 11, color: "var(--text-dim)", marginTop: 2 }}>JPG, PNG, up to 5MB</span></>}
                  </label>
                )}
              </FieldGroup>

              <button type="submit" className="ps-btn ps-btn-primary ps-btn-full" disabled={savingProof || uploadingProof || !proofUrl || !showName.trim()}>
                {savingProof ? <><Loader2 size={14} className="ps-spin" /> Submitting...</> : "Submit Concert Memory"}
              </button>
            </form>

            {/* History */}
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 14 }}>
                <Clock size={13} color="var(--text-muted)" />
                <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 13, letterSpacing: "0.08em", color: "var(--text-muted)", textTransform: "uppercase" }}>Submission History</span>
              </div>

              {proofsHistory.length === 0 ? (
                <div style={{ border: "1.5px dashed var(--border)", borderRadius: "var(--radius-sm)", padding: "32px 16px", textAlign: "center" }}>
                  <Award size={24} color="var(--text-dim)" style={{ marginBottom: 8 }} />
                  <p style={{ fontSize: 13, color: "var(--text-dim)", margin: 0, fontFamily: "var(--font-body)" }}>No submissions yet.<br />Submit your first concert memory!</p>
                </div>
              ) : (
                <div className="ps-scroll" style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 260, overflowY: "auto" }}>
                  {proofsHistory.map(pr => (
                    <div key={pr.$id} className="ps-history-item">
                      <div style={{ minWidth: 0 }}>
                        <p style={{ fontFamily: "var(--font-body)", fontWeight: 600, fontSize: 13, color: "var(--text)", margin: "0 0 2px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{pr.show_name}</p>
                        <p style={{ fontSize: 11, color: "var(--text-muted)", margin: 0, fontFamily: "var(--font-body)" }}>{new Date(pr.created_at).toLocaleDateString()}</p>
                      </div>
                      <span className={`ps-badge ps-badge-${pr.status || "pending"}`}>{pr.status || "pending"}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </SectionCard>
      </div>

      {/* ─── CROP MODAL ─── */}
      {showCropModal && createPortal(
        <div className="ps-modal-overlay">
          <div className="ps-modal">
            <div className="ps-modal-accent" />
            <div style={{ marginBottom: 20, paddingTop: 4 }}>
              <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 11, letterSpacing: "0.25em", color: "var(--red)", textTransform: "uppercase", marginBottom: 4 }}>Photo Editor</div>
              <h3 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 22, letterSpacing: "0.05em", color: "var(--text)", textTransform: "uppercase", margin: 0 }}>Crop Avatar</h3>
              <p style={{ fontFamily: "var(--font-body)", fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>Drag to reposition · Scroll or pinch to zoom</p>
            </div>

            {/* Viewport */}
            <div
              ref={viewportRef}
              style={{ width: "100%", aspectRatio: "1", maxWidth: 300, margin: "0 auto 18px", background: "#000", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", overflow: "hidden", cursor: isDragging ? "grabbing" : "grab", position: "relative", display: "flex", alignItems: "center", justifyContent: "center", userSelect: "none" }}
              onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp}
              onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd}
            >
              <img
                src={cropImageSrc} alt="Crop" onLoad={handleImageLoad}
                style={{ width: `${imgDims.width}px`, height: `${imgDims.height}px`, transform: `translate(${position.x}px,${position.y}px) scale(${zoom})`, transformOrigin: "center", transition: isDragging ? "none" : "transform 0.1s", pointerEvents: "none", userSelect: "none" }}
              />
              <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
                <div style={{ width: "75%", aspectRatio: "1", borderRadius: "50%", border: "2px solid var(--red)", boxShadow: "0 0 0 9999px rgba(0,0,0,0.55)" }} />
              </div>
            </div>

            {/* Zoom */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <label className="ps-label" style={{ margin: 0 }}>Zoom</label>
                <span style={{ fontFamily: "var(--font-body)", fontSize: 12, color: "var(--text-muted)" }}>{zoom.toFixed(2)}×</span>
              </div>
              <input type="range" className="ps-range" min="1" max="3" step="0.01" value={zoom} onChange={e => setZoom(parseFloat(e.target.value))} />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <button type="button" className="ps-btn ps-btn-ghost" onClick={() => setShowCropModal(false)} disabled={croppingAndUploading}>Cancel</button>
              <button type="button" className="ps-btn ps-btn-primary" onClick={handleCropAndSave} disabled={croppingAndUploading}>
                {croppingAndUploading ? <><Loader2 size={14} className="ps-spin" /> Saving...</> : "Crop & Save"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ─── COVER CROP MODAL ─── */}
      <CoverCropModal
        isOpen={showCoverCropModal}
        imageSrc={coverCropImageSrc}
        fileType={coverCropFileType}
        onClose={() => setShowCoverCropModal(false)}
        onConfirm={handleCoverCropConfirm}
      />
    </div>
  );
}