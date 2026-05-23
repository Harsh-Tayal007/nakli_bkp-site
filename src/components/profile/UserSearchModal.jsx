import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Search, X, Loader2, User, Flame, Award, Shield, ShieldAlert } from "lucide-react";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";

const DATABASE_ID = "nakli_bkp_db";
const COLLECTION_USERS = "users";

export function UserSearchModal({ open, onClose }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);

  // Focus input when modal opens
  useEffect(() => {
    if (open) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
      setSearchQuery("");
      setResults([]);
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [open]);

  // Debounced search query
  useEffect(() => {
    if (!open) return;
    if (!searchQuery.trim()) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const delayDebounce = setTimeout(async () => {
      try {
        const q = searchQuery.trim().toLowerCase();
        const response = await databases.listDocuments(
          DATABASE_ID,
          COLLECTION_USERS,
          [
            Query.contains("username", q),
            Query.limit(10)
          ]
        );
        setResults(response.documents);
      } catch (err) {
        console.error("User search failed:", err);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [searchQuery, open]);

  // Escape key to close
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && open) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  const getRoleBadge = (role) => {
    switch (role) {
      case "super_admin":
        return {
          label: "Super Admin",
          class: "bg-red-500/10 border-red-500/30 text-red-400 shadow-[0_0_15px_rgba(239,68,68,0.15)]",
          icon: <ShieldAlert className="h-3 w-3 mr-1 shrink-0" />,
        };
      case "moderator":
        return {
          label: "Mod",
          class: "bg-purple-500/10 border-purple-500/30 text-purple-400 shadow-[0_0_15px_rgba(168,85,247,0.15)]",
          icon: <Shield className="h-3 w-3 mr-1 shrink-0" />,
        };
      case "contributor":
        return {
          label: "Helper",
          class: "bg-amber-500/10 border-amber-500/30 text-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.15)]",
          icon: <Award className="h-3 w-3 mr-1 shrink-0" />,
        };
      default:
        return {
          label: "BKP",
          class: "bg-muted border-border text-muted-foreground",
          icon: <User className="h-3 w-3 mr-1 shrink-0" />,
        };
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[9999] flex items-start justify-center p-4 pt-[15vh]">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.18 }}
            className="w-full max-w-lg bg-card/90 backdrop-blur-xl border border-border/80 rounded-3xl shadow-[0_20px_60px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col max-h-[60vh] z-10"
          >
            {/* Header/Input area */}
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-border/50 bg-muted/20">
              <Search className="h-4.5 w-4.5 text-muted-foreground shrink-0 ml-1" />
              <input
                ref={inputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search users by name or username..."
                className="w-full bg-transparent border-0 outline-none text-foreground placeholder:text-muted-foreground text-sm font-medium focus:ring-0 focus:outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="p-1 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Results list */}
            <div className="flex-1 overflow-y-auto p-2 space-y-1 no-scrollbar min-h-[150px]">
              {loading ? (
                <div className="py-12 flex flex-col justify-center items-center gap-3 text-muted-foreground text-sm">
                  <Loader2 className="h-6 w-6 text-primary animate-spin" />
                  <span>Searching BKP members...</span>
                </div>
              ) : searchQuery.trim() === "" ? (
                <div className="py-12 text-center text-muted-foreground text-xs space-y-2">
                  <Search className="h-8 w-8 mx-auto opacity-20" />
                  <p>Type to search creators, admins, or community members.</p>
                </div>
              ) : results.length === 0 ? (
                <div className="py-12 text-center text-muted-foreground text-xs space-y-2">
                  <User className="h-8 w-8 mx-auto opacity-20" />
                  <p>No members found matching "{searchQuery}"</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {results.map((u) => {
                    const badge = getRoleBadge(u.role);
                    return (
                      <Link
                        key={u.$id}
                        to={`/profile/${u.username}`}
                        onClick={onClose}
                        className="flex items-center justify-between p-3 rounded-2xl hover:bg-muted/70 border border-transparent hover:border-border/40 transition-all duration-150 group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full overflow-hidden border border-border bg-muted flex items-center justify-center text-xs font-bold text-primary shrink-0">
                            {u.avatar_url ? (
                              <img src={u.avatar_url} alt="" className="w-full h-full object-cover" />
                            ) : (
                              u.username?.charAt(0).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-sm truncate group-hover:text-primary transition-colors">
                              @{u.username}
                            </p>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-black border ${badge.class}`}>
                                {badge.icon}
                                {badge.label}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0 text-xs font-semibold text-muted-foreground">
                          {u.streak_days > 0 && (
                            <div className="flex items-center gap-1 text-orange-500">
                              <Flame className="h-3.5 w-3.5 fill-orange-500" />
                              <span>{u.streak_days}</span>
                            </div>
                          )}
                          <div className="text-[10px] uppercase tracking-wider bg-primary/10 border border-primary/20 text-primary px-2 py-0.5 rounded-lg">
                            {u.xp || 0} XP
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
            
            {/* Footer */}
            <div className="px-4 py-2 bg-muted/10 border-t border-border/40 flex justify-between items-center text-[10px] text-muted-foreground">
              <span>Fuzzy search (no exact matches required)</span>
              <span>ESC to dismiss</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default UserSearchModal;
