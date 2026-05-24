import { useState } from "react";
import { Link } from "react-router-dom";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey, clearCache, setCache } from "@/lib/queryCache";
import { useToast } from "@/context/ToastContext";
import { motion, AnimatePresence } from "framer-motion";
import {
  Check, X, Trash2, Clock, User, Loader2, Eye,
  Music2, TicketCheck
} from "lucide-react";
import { awardXP } from "@/lib/xp";

const DB = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const CONCERT_COLL = "concert_proofs";

const STATUS_FILTERS = ["all", "pending", "approved", "rejected"];

const STATUS_STYLES = {
  pending: { color: "#E8B84B", bg: "rgba(232,184,75,0.08)", border: "rgba(232,184,75,0.2)" },
  approved: { color: "#10B981", bg: "rgba(16,185,129,0.08)", border: "rgba(16,185,129,0.2)" },
  rejected: { color: "#EF4444", bg: "rgba(239,68,68,0.08)", border: "rgba(239,68,68,0.2)" },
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

function CountBadge({ proofs, filter }) {
  const counts = { all: proofs.length };
  proofs.forEach(p => { counts[p.status] = (counts[p.status] ?? 0) + 1; });
  const n = counts[filter] ?? 0;
  if (!n) return null;
  return (
    <span style={{
      marginLeft: "6px",
      fontSize: "10px",
      fontFamily: "'DM Mono', monospace",
      fontWeight: "bold",
      opacity: 0.5
    }}>
      {n}
    </span>
  );
}

export function ConcertProofs() {
  const { showSuccess, showError } = useToast();
  const [updatingId, setUpdatingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [filter, setFilter] = useState("pending");
  const [activeImage, setActiveImage] = useState(null);

  const { data: proofsRaw, loading, refetch } = useQuery(
    cacheKey("admin", "concert_proofs"),
    async () => {
      const res = await databases.listDocuments(DB, CONCERT_COLL, [
        Query.orderDesc("created_at"),
        Query.limit(200),
      ]);
      return res.documents;
    },
    { ttl: 30 * 1000 }
  );

  const proofs = proofsRaw ?? [];

  const sorted = [...proofs].sort((a, b) => {
    if (a.status === "pending" && b.status !== "pending") return -1;
    if (a.status !== "pending" && b.status === "pending") return 1;
    return new Date(b.created_at) - new Date(a.created_at);
  });

  const filtered = sorted.filter(p => filter === "all" || p.status === filter);

  const setCacheLocal = (key, data) => {
    setCache(key, data, 30 * 1000);
    refetch();
  };

  const handleUpdateStatus = async (id, newStatus) => {
    setUpdatingId(id);
    const updated = (proofsRaw ?? []).map(p => p.$id === id ? { ...p, status: newStatus } : p);
    setCacheLocal(cacheKey("admin", "concert_proofs"), updated);
    try {
      const item = proofs.find(p => p.$id === id);
      await databases.updateDocument(DB, CONCERT_COLL, id, { status: newStatus });
      showSuccess(`Status updated to ${newStatus}`);
      if (newStatus === "approved" && item?.status !== "approved" && item?.user_id) {
        await awardXP(item.user_id, 20, `Concert proof approved: ${item.show_name}`);
      }
      clearCache("profile"); clearCache("user_badges"); clearCache("admin");
    } catch (err) {
      showError("Could not update: " + err.message);
      refetch();
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (id) => {
    setDeletingId(id);
    setCacheLocal(cacheKey("admin", "concert_proofs"), (proofsRaw ?? []).filter(p => p.$id !== id));
    try {
      await databases.deleteDocument(DB, CONCERT_COLL, id);
      showSuccess("Submission deleted.");
      clearCache("profile"); clearCache("user_badges"); clearCache("admin");
    } catch (err) {
      showError("Could not delete: " + err.message);
      refetch();
    } finally {
      setDeletingId(null);
    }
  };

  const pendingCount = proofs.filter(p => p.status === "pending").length;

  return (
    <div style={{ maxWidth: "1000px", marginLeft: "auto", marginRight: "auto", display: "flex", flexDirection: "column", gap: "24px", paddingBottom: "40px" }}>

      {/* ── Header ── */}
      <div style={{ display: "flex", flexDirection: "column", gap: "16px", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <TicketCheck style={{ height: "16px", width: "16px", color: "#E8B84B" }} />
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
            Concert Memories
          </h1>
          <p style={{ margin: 0, fontSize: "14px", color: "rgba(255,255,255,0.45)", maxWidth: "480px", lineHeight: "1.5" }}>
            Review fan-submitted concert proof. Approving awards +20 XP and unlocks badges.
          </p>
        </div>

        {pendingCount > 0 && (
          <div 
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "8px 14px",
              borderRadius: "12px",
              background: "rgba(232,184,75,0.08)",
              border: "1px solid rgba(232,184,75,0.2)",
              alignSelf: "flex-start",
              flexShrink: 0
            }}
          >
            <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#E8B84B" }} />
            <span style={{ fontSize: "12px", fontWeight: 600, color: "#E8B84B", fontFamily: "'Inter', sans-serif" }}>
              {pendingCount} awaiting review
            </span>
          </div>
        )}
      </div>

      {/* ── Filter tabs ── */}
      <div 
        style={{
          display: "flex",
          alignItems: "center",
          gap: "6px",
          padding: "4px",
          background: "rgba(255,255,255,0.02)",
          border: "1px solid rgba(255,255,255,0.07)",
          borderRadius: "12px",
          width: "fit-content"
        }}
      >
        {STATUS_FILTERS.map(t => (
          <button
            key={t}
            onClick={() => setFilter(t)}
            style={{
              padding: "6px 14px",
              borderRadius: "8px",
              fontSize: "12px",
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              border: "none",
              cursor: "pointer",
              transition: "all 0.15s ease",
              background: filter === t ? "#E8B84B" : "transparent",
              color: filter === t ? "#111113" : "rgba(255, 255, 255, 0.45)"
            }}
            onMouseEnter={(e) => {
              if (filter !== t) {
                e.currentTarget.style.color = "#fff";
                e.currentTarget.style.background = "rgba(255,255,255,0.02)";
              }
            }}
            onMouseLeave={(e) => {
              if (filter !== t) {
                e.currentTarget.style.color = "rgba(255, 255, 255, 0.45)";
                e.currentTarget.style.background = "transparent";
              }
            }}
          >
            {t}
            <CountBadge proofs={proofs} filter={t} />
          </button>
        ))}
      </div>

      {/* ── Content ── */}
      {loading && proofs.length === 0 ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "100px 0", gap: "12px" }}>
          <Loader2 style={{ height: "24px", width: "24px", color: "#E8B84B", animation: "spin 1s linear infinite" }} />
          <p style={{ fontSize: "12px", color: "rgba(255,255,255,0.45)", fontFamily: "'DM Mono', monospace" }}>Loading submissions…</p>
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      ) : filtered.length === 0 ? (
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
            <Music2 style={{ height: "24px", width: "24px", color: "rgba(255,255,255,0.25)" }} />
          </div>
          <div style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: "4px" }}>
            <p style={{ margin: 0, fontWeight: 600, fontSize: "14px", color: "#fff" }}>No submissions here</p>
            <p style={{ margin: 0, fontSize: "12px", color: "rgba(255,255,255,0.35)" }}>No concert proofs match the <span style={{ color: "#E8B84B", fontWeight: 500 }}>{filter}</span> filter.</p>
          </div>
        </motion.div>
      ) : (
        <motion.div
          layout
          style={{
            display: "grid",
            gap: "20px",
            gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))"
          }}
        >
          <AnimatePresence mode="popLayout">
            {filtered.map((pr, i) => {
              const isUpdating = updatingId === pr.$id;
              const isDeleting = deletingId === pr.$id;
              const isBusy = isUpdating || isDeleting;
              const date = new Date(pr.created_at).toLocaleDateString(undefined, {
                month: "short", day: "numeric", year: "numeric",
              });
              const time = new Date(pr.created_at).toLocaleTimeString(undefined, {
                hour: "2-digit", minute: "2-digit",
              });

              return (
                <motion.div
                  key={pr.$id}
                  layout
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.15 } }}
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
                    opacity: pr.status === "rejected" ? 0.6 : 1,
                    transition: "opacity 0.2s"
                  }}
                >
                  {/* Ticket image */}
                  {pr.ticket_image_url ? (
                    <button
                      type="button"
                      onClick={() => setActiveImage(pr.ticket_image_url)}
                      style={{
                        position: "relative",
                        width: "100%",
                        aspectRatio: "16/9",
                        overflow: "hidden",
                        background: "rgba(255,255,255,0.01)",
                        border: "none",
                        borderBottom: "1px solid rgba(255, 255, 255, 0.07)",
                        padding: 0,
                        cursor: "pointer",
                        display: "block"
                      }}
                    >
                      <img
                        src={pr.ticket_image_url}
                        alt="Proof"
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover"
                        }}
                      />
                      <div 
                        style={{
                          position: "absolute",
                          inset: 0,
                          background: "rgba(0,0,0,0.5)",
                          opacity: 0,
                          transition: "opacity 0.2s",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center"
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.opacity = 1}
                        onMouseLeave={(e) => e.currentTarget.style.opacity = 0}
                      >
                        <Eye style={{ height: "20px", width: "20px", color: "#fff" }} />
                      </div>
                    </button>
                  ) : (
                    <div 
                      style={{
                        width: "100%",
                        aspectRatio: "16/9",
                        background: "rgba(255,255,255,0.01)",
                        borderBottom: "1px solid rgba(255, 255, 255, 0.07)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center"
                      }}
                    >
                      <TicketCheck style={{ height: "32px", width: "32px", color: "rgba(255,255,255,0.1)" }} />
                    </div>
                  )}

                  {/* Card body */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "16px", padding: "16px", flex: 1 }}>
                    {/* Top row: user + status */}
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "8px" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px", minWidth: 0 }}>
                        <Link
                          to={`/profile/${pr.username}`}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            fontSize: "13px",
                            fontWeight: 600,
                            color: "#fff",
                            textDecoration: "none",
                            transition: "color 0.15s"
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.color = "#E8B84B"}
                          onMouseLeave={(e) => e.currentTarget.style.color = "#fff"}
                        >
                          <User style={{ height: "14px", width: "14px", color: "rgba(255,255,255,0.4)", flexShrink: 0 }} />
                          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>@{pr.username}</span>
                        </Link>
                        <p style={{ margin: 0, fontSize: "10px", color: "rgba(255,255,255,0.3)", display: "flex", alignItems: "center", gap: "4px", paddingLeft: "2px" }}>
                          <Clock style={{ height: "10px", width: "10px" }} />
                          {date} · {time}
                        </p>
                      </div>
                      <StatusPill status={pr.status} />
                    </div>

                    {/* Show name */}
                    <div style={{ flex: 1 }}>
                      <p style={{
                        fontFamily: "'DM Mono', monospace",
                        fontSize: "10px",
                        letterSpacing: "0.1em",
                        textTransform: "uppercase",
                        color: "rgba(255,255,255,0.35)",
                        margin: "0 0 4px 0",
                        fontWeight: 500
                      }}>
                        Concert Show
                      </p>
                      <p style={{ margin: 0, fontSize: "14px", fontWeight: 600, color: "#fff", lineHeight: "1.4" }}>{pr.show_name}</p>
                    </div>

                    {/* Action row */}
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", paddingTop: "12px", borderTop: "1px solid rgba(255,255,255,0.05)" }}>
                      {pr.status === "pending" ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(pr.$id, "approved")}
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
                            onMouseEnter={(e) => { if (!isBusy) e.currentTarget.style.background = "#059669"; }}
                            onMouseLeave={(e) => { if (!isBusy) e.currentTarget.style.background = "#10B981"; }}
                          >
                            {isUpdating ? <Loader2 style={{ height: "14px", width: "14px", animation: "spin 1s linear infinite" }} /> : <Check style={{ height: "14px", width: "14px" }} />}
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(pr.$id, "rejected")}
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
                            onMouseEnter={(e) => {
                              if (!isBusy) {
                                e.currentTarget.style.background = "rgba(220,60,60,0.15)";
                                e.currentTarget.style.color = "#ffbaba";
                              }
                            }}
                            onMouseLeave={(e) => {
                              if (!isBusy) {
                                e.currentTarget.style.background = "rgba(220,60,60,0.08)";
                                e.currentTarget.style.color = "#ff8c8c";
                              }
                            }}
                          >
                            {isUpdating ? <Loader2 style={{ height: "14px", width: "14px", animation: "spin 1s linear infinite" }} /> : <X style={{ height: "14px", width: "14px" }} />}
                            Reject
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleUpdateStatus(pr.$id, "pending")}
                          disabled={isBusy}
                          style={{
                            flex: 1,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "6px",
                            height: "32px",
                            borderRadius: "8px",
                            background: "transparent",
                            border: "1px solid rgba(255,255,255,0.12)",
                            color: "rgba(255,255,255,0.7)",
                            fontSize: "12px",
                            fontWeight: 600,
                            cursor: "pointer",
                            transition: "all 0.15s ease",
                            opacity: isBusy ? 0.5 : 1
                          }}
                          onMouseEnter={(e) => {
                            if (!isBusy) {
                              e.currentTarget.style.background = "rgba(255,255,255,0.02)";
                              e.currentTarget.style.color = "#fff";
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (!isBusy) {
                              e.currentTarget.style.background = "transparent";
                              e.currentTarget.style.color = "rgba(255,255,255,0.7)";
                            }
                          }}
                        >
                          {isUpdating ? <Loader2 style={{ height: "14px", width: "14px", animation: "spin 1s linear infinite" }} /> : null}
                          Re-review
                        </button>
                      )}

                      <div style={{ position: "relative" }}>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(pr.$id)}
                          disabled={isBusy}
                          title="Delete permanently"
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
                          onMouseEnter={(e) => {
                            e.currentTarget.style.color = "#ef4444";
                            e.currentTarget.style.border = "1px solid rgba(239,68,68,0.3)";
                            e.currentTarget.style.background = "rgba(239,68,68,0.05)";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.color = "rgba(255,255,255,0.45)";
                            e.currentTarget.style.border = "1px solid rgba(255, 255, 255, 0.1)";
                            e.currentTarget.style.background = "rgba(255,255,255,0.02)";
                          }}
                        >
                          {isDeleting ? <Loader2 style={{ height: "14px", width: "14px", animation: "spin 1s linear infinite" }} /> : <Trash2 style={{ height: "14px", width: "14px" }} />}
                        </button>

                        <AnimatePresence>
                          {confirmDeleteId === pr.$id && (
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
                                Permanently delete this concert memory submission?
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
                                  onClick={(e) => { e.stopPropagation(); setConfirmDeleteId(null); handleDelete(pr.$id); }}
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

      {/* ── Lightbox ── */}
      <AnimatePresence>
        {activeImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => setActiveImage(null)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 9999,
              background: "rgba(0,0,0,0.92)",
              backdropFilter: "blur(8px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px"
            }}
          >
            <button
              type="button"
              onClick={() => setActiveImage(null)}
              style={{
                position: "absolute",
                top: "16px",
                right: "16px",
                width: "36px",
                height: "36px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: "50%",
                background: "rgba(255,255,255,0.08)",
                border: "1px solid rgba(255,255,255,0.1)",
                color: "#fff",
                cursor: "pointer",
                transition: "all 0.15s"
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = "rgba(255,255,255,0.15)"}
              onMouseLeave={(e) => e.currentTarget.style.background = "rgba(255,255,255,0.08)"}
            >
              <X style={{ height: "16px", width: "16px" }} />
            </button>
            <motion.img
              initial={{ scale: 0.93, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.93, opacity: 0 }}
              transition={{ duration: 0.2 }}
              src={activeImage}
              alt="Full-size proof"
              onClick={e => e.stopPropagation()}
              style={{
                maxWidth: "100%",
                maxHeight: "88vh",
                borderRadius: "16px",
                objectFit: "contain",
                boxShadow: "0 25px 50px rgba(0,0,0,0.8)",
                border: "1px solid rgba(255,255,255,0.1)"
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}