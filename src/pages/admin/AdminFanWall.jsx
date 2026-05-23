import { useState } from "react";
import { Link } from "react-router-dom";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey, clearCache, setCache } from "@/lib/queryCache";
import { useToast } from "@/context/ToastContext";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { 
  Check, X, Trash2, ShieldAlert, Clock, Pin, PinOff,
  User, MessageSquare, Loader2, Sparkles, CheckCircle2
} from "lucide-react";
import { awardXP } from "@/lib/xp";

const DB = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const POSTS = "fan_wall_posts";

export function AdminFanWall() {
  const { showSuccess, showError } = useToast();
  const [updatingId, setUpdatingId] = useState(null);
  const [pinningId, setPinningId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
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
    if (!window.confirm("Are you sure you want to permanently delete this message?")) return;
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
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 border-b border-border pb-6">
        <div>
          <h1 className="text-3xl font-heading font-black tracking-tight flex items-center gap-3">
            <ShieldAlert className="h-8 w-8 text-primary animate-pulse" /> Moderate Fan Wall
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Review and moderate fan messages on the Fan Wall. Promote, pin, or reject posts to maintain high quality.
          </p>
        </div>

        {/* Filters */}
        <div className="flex gap-2 bg-card border border-border p-1 rounded-xl shrink-0 self-start md:self-auto">
          {["all", "pending", "approved", "pinned"].map(tab => (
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

      {/* List */}
      {loading && posts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-32 space-y-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Loading wall posts...</p>
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="py-20 text-center bg-card border border-border rounded-2xl p-8 space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mx-auto text-muted-foreground">
            <MessageSquare className="h-8 w-8" />
          </div>
          <h2 className="text-xl font-bold">No posts found</h2>
          <p className="text-muted-foreground text-sm max-w-xs mx-auto">
            {filter === "all" 
              ? "There are no fan wall posts written yet." 
              : `There are no wall posts currently matching the "${filter}" filter.`}
          </p>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {filteredPosts.map((post) => {
            const isUpdating = updatingId === post.$id;
            const isPinning = pinningId === post.$id;
            const isDeleting = deletingId === post.$id;

            return (
              <motion.div
                key={post.$id}
                layout
                className={`p-6 rounded-2xl bg-card border transition-all duration-300 flex flex-col justify-between ${
                  post.is_pinned
                    ? "border-amber-500/40 bg-gradient-to-b from-card to-amber-950/5 shadow-md shadow-amber-500/5"
                    : "border-border hover:border-primary/20"
                }`}
              >
                <div>
                  {/* Info Header */}
                  <div className="flex items-center justify-between gap-4 mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full overflow-hidden border border-border shrink-0 bg-muted flex items-center justify-center">
                        {post.avatar_url ? (
                          <img src={post.avatar_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <User className="h-5 w-5 text-muted-foreground" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <Link 
                            to={`/profile/${post.username}`} 
                            className="font-bold text-sm truncate hover:text-primary transition-colors underline"
                          >
                            {post.username}
                          </Link>
                          <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0" />
                        </div>
                        <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                          <Clock className="h-3 w-3" /> {new Date(post.created_at).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {/* Pinned Badge */}
                      {post.is_pinned && (
                        <span className="text-[9px] bg-amber-500/10 border border-amber-500/30 text-amber-500 font-black uppercase px-2 py-0.5 rounded-full tracking-wider">
                          Pinned
                        </span>
                      )}

                      {/* Approval Badge */}
                      <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border tracking-wider ${
                        post.is_approved
                          ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-500"
                          : "bg-amber-500/10 border-amber-500/30 text-amber-500"
                      }`}>
                        {post.is_approved ? "Approved" : "Pending"}
                      </span>
                    </div>
                  </div>

                  {/* Message body */}
                  <p className="text-foreground text-sm leading-relaxed mb-6 italic font-medium break-words">
                    "{post.message}"
                  </p>
                </div>

                {/* Footer Controls */}
                <div className="flex items-center justify-between gap-3 pt-3 border-t border-border/60">
                  <div className="flex gap-2">
                    {/* Approve / Reject */}
                    {post.is_approved ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleApproveUpdate(post.$id, false)}
                        disabled={isUpdating || isPinning || isDeleting}
                        className="border-amber-500/20 text-amber-500 hover:bg-amber-500/10 font-bold"
                      >
                        {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : <><X className="mr-1.5 h-4 w-4" /> Reject</>}
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => handleApproveUpdate(post.$id, true)}
                        disabled={isUpdating || isPinning || isDeleting}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                      >
                        {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Check className="mr-1.5 h-4 w-4" /> Approve</>}
                      </Button>
                    )}

                    {/* Pin Toggle */}
                    {post.is_approved && (
                      post.is_pinned ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handlePinToggle(post.$id, false)}
                          disabled={isUpdating || isPinning || isDeleting}
                          className="border-amber-500/20 text-amber-500 hover:bg-amber-500/10 font-bold"
                        >
                          {isPinning ? <Loader2 className="h-4 w-4 animate-spin" /> : <><PinOff className="mr-1.5 h-4 w-4" /> Unpin</>}
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handlePinToggle(post.$id, true)}
                          disabled={isUpdating || isPinning || isDeleting}
                          className="border-primary/20 text-primary hover:bg-primary/10 font-bold"
                        >
                          {isPinning ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Pin className="mr-1.5 h-4 w-4" /> Pin</>}
                        </Button>
                      )
                    )}
                  </div>

                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDelete(post.$id)}
                    disabled={isUpdating || isPinning || isDeleting}
                    className="text-muted-foreground hover:text-red-500 hover:bg-red-500/10 shrink-0"
                  >
                    {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  </Button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
