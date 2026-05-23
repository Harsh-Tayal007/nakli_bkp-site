import { useState } from "react";
import { Link } from "react-router-dom";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey, clearCache, setCache } from "@/lib/queryCache";
import { useToast } from "@/context/ToastContext";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { 
  Check, X, Trash2, ShieldAlert, Clock, 
  User, Award, Loader2, Sparkles, AlertCircle, Eye, EyeOff
} from "lucide-react";
import { awardXP } from "@/lib/xp";

const DB = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const CONCERT_COLL = "concert_proofs";

export function ConcertProofs() {
  const { showSuccess, showError } = useToast();
  const [updatingId, setUpdatingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [filter, setFilter] = useState("all"); // 'all', 'pending', 'approved', 'rejected'
  const [activeImage, setActiveImage] = useState(null); // lightbox image preview

  // Fetch ALL concert proofs
  const { data: proofsRaw, loading, refetch } = useQuery(
    cacheKey("admin", "concert_proofs"),
    async () => {
      const res = await databases.listDocuments(DB, CONCERT_COLL, [
        Query.orderDesc("created_at"),
        Query.limit(200),
      ]);
      return res.documents;
    },
    { ttl: 30 * 1000 } // short cache for admin screens
  );

  const proofs = proofsRaw ?? [];

  // Sort: Pending first, then by created_at desc
  const sortedProofs = [...proofs].sort((a, b) => {
    if (a.status === "pending" && b.status !== "pending") return -1;
    if (a.status !== "pending" && b.status === "pending") return 1;
    return new Date(b.created_at) - new Date(a.created_at);
  });

  const filteredProofs = sortedProofs.filter(pr => {
    if (filter === "all") return true;
    return pr.status === filter;
  });

  const handleUpdateStatus = async (id, newStatus) => {
    setUpdatingId(id);

    // Optimistic cache update
    const cacheHit = proofsRaw ?? [];
    const updatedList = cacheHit.map(p => p.$id === id ? { ...p, status: newStatus } : p);
    setCacheLocal(cacheKey("admin", "concert_proofs"), updatedList);

    try {
      const proofItem = proofs.find(p => p.$id === id);
      const oldStatus = proofItem?.status;

      await databases.updateDocument(DB, CONCERT_COLL, id, { status: newStatus });
      showSuccess(`Memory status updated to ${newStatus}!`);

      // Award +20 XP to user if transition is to approved from not-approved
      if (newStatus === "approved" && oldStatus !== "approved" && proofItem?.user_id) {
        await awardXP(proofItem.user_id, 20, `Concert proof approved: ${proofItem.show_name}`);
      }

      clearCache("profile");
      clearCache("user_badges");
      clearCache("admin");
    } catch (err) {
      showError("Could not update status: " + err.message);
      refetch();
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to permanently delete this memory submission?")) return;
    setDeletingId(id);

    // Optimistic cache update
    const cacheHit = proofsRaw ?? [];
    const updatedList = cacheHit.filter(p => p.$id !== id);
    setCacheLocal(cacheKey("admin", "concert_proofs"), updatedList);

    try {
      await databases.deleteDocument(DB, CONCERT_COLL, id);
      showSuccess("Memory submission deleted permanently!");
      clearCache("profile");
      clearCache("user_badges");
      clearCache("admin");
    } catch (err) {
      showError("Could not delete item: " + err.message);
      refetch();
    } finally {
      setDeletingId(null);
    }
  };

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
            <ShieldAlert className="h-8 w-8 text-primary animate-pulse" /> Moderate Concert Memories
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Review live concert ticket uploads and photo proof submissions. Approve to award badges and XP to fans.
          </p>
        </div>

        {/* Filters */}
        <div className="flex gap-1.5 bg-card border border-border p-1 rounded-xl shrink-0 self-start md:self-auto select-none">
          {["all", "pending", "approved", "rejected"].map((t) => (
            <button
              key={t}
              onClick={() => setFilter(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all ${
                filter === t 
                  ? "bg-primary text-primary-foreground shadow" 
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Main List Table */}
      {loading && proofs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-32 space-y-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-xs text-muted-foreground">Reading submitted proofs...</p>
        </div>
      ) : filteredProofs.length === 0 ? (
        <div className="py-20 text-center border-2 border-dashed border-border rounded-3xl p-8 space-y-4 max-w-xl mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mx-auto text-muted-foreground">
            <Award className="h-8 w-8" />
          </div>
          <h2 className="text-xl font-bold font-heading">No concert proofs here</h2>
          <p className="text-muted-foreground max-w-xs mx-auto text-xs leading-relaxed">
            There are no concert memory submissions matching the selected status filter.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProofs.map((pr) => {
            const date = new Date(pr.created_at).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit"
            });

            return (
              <motion.div
                key={pr.$id}
                layout
                className={`relative p-5 rounded-2xl bg-card border flex flex-col justify-between space-y-5 transition-all ${
                  pr.status === "pending"
                    ? "border-amber-500/30 shadow-lg shadow-amber-500/5 bg-gradient-to-b from-card to-amber-950/5"
                    : pr.status === "approved"
                    ? "border-emerald-500/20 hover:border-emerald-500/40"
                    : "border-border opacity-70"
                }`}
              >
                {/* User details and status banner */}
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <User className="h-4 w-4 text-primary shrink-0" />
                      <Link 
                        to={`/profile/${pr.username}`}
                        className="font-bold text-sm hover:underline hover:text-primary transition-colors"
                      >
                        @{pr.username}
                      </Link>
                    </div>
                    <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {date}
                    </span>
                  </div>

                  <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full border ${
                    pr.status === "pending"
                      ? "bg-amber-500/10 border-amber-500/30 text-amber-500 animate-pulse"
                      : pr.status === "approved"
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-500"
                      : "bg-red-500/10 border-red-500/30 text-red-500"
                  }`}>
                    {pr.status}
                  </span>
                </div>

                {/* Show details & Upload photo thumbnail */}
                <div className="space-y-3">
                  <div>
                    <span className="text-[10px] text-muted-foreground font-black uppercase tracking-wider block">Concert Show</span>
                    <p className="font-bold text-sm text-foreground line-clamp-2">{pr.show_name}</p>
                  </div>

                  {pr.ticket_image_url && (
                    <div 
                      onClick={() => setActiveImage(pr.ticket_image_url)}
                      className="relative rounded-xl overflow-hidden aspect-video border border-border bg-muted cursor-zoom-in group shrink-0"
                    >
                      <img 
                        src={pr.ticket_image_url} 
                        alt="Concert ticket / photo proof" 
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <Eye className="h-5 w-5 text-white" />
                      </div>
                    </div>
                  )}
                </div>

                {/* Action buttons */}
                <div className="flex items-center gap-2 pt-3 border-t border-border/60">
                  {pr.status === "pending" && (
                    <>
                      <Button
                        size="sm"
                        onClick={() => handleUpdateStatus(pr.$id, "approved")}
                        disabled={updatingId === pr.$id}
                        className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold h-8.5 rounded-xl gap-1"
                      >
                        <Check className="h-3.5 w-3.5" /> Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleUpdateStatus(pr.$id, "rejected")}
                        disabled={updatingId === pr.$id}
                        className="flex-1 border-red-500/30 hover:bg-red-500/10 text-red-500 hover:text-red-400 font-bold h-8.5 rounded-xl gap-1"
                      >
                        <X className="h-3.5 w-3.5" /> Reject
                      </Button>
                    </>
                  )}

                  {pr.status !== "pending" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleUpdateStatus(pr.$id, "pending")}
                      disabled={updatingId === pr.$id}
                      className="flex-1 text-xs font-bold border-border/80 h-8.5 rounded-xl gap-1"
                    >
                      Re-review
                    </Button>
                  )}

                  <button
                    onClick={() => handleDelete(pr.$id)}
                    disabled={deletingId === pr.$id}
                    className="p-2 text-muted-foreground hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-colors shrink-0"
                    title="Delete permanently"
                  >
                    {deletingId === pr.$id ? (
                      <Loader2 className="h-4.5 w-4.5 animate-spin text-primary" />
                    ) : (
                      <Trash2 className="h-4.5 w-4.5" />
                    )}
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Lightbox Preview Dialog Modal */}
      <AnimatePresence>
        {activeImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveImage(null)}
            className="fixed inset-0 z-[10000] bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
          >
            <button 
              onClick={() => setActiveImage(null)}
              className="absolute top-4 right-4 p-2.5 bg-muted/20 hover:bg-muted/40 border border-white/10 rounded-full text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <motion.img 
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              src={activeImage} 
              alt="Full size proof visualization" 
              className="max-w-full max-h-[85vh] rounded-2xl object-contain border border-white/10 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
