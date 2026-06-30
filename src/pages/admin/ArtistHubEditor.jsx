import { useState, useEffect, useRef } from "react";
import { databases } from "@/lib/appwrite";
import { motion, AnimatePresence } from "framer-motion";
import { clearCache } from "@/lib/queryCache";

const DATABASE_ID = "nakli_bkp_db";
const COLLECTION_ID = "artist_profile";
const DOC_ID = "emiway_bantai";

/* ─── tiny design primitives ─── */
const GOLD = "#E8B84B";
const GOLD_DIM = "rgba(232,184,75,0.15)";

const sectionVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: (i) => ({ opacity: 1, y: 0, transition: { delay: i * 0.06, duration: 0.35, ease: "easeOut" } }),
};

/* ─── Toggle ─── */
function Toggle({ id, checked, onChange, disabled }) {
  return (
    <label htmlFor={id} style={{ display: "inline-flex", alignItems: "center", cursor: disabled ? "not-allowed" : "pointer", gap: 10 }}>
      <span
        role="switch"
        aria-checked={checked}
        style={{
          display: "inline-block", position: "relative",
          width: 44, height: 24, borderRadius: 12,
          background: checked ? GOLD : "rgba(255,255,255,0.12)",
          border: `1.5px solid ${checked ? GOLD : "rgba(255,255,255,0.2)"}`,
          transition: "background 0.2s, border-color 0.2s",
          flexShrink: 0,
        }}
      >
        <span style={{
          position: "absolute", top: 2, left: checked ? 20 : 2,
          width: 16, height: 16, borderRadius: "50%",
          background: checked ? "#1a1a1a" : "rgba(255,255,255,0.5)",
          transition: "left 0.2s, background 0.2s",
        }} />
      </span>
      <input id={id} type="checkbox" checked={checked} onChange={onChange} disabled={disabled}
        style={{ position: "absolute", opacity: 0, width: 0, height: 0 }} />
    </label>
  );
}

/* ─── Section Card ─── */
function Section({ title, icon, children, index }) {
  return (
    <motion.div custom={index} variants={sectionVariants} initial="hidden" animate="visible"
      style={{
        background: "rgba(255,255,255,0.03)",
        border: "1px solid rgba(255,255,255,0.08)",
        borderLeft: `3px solid ${GOLD}`,
        borderRadius: 12,
        overflow: "hidden",
      }}
    >
      <div style={{
        display: "flex", alignItems: "center", gap: 10,
        padding: "14px 20px",
        borderBottom: "1px solid rgba(255,255,255,0.06)",
        background: "rgba(255,255,255,0.02)",
      }}>
        <span style={{ fontSize: 15, color: GOLD }}>{icon}</span>
        <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase", color: GOLD, fontWeight: 500 }}>{title}</span>
      </div>
      <div style={{ padding: "20px 20px" }}>{children}</div>
    </motion.div>
  );
}

/* ─── Field ─── */
function Field({ label, hint, children }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label style={{ fontSize: 12, fontWeight: 500, color: "rgba(255,255,255,0.55)", letterSpacing: "0.04em" }}>{label}</label>
      {children}
      {hint && <span style={{ fontSize: 11, color: "rgba(255,255,255,0.3)" }}>{hint}</span>}
    </div>
  );
}

const inputStyle = {
  width: "100%", boxSizing: "border-box",
  background: "rgba(255,255,255,0.05)",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: 8, padding: "10px 13px",
  color: "#fff", fontSize: 14, fontFamily: "inherit",
  outline: "none", transition: "border-color 0.15s",
};

function Input({ ...props }) {
  const [focused, setFocused] = useState(false);
  return (
    <input
      {...props}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={{ ...inputStyle, borderColor: focused ? GOLD : "rgba(255,255,255,0.1)", ...props.style }}
    />
  );
}

function Textarea({ ...props }) {
  const [focused, setFocused] = useState(false);
  return (
    <textarea
      {...props}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={{
        ...inputStyle, resize: "vertical", minHeight: 96, lineHeight: 1.6,
        borderColor: focused ? GOLD : "rgba(255,255,255,0.1)",
        ...props.style,
      }}
    />
  );
}

/* ─── Toast ─── */
function Toast({ message, onDismiss }) {
  useEffect(() => {
    if (!message.text) return;
    const t = setTimeout(onDismiss, 5000);
    return () => clearTimeout(t);
  }, [message, onDismiss]);

  if (!message.text) return null;
  const isSuccess = message.type === "success";
  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
        style={{
          display: "flex", alignItems: "flex-start", gap: 10,
          padding: "12px 16px", borderRadius: 10,
          background: isSuccess ? "rgba(50,180,100,0.12)" : "rgba(220,60,60,0.12)",
          border: `1px solid ${isSuccess ? "rgba(50,180,100,0.3)" : "rgba(220,60,60,0.3)"}`,
        }}
      >
        <span style={{ fontSize: 16, marginTop: 1 }}>{isSuccess ? "✓" : "!"}</span>
        <p style={{ margin: 0, fontSize: 13, color: isSuccess ? "#5ce89b" : "#f47373", lineHeight: 1.5 }}>{message.text}</p>
        <button onClick={onDismiss} style={{ marginLeft: "auto", background: "none", border: "none", color: "rgba(255,255,255,0.3)", cursor: "pointer", fontSize: 18, lineHeight: 1, padding: 0, flexShrink: 0 }}>×</button>
      </motion.div>
    </AnimatePresence>
  );
}

/* ─── Avatar Upload ─── */
function AvatarUpload({ avatarUrl, setAvatarUrl, setMessage }) {
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef();

  const handleFile = async (file) => {
    if (!file) return;
    const workerUrl = import.meta.env.VITE_WORKER_UPLOAD_URL;
    if (!workerUrl) { setMessage({ type: "error", text: "Cloudflare Worker upload URL is missing in .env" }); return; }
    setUploading(true);
    setMessage({ type: "", text: "" });
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch(workerUrl, { method: "POST", body: formData });
      const data = await res.json();
      if (data.secure_url) { setAvatarUrl(data.secure_url); setMessage({ type: "success", text: "Image uploaded! Click Save to publish." }); }
      else throw new Error("Upload failed");
    } catch { setMessage({ type: "error", text: "Failed to upload image." }); }
    finally { setUploading(false); }
  };

  return (
    <div style={{ display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
      {/* Preview */}
      <div style={{
        width: 96, height: 96, borderRadius: 12, flexShrink: 0,
        border: `2px dashed ${dragging ? GOLD : "rgba(255,255,255,0.15)"}`,
        background: dragging ? GOLD_DIM : "rgba(255,255,255,0.04)",
        overflow: "hidden", position: "relative",
        transition: "border-color 0.15s, background 0.15s",
        display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        {avatarUrl
          ? <img src={avatarUrl} alt="Cover" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          : <span style={{ fontSize: 28, opacity: 0.3 }}>🎵</span>
        }
        {uploading && (
          <div style={{
            position: "absolute", inset: 0, background: "rgba(0,0,0,0.65)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <span style={{ color: GOLD, fontSize: 11, fontFamily: "monospace" }}>uploading…</span>
          </div>
        )}
      </div>

      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files[0]); }}
        onClick={() => inputRef.current?.click()}
        style={{
          flex: 1, minWidth: 180, padding: "16px 18px",
          border: `1.5px dashed ${dragging ? GOLD : "rgba(255,255,255,0.12)"}`,
          borderRadius: 10, cursor: "pointer",
          background: dragging ? GOLD_DIM : "transparent",
          transition: "border-color 0.15s, background 0.15s",
          textAlign: "center",
        }}
      >
        <input ref={inputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => handleFile(e.target.files[0])} />
        <p style={{ margin: 0, fontSize: 13, color: "rgba(255,255,255,0.5)" }}>
          Drag & drop or <span style={{ color: GOLD, textDecoration: "underline" }}>browse</span>
        </p>
        <p style={{ margin: "4px 0 0", fontSize: 11, color: "rgba(255,255,255,0.25)" }}>JPG, PNG, WEBP (Cloudinary CDN)</p>
      </div>

      {avatarUrl && (
        <button onClick={() => setAvatarUrl("")} style={{
          background: "rgba(220,60,60,0.1)", border: "1px solid rgba(220,60,60,0.25)",
          color: "#f47373", borderRadius: 8, padding: "6px 12px", cursor: "pointer", fontSize: 12,
        }}>
          Remove
        </button>
      )}
    </div>
  );
}

/* ─── Banner Upload ─── */
function BannerUpload({ bannerUrl, setBannerUrl, setMessage }) {
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef();

  const handleFile = async (file) => {
    if (!file) return;
    const workerUrl = import.meta.env.VITE_WORKER_UPLOAD_URL;
    if (!workerUrl) { setMessage({ type: "error", text: "Cloudflare Worker upload URL is missing in .env" }); return; }
    setUploading(true);
    setMessage({ type: "", text: "" });
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch(workerUrl, { method: "POST", body: formData });
      const data = await res.json();
      if (data.secure_url) { setBannerUrl(data.secure_url); setMessage({ type: "success", text: "Banner uploaded! Click Save to publish." }); }
      else throw new Error("Upload failed");
    } catch { setMessage({ type: "error", text: "Failed to upload banner image." }); }
    finally { setUploading(false); }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* 16:9 Preview */}
      <div style={{
        width: "100%", aspectRatio: "16/5", borderRadius: 10, overflow: "hidden",
        border: `2px dashed ${dragging ? GOLD : "rgba(255,255,255,0.15)"}`,
        background: bannerUrl ? "transparent" : "rgba(255,255,255,0.04)",
        display: "flex", alignItems: "center", justifyContent: "center",
        position: "relative", transition: "border-color 0.15s",
      }}>
        {bannerUrl
          ? <img src={bannerUrl} alt="Banner" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          : <span style={{ fontSize: 28, opacity: 0.18 }}>🖼</span>
        }
        {uploading && (
          <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.65)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span style={{ color: GOLD, fontSize: 11, fontFamily: "monospace" }}>uploading…</span>
          </div>
        )}
      </div>

      {/* Drop + buttons row */}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files[0]); }}
          onClick={() => inputRef.current?.click()}
          style={{
            flex: 1, minWidth: 160, padding: "12px 16px",
            border: `1.5px dashed ${dragging ? GOLD : "rgba(255,255,255,0.12)"}`,
            borderRadius: 10, cursor: "pointer",
            background: dragging ? GOLD_DIM : "transparent",
            transition: "border-color 0.15s, background 0.15s", textAlign: "center",
          }}
        >
          <input ref={inputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => handleFile(e.target.files[0])} />
          <p style={{ margin: 0, fontSize: 13, color: "rgba(255,255,255,0.5)" }}>
            Drag & drop or <span style={{ color: GOLD, textDecoration: "underline" }}>browse</span>
          </p>
          <p style={{ margin: "4px 0 0", fontSize: 11, color: "rgba(255,255,255,0.25)" }}>Recommended: 1500×500 or wider</p>
        </div>
        {bannerUrl && (
          <button onClick={() => setBannerUrl("")} style={{
            background: "rgba(220,60,60,0.1)", border: "1px solid rgba(220,60,60,0.25)",
            color: "#f47373", borderRadius: 8, padding: "6px 12px", cursor: "pointer", fontSize: 12, whiteSpace: "nowrap",
          }}>Remove</button>
        )}
      </div>
    </div>
  );
}

/* ─── Sync Action Row ─── */
function SyncRow({ label, description, onSync, syncing, saving }) {
  return (
    <div style={{
      display: "flex", flexWrap: "wrap", gap: 14, alignItems: "flex-start",
      padding: "14px 16px", borderRadius: 10,
      background: "rgba(255,255,255,0.02)",
      border: "1px solid rgba(255,255,255,0.07)",
    }}>
      <div style={{ flex: 1, minWidth: 180 }}>
        <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "rgba(255,255,255,0.85)" }}>{label}</p>
        <p style={{ margin: "3px 0 0", fontSize: 12, color: "rgba(255,255,255,0.35)", lineHeight: 1.5 }}>{description}</p>
      </div>
      <button
        type="button"
        onClick={onSync}
        disabled={syncing || saving}
        style={{
          padding: "8px 18px", borderRadius: 8, cursor: syncing || saving ? "not-allowed" : "pointer",
          background: syncing ? GOLD_DIM : "transparent",
          border: `1.5px solid ${syncing ? GOLD : "rgba(255,255,255,0.2)"}`,
          color: syncing ? GOLD : "rgba(255,255,255,0.65)",
          fontSize: 12, fontFamily: "'DM Mono', monospace", letterSpacing: "0.04em",
          opacity: saving ? 0.5 : 1, transition: "all 0.15s", whiteSpace: "nowrap",
          display: "flex", alignItems: "center", gap: 6,
        }}
      >
        {syncing ? <><Spinner size={12} color={GOLD} /> syncing…</> : "↻ trigger sync"}
      </button>
    </div>
  );
}

function Spinner({ size = 16, color = "#fff" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ animation: "spin 0.8s linear infinite" }}>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      <circle cx="12" cy="12" r="9" stroke={color} strokeWidth="2.5" strokeDasharray="28 14" strokeLinecap="round" />
    </svg>
  );
}

/* ─── Main Component ─── */
export function ArtistHubEditor() {
  const [name, setName] = useState("Emiway Bantai");
  const [description, setDescription] = useState("");
  const [birthDate, setBirthDate] = useState("1995-11-13");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [bannerUrl, setBannerUrl] = useState("");
  const [statSubscribers, setStatSubscribers] = useState("22M+");
  const [statViews, setStatViews] = useState("4.4B");
  const [statLabel, setStatLabel] = useState("BANTAI RECORDS");
  const [spotify, setSpotify] = useState("");
  const [youtube, setYoutube] = useState("");
  const [appleMusic, setAppleMusic] = useState("");
  const [jioSaavn, setJioSaavn] = useState("");
  const [instagram, setInstagram] = useState("");
  const [twitter, setTwitter] = useState("");
  const [showUpcomingShows, setShowUpcomingShows] = useState(false);
  const [showMerch, setShowMerch] = useState(true);
  const [carouselAutoPlay, setCarouselAutoPlay] = useState(true);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncingMerch, setSyncingMerch] = useState(false);
  const [syncingReleases, setSyncingReleases] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const doc = await databases.getDocument(DATABASE_ID, COLLECTION_ID, DOC_ID);
        setName(doc.name || "");
        setDescription(doc.description || "");
        setBirthDate(doc.birth_date ? doc.birth_date.split("T")[0] : "");
        setAvatarUrl(doc.avatar_url || "");
        setBannerUrl(doc.banner_url || "");
        setShowUpcomingShows(doc.show_upcoming_shows === true);
        setShowMerch(doc.show_merch !== false);
        setCarouselAutoPlay(doc.carousel_autoplay === false ? false : true);
        if (doc.streaming_links) {
          try { const s = JSON.parse(doc.streaming_links); setSpotify(s.spotify || ""); setYoutube(s.youtube || ""); setAppleMusic(s.apple_music || ""); setJioSaavn(s.jio_saavn || ""); } catch { }
        }
        if (doc.social_links) {
          try { const s = JSON.parse(doc.social_links); setInstagram(s.instagram || ""); setTwitter(s.twitter || ""); } catch { }
        }
        if (doc.stats) {
          try { const s = JSON.parse(doc.stats); setStatSubscribers(s.subscribers || "22M+"); setStatViews(s.views || "4.4B"); setStatLabel(s.label || "BANTAI RECORDS"); } catch { }
        }
      } catch (err) {
        if (err.code !== 404) setMessage({ type: "error", text: "Failed to load artist profile." });
      } finally { setLoading(false); setIsDirty(false); }
    })();
  }, []);

  const markDirty = () => setIsDirty(true);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage({ type: "", text: "" });
    const data = {
      name: name.trim(),
      description: description.trim(),
      birth_date: birthDate ? new Date(birthDate).toISOString() : null,
      avatar_url: avatarUrl,
      banner_url: bannerUrl,
      streaming_links: JSON.stringify({ spotify: spotify.trim(), youtube: youtube.trim(), apple_music: appleMusic.trim(), jio_saavn: jioSaavn.trim() }),
      social_links: JSON.stringify({ instagram: instagram.trim(), twitter: twitter.trim() }),
      stats: JSON.stringify({ subscribers: statSubscribers.trim(), views: statViews.trim(), label: statLabel.trim() }),
      show_upcoming_shows: Boolean(showUpcomingShows),
      show_merch: Boolean(showMerch),
      carousel_autoplay: Boolean(carouselAutoPlay),
    };
    try {
      try { await databases.updateDocument(DATABASE_ID, COLLECTION_ID, DOC_ID, data); }
      catch (err) { if (err.code === 404) await databases.createDocument(DATABASE_ID, COLLECTION_ID, DOC_ID, data); else throw err; }
      setMessage({ type: "success", text: "Artist Hub configuration saved successfully." });
      clearCache("hub");
      setIsDirty(false);
    } catch (err) {
      setMessage({ type: "error", text: err.message || "Failed to save configuration." });
    } finally { setSaving(false); }
  };

  const handleSyncMerch = async () => {
    const url = import.meta.env.VITE_WORKER_MERCH_URL;
    if (!url) { setMessage({ type: "error", text: "VITE_WORKER_MERCH_URL missing in .env" }); return; }
    setSyncingMerch(true); setMessage({ type: "", text: "" });
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" } });
      const data = await res.json();
      if (data.success) { setMessage({ type: "success", text: `Merch sync complete: ${data.total_saved} items saved.` }); clearCache("hub"); }
      else throw new Error(data.error);
    } catch { setMessage({ type: "error", text: "Merch sync failed. Check console." }); }
    finally { setSyncingMerch(false); }
  };

  const handleSyncReleases = async () => {
    const url = import.meta.env.VITE_WORKER_RELEASES_URL;
    if (!url) { setMessage({ type: "error", text: "VITE_WORKER_RELEASES_URL missing in .env" }); return; }
    setSyncingReleases(true); setMessage({ type: "", text: "" });
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" } });
      const data = await res.json();
      if (data.success) { setMessage({ type: "success", text: `Releases sync complete: ${data.total_saved} releases saved.` }); clearCache("hub"); }
      else throw new Error(data.error);
    } catch { setMessage({ type: "error", text: "Releases sync failed. Check console." }); }
    finally { setSyncingReleases(false); }
  };

  /* ─── Font injection (Google Fonts) ─── */
  useEffect(() => {
    if (!document.getElementById("artist-hub-fonts")) {
      const link = document.createElement("link");
      link.id = "artist-hub-fonts";
      link.rel = "stylesheet";
      link.href = "https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&display=swap";
      document.head.appendChild(link);
    }
  }, []);

  const rootStyle = {
    fontFamily: "'Inter', system-ui, sans-serif",
    background: "linear-gradient(160deg, #0e0e10 0%, #111113 100%)",
    minHeight: "100vh",
    color: "#fff",
    padding: "0 0 80px",
  };

  if (loading) return (
    <div style={{ ...rootStyle, display: "flex", alignItems: "center", justifyContent: "center", minHeight: "60vh" }}>
      <div style={{ textAlign: "center", color: "rgba(255,255,255,0.4)" }}>
        <Spinner size={28} color={GOLD} />
        <p style={{ marginTop: 12, fontFamily: "'DM Mono', monospace", fontSize: 12, letterSpacing: "0.1em" }}>loading profile</p>
      </div>
    </div>
  );

  return (
    <div style={rootStyle}>
      {/* ── Header ── */}
      <div style={{
        position: "sticky", top: 0, zIndex: 50,
        background: "rgba(14,14,16,0.92)",
        backdropFilter: "blur(16px)",
        borderBottom: "1px solid rgba(255,255,255,0.06)",
        padding: "0 clamp(16px, 4vw, 32px)",
      }}>
        <div style={{ maxWidth: 720, margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 60 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: GOLD, flexShrink: 0 }} />
            <div>
              <h1 style={{ margin: 0, fontFamily: "'Instrument Serif', serif", fontSize: "clamp(17px, 3vw, 22px)", fontWeight: 400, lineHeight: 1.1, color: "#fff" }}>
                Artist Hub Editor
              </h1>
              <p style={{ margin: 0, fontSize: 11, color: "rgba(255,255,255,0.3)", fontFamily: "'DM Mono', monospace", letterSpacing: "0.06em" }}>
                emiway_bantai / nakli_bkp_db
              </p>
            </div>
          </div>
          <button
            type="button"
            form="artist-hub-form"
            onClick={handleSave}
            disabled={saving}
            style={{
              padding: "9px 22px", borderRadius: 9, cursor: saving ? "not-allowed" : "pointer",
              background: saving ? GOLD_DIM : GOLD,
              border: `1.5px solid ${GOLD}`,
              color: saving ? GOLD : "#111",
              fontSize: 13, fontWeight: 600,
              display: "flex", alignItems: "center", gap: 7,
              transition: "all 0.15s", whiteSpace: "nowrap",
              opacity: saving ? 0.8 : 1,
            }}
          >
            {saving ? <><Spinner size={13} color={GOLD} /> Saving…</> : (isDirty ? "● Save Changes" : "Save")}
          </button>
        </div>
      </div>

      {/* ── Body ── */}
      <div style={{ maxWidth: 720, margin: "0 auto", padding: "28px clamp(16px, 4vw, 32px) 0" }}>

        {/* Toast */}
        <div style={{ marginBottom: message.text ? 20 : 0 }}>
          <Toast message={message} onDismiss={() => setMessage({ type: "", text: "" })} />
        </div>

        <form
          id="artist-hub-form"
          onSubmit={handleSave}
          onChange={markDirty}
          style={{ display: "flex", flexDirection: "column", gap: 16 }}
        >
          {/* ── Banner Image ── */}
          <Section title="Banner Image" icon="🖼" index={0}>
            <BannerUpload bannerUrl={bannerUrl} setBannerUrl={(v) => { setBannerUrl(v); markDirty(); }} setMessage={setMessage} />
          </Section>

          {/* ── Cover Image ── */}
          <Section title="Profile Avatar" icon="🧑" index={1}>
            <AvatarUpload avatarUrl={avatarUrl} setAvatarUrl={(v) => { setAvatarUrl(v); markDirty(); }} setMessage={setMessage} />
          </Section>

          {/* ── Basic Info ── */}
          <Section title="Basic Info" icon="✦" index={2}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
              <Field label="Artist Name">
                <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Artist name" />
              </Field>
              <Field label="Birth Date">
                <Input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)}
                  style={{ colorScheme: "dark" }} />
              </Field>
            </div>
            <div style={{ marginTop: 14 }}>
              <Field label="Biography">
                <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Write biography…" required />
              </Field>
            </div>
          </Section>

          {/* ── Stats Strip ── */}
          <Section title="Stats Strip" icon="📊" index={3}>
            <p style={{ margin: "0 0 14px", fontSize: 12, color: "rgba(255,255,255,0.3)", lineHeight: 1.6 }}>
              These values appear in the three-column strip below the artist name. Keep them short (e.g. 22M+, 4.4B).
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 14 }}>
              <Field label="Subscribers">
                <Input value={statSubscribers} onChange={(e) => { setStatSubscribers(e.target.value); markDirty(); }} placeholder="e.g. 22M+" />
              </Field>
              <Field label="Total Views">
                <Input value={statViews} onChange={(e) => { setStatViews(e.target.value); markDirty(); }} placeholder="e.g. 4.4B" />
              </Field>
              <Field label="Label / Tag" hint="Displayed in the Label cell. Keep under 16 chars.">
                <Input value={statLabel} onChange={(e) => { setStatLabel(e.target.value); markDirty(); }} placeholder="e.g. BANTAI RECORDS" maxLength={20} />
              </Field>
            </div>
          </Section>

          {/* ── Streaming ── */}
          <Section title="Streaming Platforms" icon="▶" index={4}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
              <Field label="Spotify URL">
                <Input value={spotify} onChange={(e) => setSpotify(e.target.value)} type="url" placeholder="https://open.spotify.com/…" />
              </Field>
              <Field label="YouTube Channel">
                <Input value={youtube} onChange={(e) => setYoutube(e.target.value)} type="url" placeholder="https://youtube.com/…" />
              </Field>
              <Field label="Apple Music">
                <Input value={appleMusic} onChange={(e) => setAppleMusic(e.target.value)} type="url" placeholder="https://music.apple.com/…" />
              </Field>
              <Field label="JioSaavn">
                <Input value={jioSaavn} onChange={(e) => setJioSaavn(e.target.value)} type="url" placeholder="https://jiosaavn.com/…" />
              </Field>
            </div>
          </Section>

          {/* ── Socials ── */}
          <Section title="Official Socials" icon="◎" index={5}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
              <Field label="Instagram">
                <Input value={instagram} onChange={(e) => setInstagram(e.target.value)} type="url" placeholder="https://instagram.com/…" />
              </Field>
              <Field label="Twitter / X">
                <Input value={twitter} onChange={(e) => setTwitter(e.target.value)} type="url" placeholder="https://twitter.com/…" />
              </Field>
            </div>
          </Section>

          {/* ── Visibility ── */}
          <Section title="Visibility Settings" icon="◈" index={6}>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {[
                {
                  id: "toggle-shows",
                  label: "Upcoming Shows",
                  desc: "Display the upcoming shows carousel on the Artist Hub.",
                  checked: showUpcomingShows,
                  onChange: (e) => { setShowUpcomingShows(e.target.checked); markDirty(); },
                },
                {
                  id: "toggle-merch",
                  label: "Merchandise Carousels",
                  desc: "Display the EB Merchandise and DRVN carousels on the Artist Hub.",
                  checked: showMerch,
                  onChange: (e) => { setShowMerch(e.target.checked); markDirty(); },
                },
                {
                  id: "toggle-autoplay",
                  label: "Carousel Auto-Play",
                  desc: "Merch and Releases carousels scroll automatically every few seconds.",
                  checked: carouselAutoPlay,
                  onChange: (e) => { setCarouselAutoPlay(e.target.checked); markDirty(); },
                },
              ].map(({ id, label, desc, checked, onChange }) => (
                <div key={id} style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16,
                  padding: "12px 14px", borderRadius: 9,
                  background: checked ? "rgba(232,184,75,0.05)" : "rgba(255,255,255,0.02)",
                  border: `1px solid ${checked ? "rgba(232,184,75,0.2)" : "rgba(255,255,255,0.07)"}`,
                  transition: "background 0.2s, border-color 0.2s",
                }}>
                  <div>
                    <p style={{ margin: 0, fontSize: 13, fontWeight: 500, color: checked ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.6)" }}>{label}</p>
                    <p style={{ margin: "2px 0 0", fontSize: 11, color: "rgba(255,255,255,0.3)", lineHeight: 1.5 }}>{desc}</p>
                  </div>
                  <Toggle id={id} checked={checked} onChange={onChange} disabled={saving} />
                </div>
              ))}
            </div>
          </Section>
        </form>

        {/* ── Integrations — outside form, not part of save ── */}
        <Section title="Integrations & Sync" icon="⟳" index={7}>
          <p style={{ margin: "0 0 14px", fontSize: 12, color: "rgba(255,255,255,0.3)", lineHeight: 1.6 }}>
            These actions talk directly to Cloudflare Workers and are independent of the Save button above.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <SyncRow
              label="Sync Merch Data"
              description="Scrapes bantai.in and flushes the Appwrite merch collection. Use if you don't want to wait for the cron."
              onSync={handleSyncMerch}
              syncing={syncingMerch}
              saving={saving}
            />
            <SyncRow
              label="Sync Spotify Releases"
              description="Fetches latest albums & singles from Spotify Web API and syncs them to Appwrite."
              onSync={handleSyncReleases}
              syncing={syncingReleases}
              saving={saving}
            />
          </div>
        </Section>

        {/* ── Bottom save (mobile convenience) ── */}
        <div style={{ marginTop: 24 }}>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            style={{
              width: "100%", padding: "13px", borderRadius: 10, cursor: saving ? "not-allowed" : "pointer",
              background: saving ? "rgba(232,184,75,0.1)" : GOLD,
              border: `1.5px solid ${GOLD}`,
              color: saving ? GOLD : "#111",
              fontSize: 14, fontWeight: 700,
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
              letterSpacing: "0.02em",
              transition: "all 0.15s",
            }}
          >
            {saving ? <><Spinner size={14} color={GOLD} /> Saving Configuration…</> : "Save Configuration"}
          </button>
        </div>
      </div>
    </div>
  );
}