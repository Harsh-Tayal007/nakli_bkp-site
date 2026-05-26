import { useState, useEffect, useRef } from "react";
import { databases } from "@/lib/appwrite";
import { motion, AnimatePresence } from "framer-motion";

const DATABASE_ID = "nakli_bkp_db";
const COLLECTION_ID = "users";

const GOLD = "#E8B84B";
const GOLD_DIM = "rgba(232,184,75,0.12)";

const ROLES = {
  super_admin: { label: "Super Admin", color: "#E8B84B", bg: "rgba(232,184,75,0.12)", border: "rgba(232,184,75,0.3)" },
  moderator: { label: "Moderator", color: "#7DD3FC", bg: "rgba(125,211,252,0.1)", border: "rgba(125,211,252,0.25)" },
  contributor: { label: "Contributor", color: "#86EFAC", bg: "rgba(134,239,172,0.1)", border: "rgba(134,239,172,0.25)" },
  user: { label: "BKP Member", color: "rgba(255,255,255,0.45)", bg: "rgba(255,255,255,0.05)", border: "rgba(255,255,255,0.12)" },
};

const ROLE_OPTIONS = [
  { value: "super_admin", label: "Super Admin" },
  { value: "moderator", label: "Moderator" },
  { value: "contributor", label: "Contributor" },
  { value: "user", label: "BKP Member" },
];

const FILTER_OPTIONS = [{ value: "all", label: "All roles" }, ...ROLE_OPTIONS];

/* ── Font injection ── */
function useFonts() {
  useEffect(() => {
    if (!document.getElementById("users-page-fonts")) {
      const l = document.createElement("link");
      l.id = "users-page-fonts";
      l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&display=swap";
      document.head.appendChild(l);
    }
  }, []);
}

/* ── Spinner ── */
function Spinner({ size = 14, color = GOLD }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      style={{ animation: "users-spin 0.75s linear infinite", flexShrink: 0 }}>
      <style>{`@keyframes users-spin{to{transform:rotate(360deg)}}`}</style>
      <circle cx="12" cy="12" r="9" stroke={color} strokeWidth="2.5"
        strokeDasharray="28 14" strokeLinecap="round" />
    </svg>
  );
}

/* ── Role Badge ── */
function RoleBadge({ role }) {
  const r = ROLES[role] || ROLES.user;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 5,
      padding: "3px 10px", borderRadius: 20,
      background: r.bg, border: `1px solid ${r.border}`,
      fontSize: 11, fontFamily: "'DM Mono', monospace",
      letterSpacing: "0.06em", color: r.color, whiteSpace: "nowrap",
    }}>
      <span style={{ width: 5, height: 5, borderRadius: "50%", background: r.color, flexShrink: 0 }} />
      {r.label}
    </span>
  );
}

/* ── Avatar ── */
function Avatar({ username, avatarUrl, size = 36 }) {
  const initials = username
    ? username.replace(/^@/, "").slice(0, 1).toUpperCase()
    : "?";
  const hue = username ? [...username].reduce((acc, c) => acc + c.charCodeAt(0), 0) % 360 : 200;

  if (avatarUrl) {
    return (
      <div style={{
        width: size, height: size, borderRadius: 8, flexShrink: 0,
        border: "1px solid rgba(255,255,255,0.08)",
        overflow: "hidden", background: "rgba(255,255,255,0.02)",
      }}>
        <img src={avatarUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </div>
    );
  }

  return (
    <div style={{
      width: size, height: size, borderRadius: 8, flexShrink: 0,
      background: `hsla(${hue},45%,22%,1)`,
      border: `1px solid hsla(${hue},45%,40%,0.4)`,
      display: "flex", alignItems: "center", justifyContent: "center",
      fontFamily: "'DM Mono', monospace", fontSize: size * 0.38,
      color: `hsla(${hue},60%,75%,1)`, fontWeight: 600,
    }}>
      {initials}
    </div>
  );
}

/* ── Custom Dropdown ── */
function Dropdown({ value, options, onChange, disabled, compact = false }) {
  const [open, setOpen] = useState(false);
  const ref = useRef();
  const current = options.find((o) => o.value === value) || options[0];
  const role = ROLES[value];

  useEffect(() => {
    const fn = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, []);

  const triggerStyle = {
    display: "inline-flex", alignItems: "center", gap: 7,
    padding: compact ? "5px 10px" : "6px 12px",
    borderRadius: 8, cursor: disabled ? "not-allowed" : "pointer",
    background: open ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.04)",
    border: `1px solid ${open ? "rgba(255,255,255,0.2)" : "rgba(255,255,255,0.1)"}`,
    color: role ? role.color : "rgba(255,255,255,0.65)",
    fontSize: compact ? 11 : 12,
    fontFamily: "'DM Mono', monospace", letterSpacing: "0.04em",
    transition: "all 0.12s", userSelect: "none",
    opacity: disabled ? 0.4 : 1,
    whiteSpace: "nowrap",
  };

  const chevron = (
    <svg width="8" height="5" viewBox="0 0 8 5" fill="none" style={{ transition: "transform 0.15s", transform: open ? "rotate(180deg)" : "rotate(0deg)", opacity: 0.4, flexShrink: 0 }}>
      <path d="M1 1l3 3 3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );

  return (
    <div ref={ref} style={{ position: "relative", display: "inline-block" }}>
      <div onClick={() => !disabled && setOpen((p) => !p)} style={triggerStyle}>
        {role && <span style={{ width: 6, height: 6, borderRadius: "50%", background: role.color, flexShrink: 0 }} />}
        {current.label}
        {chevron}
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.1 }}
            style={{
              position: "absolute", top: "calc(100% + 6px)", left: 0,
              zIndex: 200, minWidth: "100%",
              background: "#18181b",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: 10,
              boxShadow: "0 12px 40px rgba(0,0,0,0.7)",
              overflow: "hidden",
              padding: "4px",
            }}
          >
            {options.map((o) => {
              const r = ROLES[o.value];
              const isSelected = o.value === value;
              return (
                <div
                  key={o.value}
                  onClick={() => { onChange(o.value); setOpen(false); }}
                  style={{
                    display: "flex", alignItems: "center", gap: 9,
                    padding: "8px 12px", borderRadius: 7, cursor: "pointer",
                    background: isSelected ? "rgba(255,255,255,0.06)" : "transparent",
                    transition: "background 0.1s",
                    fontSize: 12, fontFamily: "'DM Mono', monospace",
                    color: r ? r.color : "rgba(255,255,255,0.55)",
                    letterSpacing: "0.04em",
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = "rgba(255,255,255,0.07)"}
                  onMouseLeave={(e) => e.currentTarget.style.background = isSelected ? "rgba(255,255,255,0.06)" : "transparent"}
                >
                  {r
                    ? <span style={{ width: 6, height: 6, borderRadius: "50%", background: r.color, flexShrink: 0 }} />
                    : <span style={{ width: 6, height: 6, borderRadius: "50%", background: "rgba(255,255,255,0.2)", flexShrink: 0 }} />
                  }
                  {o.label}
                  {isSelected && (
                    <span style={{ marginLeft: "auto", color: GOLD, fontSize: 10 }}>✓</span>
                  )}
                </div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── Inline Confirm Popover ── */
function ConfirmPopover({ onConfirm, onCancel }) {
  const ref = useRef();
  useEffect(() => {
    const fn = (e) => { if (ref.current && !ref.current.contains(e.target)) onCancel(); };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, [onCancel]);

  return (
    <motion.div ref={ref}
      initial={{ opacity: 0, scale: 0.92, y: -4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.92, y: -4 }}
      transition={{ duration: 0.12 }}
      style={{
        position: "absolute", right: 0, top: "calc(100% + 8px)", zIndex: 300,
        background: "#1a1a1c", border: "1px solid rgba(220,60,60,0.3)",
        borderRadius: 10, padding: "14px 16px", width: 220,
        boxShadow: "0 8px 32px rgba(0,0,0,0.6)",
      }}>
      <p style={{ margin: "0 0 10px", fontSize: 12, color: "rgba(255,255,255,0.55)", lineHeight: 1.5 }}>
        Delete this profile document? This removes their tags, bio, and social settings.
      </p>
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={onCancel} style={{ flex: 1, padding: "6px 0", borderRadius: 7, cursor: "pointer", background: "transparent", border: "1px solid rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.5)", fontSize: 12 }}>
          Cancel
        </button>
        <button onClick={onConfirm} style={{ flex: 1, padding: "6px 0", borderRadius: 7, cursor: "pointer", background: "rgba(220,60,60,0.15)", border: "1px solid rgba(220,60,60,0.3)", color: "#f47373", fontSize: 12, fontWeight: 600 }}>
          Delete
        </button>
      </div>
    </motion.div>
  );
}

/* ── User Row ── */
function UserRow({ u, onRoleChange, onDelete, isSaving }) {
  const [showConfirm, setShowConfirm] = useState(false);
  const [localRole, setLocalRole] = useState(u.role || "user");
  const [hovered, setHovered] = useState(false);

  const handleRole = (val) => { setLocalRole(val); onRoleChange(u.$id, val); };

  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.25 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: "flex", alignItems: "center", gap: 12,
        padding: "11px 16px",
        borderBottom: "1px solid rgba(255,255,255,0.05)",
        background: hovered ? "rgba(255,255,255,0.025)" : "transparent",
        transition: "background 0.12s",
        flexWrap: "wrap",
      }}
    >
      {/* Avatar + Identity */}
      <Avatar username={u.username} avatarUrl={u.avatar_url} />
      <div style={{ flex: 1, minWidth: 120 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontSize: 14, fontWeight: 600, color: "#fff" }}>@{u.username || "N/A"}</span>
          <RoleBadge role={localRole} />
        </div>
        {u.join_date && (
          <span style={{ fontSize: 11, color: "rgba(255,255,255,0.2)", marginTop: 2, display: "block" }}>
            joined {new Date(u.join_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
          </span>
        )}
      </div>

      {/* Actions */}
      <div style={{
        display: "flex", alignItems: "center", gap: 8,
        opacity: hovered || showConfirm || isSaving ? 1 : 0.2,
        transition: "opacity 0.15s",
        flexShrink: 0,
      }}>
        {isSaving ? (
          <Spinner size={16} color={GOLD} />
        ) : (
          <>
            <Dropdown
              value={localRole}
              options={ROLE_OPTIONS}
              onChange={handleRole}
              disabled={isSaving}
              compact
            />

            {/* Delete */}
            <div style={{ position: "relative" }}>
              <button
                onClick={() => setShowConfirm(true)}
                disabled={isSaving}
                title="Delete profile document"
                style={{
                  width: 30, height: 30, borderRadius: 7, cursor: "pointer",
                  background: showConfirm ? "rgba(220,60,60,0.15)" : "rgba(220,60,60,0.07)",
                  border: `1px solid ${showConfirm ? "rgba(220,60,60,0.35)" : "rgba(220,60,60,0.15)"}`,
                  color: "#f47373", display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 15, transition: "all 0.12s",
                }}
              >
                ✕
              </button>
              <AnimatePresence>
                {showConfirm && (
                  <ConfirmPopover
                    onConfirm={() => { setShowConfirm(false); onDelete(u.$id); }}
                    onCancel={() => setShowConfirm(false)}
                  />
                )}
              </AnimatePresence>
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
}

/* ── Stat Pill ── */
function StatPill({ label, count, color }) {
  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center",
      padding: "8px 16px", borderRadius: 9,
      background: "rgba(255,255,255,0.03)",
      border: "1px solid rgba(255,255,255,0.07)",
    }}>
      <span style={{ fontSize: 20, fontWeight: 600, color: color || "#fff", fontFamily: "'DM Mono', monospace" }}>{count}</span>
      <span style={{ fontSize: 10, color: "rgba(255,255,255,0.3)", letterSpacing: "0.08em", marginTop: 2 }}>{label}</span>
    </div>
  );
}

/* ── Main ── */
export function Users() {
  useFonts();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingUserId, setSavingUserId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [searchFocused, setSearchFocused] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = "error") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    (async () => {
      try {
        const res = await databases.listDocuments(DATABASE_ID, COLLECTION_ID);
        setUsers(res.documents);
      } catch (err) {
        showToast("Failed to load users: " + err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleRoleChange = async (docId, newRole) => {
    setSavingUserId(docId);
    try {
      await databases.updateDocument(DATABASE_ID, COLLECTION_ID, docId, { role: newRole });
      setUsers((prev) => prev.map((u) => u.$id === docId ? { ...u, role: newRole } : u));
    } catch (err) {
      showToast("Failed to update role: " + err.message);
    } finally { setSavingUserId(null); }
  };

  const handleDelete = async (docId) => {
    setSavingUserId(docId);
    try {
      await databases.deleteDocument(DATABASE_ID, COLLECTION_ID, docId);
      setUsers((prev) => prev.filter((u) => u.$id !== docId));
    } catch (err) {
      showToast("Failed to delete profile: " + err.message);
    } finally { setSavingUserId(null); }
  };

  const filtered = users.filter((u) => {
    const q = searchQuery.toLowerCase();
    const matchQuery = !q ||
      (u.username || "").toLowerCase().includes(q) ||
      (u.role || "").toLowerCase().includes(q);
    const matchRole = roleFilter === "all" || (u.role || "user") === roleFilter;
    return matchQuery && matchRole;
  });

  const roleCounts = users.reduce((acc, u) => {
    const r = u.role || "user";
    acc[r] = (acc[r] || 0) + 1;
    return acc;
  }, {});

  return (
    <div style={{
      fontFamily: "'Inter', system-ui, sans-serif",
      color: "#fff",
      minHeight: "100vh",
      background: "linear-gradient(160deg, #0e0e10 0%, #111113 100%)",
      padding: "clamp(20px, 4vw, 40px) clamp(16px, 4vw, 32px)",
    }}>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
            style={{
              position: "fixed", top: 16, right: 16, zIndex: 500,
              padding: "10px 16px", borderRadius: 10,
              background: toast.type === "success" ? "rgba(50,180,100,0.12)" : "rgba(220,60,60,0.12)",
              border: `1px solid ${toast.type === "success" ? "rgba(50,180,100,0.3)" : "rgba(220,60,60,0.3)"}`,
              color: toast.type === "success" ? "#5ce89b" : "#f47373",
              fontSize: 13, maxWidth: 320,
            }}
          >
            {toast.msg}
          </motion.div>
        )}
      </AnimatePresence>

      <div style={{ maxWidth: 800, margin: "0 auto" }}>

        {/* Header */}
        <div style={{ marginBottom: 28 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: GOLD }} />
            <h1 style={{ margin: 0, fontFamily: "'Instrument Serif', serif", fontSize: "clamp(22px, 4vw, 30px)", fontWeight: 400, color: "#fff" }}>
              User Management
            </h1>
          </div>
          <p style={{ margin: "0 0 20px 18px", fontSize: 13, color: "rgba(255,255,255,0.3)" }}>
            Manage roles, view profiles, and remove documents.
          </p>

          {!loading && (
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", paddingLeft: 18 }}>
              <StatPill label="TOTAL" count={users.length} color="#fff" />
              <StatPill label="ADMINS" count={roleCounts.super_admin || 0} color={ROLES.super_admin.color} />
              <StatPill label="MODS" count={roleCounts.moderator || 0} color={ROLES.moderator.color} />
              <StatPill label="CONTRIBUTORS" count={roleCounts.contributor || 0} color={ROLES.contributor.color} />
              <StatPill label="MEMBERS" count={roleCounts.user || 0} color={ROLES.user.color} />
            </div>
          )}
        </div>

        {/* Table card */}
        <div style={{
          background: "rgba(255,255,255,0.025)",
          border: "1px solid rgba(255,255,255,0.08)",
          borderLeft: `3px solid ${GOLD}`,
          borderRadius: 12, overflow: "visible",
        }}>

          {/* Toolbar */}
          <div style={{
            display: "flex", gap: 10, padding: "12px 16px",
            borderBottom: "1px solid rgba(255,255,255,0.06)",
            background: "rgba(255,255,255,0.02)",
            borderRadius: "9px 9px 0 0",
            flexWrap: "wrap", alignItems: "center",
          }}>
            {/* Search */}
            <div style={{ position: "relative", flex: 1, minWidth: 180 }}>
              <span style={{
                position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)",
                color: searchFocused ? GOLD : "rgba(255,255,255,0.25)", fontSize: 14, pointerEvents: "none",
                transition: "color 0.15s",
              }}>⌕</span>
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                placeholder="Search by username…"
                style={{
                  width: "100%", boxSizing: "border-box",
                  background: "rgba(255,255,255,0.05)",
                  border: `1px solid ${searchFocused ? GOLD : "rgba(255,255,255,0.1)"}`,
                  borderRadius: 8, padding: "7px 12px 7px 30px",
                  color: "#fff", fontSize: 13, outline: "none",
                  fontFamily: "inherit", transition: "border-color 0.15s",
                }}
              />
            </div>

            {/* Role filter custom dropdown */}
            <Dropdown
              value={roleFilter}
              options={FILTER_OPTIONS}
              onChange={setRoleFilter}
            />

            <div style={{ fontSize: 11, fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.2)", whiteSpace: "nowrap" }}>
              {filtered.length} / {users.length}
            </div>
          </div>

          {/* Column labels */}
          {!loading && filtered.length > 0 && (
            <div style={{
              display: "flex", padding: "7px 16px",
              background: "rgba(255,255,255,0.015)",
              borderBottom: "1px solid rgba(255,255,255,0.05)",
            }}>
              <span style={{ flex: 1, fontSize: 10, fontFamily: "'DM Mono', monospace", letterSpacing: "0.1em", color: "rgba(255,255,255,0.18)", textTransform: "uppercase" }}>User</span>
              <span style={{ fontSize: 10, fontFamily: "'DM Mono', monospace", letterSpacing: "0.1em", color: "rgba(255,255,255,0.18)", textTransform: "uppercase" }}>Actions</span>
            </div>
          )}

          {/* Rows */}
          {loading ? (
            <div style={{ padding: 64, display: "flex", justifyContent: "center", alignItems: "center", gap: 12, color: "rgba(255,255,255,0.3)" }}>
              <Spinner size={20} color={GOLD} />
              <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 12, letterSpacing: "0.08em" }}>loading users…</span>
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: 56, textAlign: "center" }}>
              <p style={{ margin: 0, fontSize: 32, opacity: 0.15 }}>◎</p>
              <p style={{ margin: "10px 0 0", fontSize: 13, color: "rgba(255,255,255,0.3)" }}>
                {searchQuery || roleFilter !== "all" ? "No users match your filters." : "No registered user profiles found."}
              </p>
            </div>
          ) : (
            <div>
              {filtered.map((u) => (
                <UserRow
                  key={u.$id}
                  u={u}
                  onRoleChange={handleRoleChange}
                  onDelete={handleDelete}
                  isSaving={savingUserId === u.$id}
                />
              ))}
            </div>
          )}
        </div>

        {!loading && filtered.length > 0 && (
          <p style={{ marginTop: 12, textAlign: "right", fontSize: 11, fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.13)" }}>
            hover a row to reveal actions
          </p>
        )}
      </div>
    </div>
  );
}