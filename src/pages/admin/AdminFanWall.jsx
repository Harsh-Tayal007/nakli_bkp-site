import { useState } from "react";
import { Link } from "react-router-dom";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey, clearCache, setCache } from "@/lib/queryCache";
import { useToast } from "@/context/ToastContext";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Check, X, Trash2, ShieldAlert, Clock, Pin, PinOff,
  User, MessageSquare, Loader2, CheckCircle2
} from "lucide-react";
import { awardXP } from "@/lib/xp";

const DB = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const POSTS = "fan_wall_posts";

export function AdminFanWall() {
  const { showSuccess, showError } = useToast();
  const [updatingId, setUpdatingId] = useState(null);
  const [pinningId, setPinningId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [filter, setFilter] = useState("all"); // 'all', 'pending', 'approved', 'pinned'

  // Fetch ALL fan wall posts
  const { data: postsRaw, loading, refetch } = useQuery(
    cacheKey("admin", "fanwall_posts"),
    async () => {
      const res = await databases.listDocuments(DB, POSTS, [
        Query.orderDesc("created_at"),
        Query.limit(200),
      ]);
      return res.documents;
    },
    { ttl: 30 * 1000 } // fast cache for admin screen
  );

  const posts = postsRaw ?? [];

  // Sort: Pending first, then Pinned, then created_at desc
  const sortedPosts = [...posts].sort((a, b) => {
    if (!a.is_approved && b.is_approved) return -1;
    if (a.is_approved && !b.is_approved) return 1;
    if (a.is_pinned && !b.is_pinned) return -1;
    if (!a.is_pinned && b.is_pinned) return 1;
    return new Date(b.created_at) - new Date(a.created_at);
  });

  const filteredPosts = sortedPosts.filter(post => {
    if (filter === "all") return true;
    if (filter === "pending") return !post.is_approved;
    if (filter === "approved") return post.is_approved;
    if (filter === "pinned") return post.is_pinned;
    return true;
  });

  const handleApproveUpdate = async (id, approveValue) => {
    setUpdatingId(id);

    // Optimistic UI cache update
    const cacheHit = postsRaw ?? [];
    const updatedList = cacheHit.map(p => p.$id === id ? { ...p, is_approved: approveValue } : p);
    setCacheLocal(cacheKey("admin", "fanwall_posts"), updatedList);

    try {
      const postItem = posts.find(p => p.$id === id);
      const wasApprovedBefore = postItem?.is_approved;

      await databases.updateDocument(DB, POSTS, id, { is_approved: approveValue });
      showSuccess(approveValue ? "Post approved!" : "Post unapproved!");

      if (approveValue && !wasApprovedBefore && postItem?.user_id) {
        await awardXP(postItem.user_id, 5, "Fan wall post approved");
      }

      clearCache("fanwall");
      clearCache("admin");
    } catch (err) {
      showError("Could not update status: " + err.message);
      refetch();
    } finally {
      setUpdatingId(null);
    }
  };

  const handlePinToggle = async (id, pinValue) => {
    setPinningId(id);

    // Optimistic UI cache update
    const cacheHit = postsRaw ?? [];
    const updatedList = cacheHit.map(p => p.$id === id ? { ...p, is_pinned: pinValue } : p);
    setCacheLocal(cacheKey("admin", "fanwall_posts"), updatedList);

    try {
      await databases.updateDocument(DB, POSTS, id, { is_pinned: pinValue });
      showSuccess(pinValue ? "Post pinned to top!" : "Post unpinned!");
      clearCache("fanwall");
      clearCache("admin");
    } catch (err) {
      showError("Could not toggle pin: " + err.message);
      refetch();
    } finally {
      setPinningId(null);
    }
  };

  const handleDelete = async (id) => {
    setDeletingId(id);

    // Optimistic UI cache update
    const cacheHit = postsRaw ?? [];
    const updatedList = cacheHit.filter(p => p.$id !== id);
    setCacheLocal(cacheKey("admin", "fanwall_posts"), updatedList);

    try {
      await databases.deleteDocument(DB, POSTS, id);
      showSuccess("Message deleted permanently!");
      clearCache("fanwall");
      clearCache("admin");
    } catch (err) {
      showError("Could not delete message: " + err.message);
      refetch();
    } finally {
      setDeletingId(null);
    }
  };

  // Direct, safe ES6 cache setter
  const setCacheLocal = (key, data) => {
    setCache(key, data, 30 * 1000);
    refetch();
  };

  return (
    <div style={{ maxWidth: "1000px", marginLeft: "auto", marginRight: "auto", display: "flex", flexDirection: "column", gap: "24px", paddingBottom: "40px" }}>
      {/* Header */}
      <div style={{ display: "flex", flexDirection: "column", mdDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: "16px", borderBottom: "1px solid rgba(255,255,255,0.07)", paddingBottom: "24px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <h1 style={{
            fontFamily: "'Instrument Serif', serif",
            fontStyle: "italic",
            fontSize: "36px",
            fontWeight: 400,
            color: "#fff",
            margin: 0,
            lineHeight: 1.1,
            display: "flex",
            alignItems: "center",
            gap: "10px"
          }}>
            <ShieldAlert style={{ height: "30px", width: "30px", color: "#E8B84B" }} /> Moderate Fan Wall
          </h1>
          <p style={{ margin: 0, fontSize: "14px", color: "rgba(255,255,255,0.45)" }}>
            Review and moderate fan messages on the Fan Wall. Promote, pin, or reject posts to maintain high quality.
          </p>
        </div>

        {/* Filters */}
        <div 
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            padding: "4px",
            background: "rgba(255,255,255,0.02)",
            border: "1px solid rgba(255,255,255,0.07)",
            borderRadius: "12px",
            alignSelf: "flex-start"
          }}
        >
          {["all", "pending", "approved", "pinned"].map(tab => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              style={{
                padding: "6px 14px",
                borderRadius: "8px",
                fontSize: "12px",
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                border: "none",
                cursor: "pointer",
                transition: "all 0.15s",
                background: filter === tab ? "#E8B84B" : "transparent",
                color: filter === tab ? "#111113" : "rgba(255, 255, 255, 0.45)"
              }}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {loading && posts.length === 0 ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "100px 0", gap: "12px" }}>
          <Loader2 style={{ height: "24px", width: "24px", color: "#E8B84B", animation: "spin 1s linear infinite" }} />
          <p style={{ fontSize: "12px", color: "rgba(255,255,255,0.45)", fontFamily: "'DM Mono', monospace" }}>Loading wall posts...</p>
        </div>
      ) : filteredPosts.length === 0 ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "80px 0", gap: "16px", background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: "16px" }}>
          <div style={{ width: "56px", height: "56px", borderRadius: "16px", background: "rgba(255,255,255,0.02)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <MessageSquare style={{ height: "24px", width: "24px", color: "rgba(255,255,255,0.25)" }} />
          </div>
          <div style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: "4px" }}>
            <p style={{ margin: 0, fontWeight: 600, fontSize: "14px", color: "#fff" }}>No posts found</p>
            <p style={{ margin: 0, fontSize: "12px", color: "rgba(255,255,255,0.35)", maxWidth: "260px" }}>
              {filter === "all" 
                ? "There are no fan wall posts written yet." 
                : `There are no wall posts currently matching the "${filter}" filter.`}
            </p>
          </div>
        </div>
      ) : (
        <div 
          style={{
            display: "grid",
            gap: "20px",
            gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))"
          }}
        >
          {filteredPosts.map((post) => {
            const isUpdating = updatingId === post.$id;
            const isPinning = pinningId === post.$id;
            const isDeleting = deletingId === post.$id;
            const isBusy = isUpdating || isPinning || isDeleting;

            return (
              <motion.div
                key={post.$id}
                layout
                style={{
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  padding: "20px",
                  borderRadius: "10px",
                  border: post.is_pinned ? "1px solid rgba(232, 184, 75, 0.3)" : "1px solid rgba(255, 255, 255, 0.07)",
                  borderLeft: "3px solid #E8B84B",
                  background: post.is_pinned 
                    ? "linear-gradient(to bottom, rgba(255,255,255,0.025), rgba(232,184,75,0.01))" 
                    : "rgba(255, 255, 255, 0.025)",
                  boxShadow: post.is_pinned ? "0 8px 32px rgba(232,184,75,0.03)" : "none"
                }}
              >
                <div>
                  {/* Info Header */}
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", marginBottom: "16px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                      <div 
                        style={{
                          width: "36px",
                          height: "36px",
                          borderRadius: "50%",
                          overflow: "hidden",
                          border: "1px solid rgba(255,255,255,0.1)",
                          flexShrink: 0,
                          background: "rgba(255,255,255,0.03)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center"
                        }}
                      >
                        {post.avatar_url ? (
                          <img src={post.avatar_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        ) : (
                          <User style={{ height: "16px", width: "16px", color: "rgba(255,255,255,0.4)" }} />
                        )}
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                          <Link 
                            to={`/profile/${post.username}`} 
                            style={{
                              fontWeight: "bold",
                              fontSize: "13px",
                              color: "#fff",
                              textDecoration: "underline",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap"
                            }}
                          >
                            {post.username}
                          </Link>
                          <CheckCircle2 style={{ height: "14px", width: "14px", color: "#E8B84B", flexShrink: 0 }} />
                        </div>
                        <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.3)", display: "flex", alignItems: "center", gap: "4px", marginTop: "2px" }}>
                          <Clock style={{ height: "10px", width: "10px" }} /> {new Date(post.created_at).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
                      {/* Pinned Badge */}
                      {post.is_pinned && (
                        <span 
                          style={{
                            fontSize: "9px",
                            fontFamily: "'DM Mono', monospace",
                            fontWeight: "bold",
                            textTransform: "uppercase",
                            letterSpacing: "0.05em",
                            padding: "2px 8px",
                            borderRadius: "20px",
                            background: "rgba(232,184,75,0.1)",
                            border: "1px solid rgba(232,184,75,0.25)",
                            color: "#E8B84B"
                          }}
                        >
                          Pinned
                        </span>
                      )}

                      {/* Approval Badge */}
                      <span 
                        style={{
                          fontSize: "9px",
                          fontFamily: "'DM Mono', monospace",
                          fontWeight: "bold",
                          textTransform: "uppercase",
                          letterSpacing: "0.05em",
                          padding: "2px 8px",
                          borderRadius: "20px",
                          border: post.is_approved ? "1px solid rgba(16,185,129,0.2)" : "1px solid rgba(232,184,75,0.2)",
                          background: post.is_approved ? "rgba(16,185,129,0.08)" : "rgba(232,184,75,0.08)",
                          color: post.is_approved ? "#10B981" : "#E8B84B"
                        }}
                      >
                        {post.is_approved ? "Approved" : "Pending"}
                      </span>
                    </div>
                  </div>

                  {/* Message body */}
                  <p style={{ margin: "0 0 24px", fontSize: "14px", color: "#fff", lineHeight: "1.6", fontStyle: "italic", fontWeight: 500, breakWords: "break-all" }}>
                    "{post.message}"
                  </p>
                </div>

                {/* Footer Controls */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", paddingTop: "12px", borderTop: "1px solid rgba(255,255,255,0.05)" }}>
                  <div style={{ display: "flex", gap: "8px" }}>
                    {/* Approve / Reject */}
                    {post.is_approved ? (
                      <button
                        onClick={() => handleApproveUpdate(post.$id, false)}
                        disabled={isBusy}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "6px 12px",
                          borderRadius: "8px",
                          background: "rgba(232,184,75,0.08)",
                          border: "1px solid rgba(232,184,75,0.2)",
                          color: "#E8B84B",
                          fontSize: "12px",
                          fontWeight: 600,
                          cursor: "pointer",
                          transition: "all 0.15s ease",
                          opacity: isBusy ? 0.5 : 1
                        }}
                        onMouseEnter={(e) => { if (!isBusy) e.currentTarget.style.background = "rgba(232,184,75,0.15)"; }}
                        onMouseLeave={(e) => { if (!isBusy) e.currentTarget.style.background = "rgba(232,184,75,0.08)"; }}
                      >
                        {isUpdating ? <Loader2 style={{ height: "14px", width: "14px", animation: "spin 1s linear infinite" }} /> : <><X style={{ height: "14px", width: "14px" }} /> Reject</>}
                      </button>
                    ) : (
                      <button
                        onClick={() => handleApproveUpdate(post.$id, true)}
                        disabled={isBusy}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "6px 12px",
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
                        {isUpdating ? <Loader2 style={{ height: "14px", width: "14px", animation: "spin 1s linear infinite" }} /> : <><Check style={{ height: "14px", width: "14px" }} /> Approve</>}
                      </button>
                    )}

                    {/* Pin Toggle */}
                    {post.is_approved && (
                      post.is_pinned ? (
                        <button
                          onClick={() => handlePinToggle(post.$id, false)}
                          disabled={isBusy}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "6px 12px",
                            borderRadius: "8px",
                            background: "rgba(232,184,75,0.08)",
                            border: "1px solid rgba(232,184,75,0.2)",
                            color: "#E8B84B",
                            fontSize: "12px",
                            fontWeight: 600,
                            cursor: "pointer",
                            transition: "all 0.15s ease",
                            opacity: isBusy ? 0.5 : 1
                          }}
                          onMouseEnter={(e) => { if (!isBusy) e.currentTarget.style.background = "rgba(232,184,75,0.15)"; }}
                          onMouseLeave={(e) => { if (!isBusy) e.currentTarget.style.background = "rgba(232,184,75,0.08)"; }}
                        >
                          {isPinning ? <Loader2 style={{ height: "14px", width: "14px", animation: "spin 1s linear infinite" }} /> : <><PinOff style={{ height: "14px", width: "14px" }} /> Unpin</>}
                        </button>
                      ) : (
                        <button
                          onClick={() => handlePinToggle(post.$id, true)}
                          disabled={isBusy}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "6px 12px",
                            borderRadius: "8px",
                            background: "transparent",
                            border: "1px solid rgba(232,184,75,0.2)",
                            color: "#E8B84B",
                            fontSize: "12px",
                            fontWeight: 600,
                            cursor: "pointer",
                            transition: "all 0.15s ease",
                            opacity: isBusy ? 0.5 : 1
                          }}
                          onMouseEnter={(e) => { if (!isBusy) e.currentTarget.style.background = "rgba(232,184,75,0.05)"; }}
                          onMouseLeave={(e) => { if (!isBusy) e.currentTarget.style.background = "transparent"; }}
                        >
                          {isPinning ? <Loader2 style={{ height: "14px", width: "14px", animation: "spin 1s linear infinite" }} /> : <><Pin style={{ height: "14px", width: "14px" }} /> Pin</>}
                        </button>
                      )
                    )}
                  </div>

                  <div style={{ position: "relative" }}>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(post.$id)}
                      disabled={isBusy}
                      style={{
                        background: "transparent",
                        border: "none",
                        cursor: "pointer",
                        color: "rgba(255, 255, 255, 0.45)",
                        padding: "6px",
                        borderRadius: "8px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        transition: "all 0.15s ease",
                        flexShrink: 0
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.color = "#ef4444";
                        e.currentTarget.style.background = "rgba(239,68,68,0.05)";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.color = "rgba(255, 255, 255, 0.45)";
                        e.currentTarget.style.background = "transparent";
                      }}
                    >
                      {isDeleting ? <Loader2 style={{ height: "14px", width: "14px", animation: "spin 1s linear infinite" }} /> : <Trash2 style={{ height: "14px", width: "14px" }} />}
                    </button>

                    <AnimatePresence>
                      {confirmDeleteId === post.$id && (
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
                            boxShadow: "0 8px 30px rgba(0,0,0,0.6)",
                            textAlign: "left"
                          }}
                        >
                          <p style={{ margin: "0 0 10px", fontSize: "11px", color: "rgba(255,255,255,0.7)", lineHeight: "1.4", fontFamily: "'Inter', sans-serif" }}>
                            Permanently delete this wall post?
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
                              onClick={(e) => { e.stopPropagation(); setConfirmDeleteId(null); handleDelete(post.$id); }}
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
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
