import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { databases, ID } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey, clearCache, setCache } from "@/lib/queryCache";
import { useAuthStore } from "@/store/useAuthStore";
import { useToast } from "@/context/ToastContext";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { 
  Heart, Flame, Send, MessageSquare, Loader2, 
  Sparkles, CheckCircle2, User, Clock, AlertCircle
} from "lucide-react";

const DB = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const POSTS = "fan_wall_posts";

export function FanWall() {
  const { user, profile } = useAuthStore();
  const navigate = useNavigate();
  const { showSuccess, showError } = useToast();

  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Track user reactions in local storage to prevent spam
  const [reactedFire, setReactedFire] = useState(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem("bkp_fanwall_reacted_fire") || "[]"));
    } catch {
      return new Set();
    }
  });

  const [reactedHeart, setReactedHeart] = useState(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem("bkp_fanwall_reacted_heart") || "[]"));
    } catch {
      return new Set();
    }
  });

  useEffect(() => {
    localStorage.setItem("bkp_fanwall_reacted_fire", JSON.stringify(Array.from(reactedFire)));
  }, [reactedFire]);

  useEffect(() => {
    localStorage.setItem("bkp_fanwall_reacted_heart", JSON.stringify(Array.from(reactedHeart)));
  }, [reactedHeart]);

  // Fetch approved wall posts (cache for 2 minutes)
  const { data: postsRaw, loading, refetch } = useQuery(
    cacheKey("fanwall", "posts"),
    async () => {
      const res = await databases.listDocuments(DB, POSTS, [
        Query.equal("is_approved", true),
        Query.orderDesc("created_at"),
        Query.limit(100),
      ]);
      return res.documents;
    },
    { ttl: 2 * 60 * 1000 }
  );

  const rawList = postsRaw ?? [];

  // Sort: Pinned first, then by created_at desc
  const posts = [...rawList].sort((a, b) => {
    if (a.is_pinned && !b.is_pinned) return -1;
    if (!a.is_pinned && b.is_pinned) return 1;
    return new Date(b.created_at) - new Date(a.created_at);
  });

  const handlePostSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate("/login");
      return;
    }

    const trimmed = message.trim();
    if (!trimmed) return;
    if (trimmed.length > 150) {
      showError("Message exceeds 150 characters.");
      return;
    }

    setSubmitting(true);
    try {
      await databases.createDocument(DB, POSTS, ID.unique(), {
        user_id: user.$id,
        username: profile?.username || user.name,
        avatar_url: profile?.avatar_url || "",
        message: trimmed,
        is_pinned: false,
        reaction_fire: 0,
        reaction_heart: 0,
        is_approved: false,
        created_at: new Date().toISOString(),
      });

      setMessage("");
      showSuccess("Your message is under review by moderators! 🔥");
      clearCache("fanwall");
    } catch (err) {
      showError("Could not post message: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReaction = async (postId, type) => {
    if (!user) {
      navigate("/login");
      return;
    }

    const isFire = type === "fire";
    const set = isFire ? reactedFire : reactedHeart;
    const setSetter = isFire ? setReactedFire : setReactedHeart;
    const hasReacted = set.has(postId);

    const postIdx = posts.findIndex(p => p.$id === postId);
    if (postIdx === -1) return;
    const post = posts[postIdx];

    const currentCount = isFire ? (post.reaction_fire ?? 0) : (post.reaction_heart ?? 0);
    const newCount = hasReacted ? Math.max(0, currentCount - 1) : currentCount + 1;

    // Optimistic state update in hook cache
    const updatedPost = {
      ...post,
      [isFire ? "reaction_fire" : "reaction_heart"]: newCount
    };
    
    // Replace the item in raw list to update UI instantly
    const cacheHit = postsRaw ?? [];
    const newCacheList = cacheHit.map(p => p.$id === postId ? updatedPost : p);
    
    // Directly inject in the memory cache and re-render
    setCacheLocal(cacheKey("fanwall", "posts"), newCacheList);

    // Update state to trigger reaction status tracking
    setSetter(prev => {
      const next = new Set(prev);
      if (hasReacted) next.delete(postId);
      else next.add(postId);
      return next;
    });

    try {
      await databases.updateDocument(DB, POSTS, postId, {
        [isFire ? "reaction_fire" : "reaction_heart"]: newCount
      });
      clearCache("fanwall");
    } catch (err) {
      // Revert optimistic state
      setSetter(prev => {
        const next = new Set(prev);
        if (hasReacted) next.add(postId);
        else next.delete(postId);
        return next;
      });
      showError("Could not save reaction.");
    }
  };

  // Direct, safe ES6 cache setter
  const setCacheLocal = (key, data) => {
    setCache(key, data, 2 * 60 * 1000);
    refetch(); // This will trigger read from cache instantly
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.05
      }
    }
  };

  const cardVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100 } }
  };

  return (
    <div className="container mx-auto px-6 py-12 max-w-4xl min-h-screen flex flex-col justify-between">
      <div>
        {/* Header */}
        <div className="text-center space-y-4 mb-12">
          <div className="inline-flex items-center gap-2 bg-primary/10 border border-primary/20 px-3 py-1.5 rounded-full text-xs font-black text-primary tracking-wider uppercase animate-pulse">
            <Sparkles className="h-3.5 w-3.5" /> BKP Fan Wall
          </div>
          <h1 className="text-4xl md:text-6xl font-black font-heading tracking-tight">
            Leave Your <span className="bg-gradient-to-r from-orange-500 to-amber-500 bg-clip-text text-transparent">Mark</span>
          </h1>
          <p className="text-muted-foreground text-lg max-w-xl mx-auto">
            Share your message, support Emiway Bantai, and react to fellow organic fans. Keep it real, keep it organic!
          </p>
        </div>

        {/* Wall Messages Grid */}
        <div className="flex-1">
          {loading && posts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-32 space-y-4">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Reading the wall...</p>
            </div>
          ) : posts.length === 0 ? (
            <div className="py-20 text-center border-2 border-dashed border-border rounded-3xl p-8 space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mx-auto text-muted-foreground">
                <MessageSquare className="h-8 w-8" />
              </div>
              <h2 className="text-2xl font-bold font-heading">The wall is clean!</h2>
              <p className="text-muted-foreground max-w-sm mx-auto text-sm">
                Be the very first fan to write a message on Emiway Bantai's Fan Wall!
              </p>
            </div>
          ) : (
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="show"
              className="grid gap-6 md:grid-cols-2"
            >
              {posts.map((post) => {
                const hasFired = reactedFire.has(post.$id);
                const hasHearted = reactedHeart.has(post.$id);
                const formattedDate = new Date(post.created_at).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit"
                });

                return (
                  <motion.div
                    key={post.$id}
                    variants={cardVariants}
                    className={`relative p-6 rounded-2xl bg-card border transition-all duration-300 flex flex-col justify-between ${
                      post.is_pinned
                        ? "border-amber-500/40 shadow-xl shadow-amber-500/5 bg-gradient-to-b from-card to-amber-950/10"
                        : "border-border hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5"
                    }`}
                  >
                    {/* Pin Indicator */}
                    {post.is_pinned && (
                      <div className="absolute top-4 right-4 flex items-center gap-1 bg-amber-500/10 border border-amber-500/30 text-amber-500 text-[10px] font-black uppercase px-2 py-0.5 rounded-full tracking-wider">
                        <Sparkles className="h-3 w-3 animate-spin" /> Pinned
                      </div>
                    )}

                    {/* Header: User Profile info */}
                    <div className="flex items-center gap-3 mb-4">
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
                            className="font-bold text-sm truncate hover:text-primary transition-colors"
                          >
                            {post.username}
                          </Link>
                          <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0" />
                        </div>
                        <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                          <Clock className="h-3 w-3" /> {formattedDate}
                        </span>
                      </div>
                    </div>

                    {/* Body: Message text */}
                    <p className="text-foreground text-sm font-medium leading-relaxed mb-6 break-words flex-1">
                      "{post.message}"
                    </p>

                    {/* Footer: Reactions */}
                    <div className="flex items-center gap-3 pt-3 border-t border-border/60">
                      <button
                        onClick={() => handleReaction(post.$id, "fire")}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black transition-all border ${
                          hasFired
                            ? "bg-orange-500/10 border-orange-500/30 text-orange-500"
                            : "bg-muted border-border text-muted-foreground hover:border-orange-500/30 hover:text-orange-500"
                        }`}
                      >
                        <Flame className={`h-4 w-4 ${hasFired ? "fill-orange-500 animate-flame" : ""}`} />
                        <span>{post.reaction_fire ?? 0}</span>
                      </button>

                      <button
                        onClick={() => handleReaction(post.$id, "heart")}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black transition-all border ${
                          hasHearted
                            ? "bg-pink-500/10 border-pink-500/30 text-pink-500"
                            : "bg-muted border-border text-muted-foreground hover:border-pink-500/30 hover:text-pink-500"
                        }`}
                      >
                        <Heart className={`h-4 w-4 ${hasHearted ? "fill-pink-500 animate-pulse" : ""}`} />
                        <span>{post.reaction_heart ?? 0}</span>
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </motion.div>
          )}
        </div>
      </div>

      {/* Write on the Wall Floating Section / Bottom Form */}
      <div className="mt-16 sticky bottom-6 z-20">
        <div className="bg-card/90 backdrop-blur-xl border border-border p-6 rounded-3xl shadow-2xl max-w-2xl mx-auto">
          {user ? (
            <form onSubmit={handlePostSubmit} className="space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-sm font-bold font-heading flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-primary" /> Write on the Fan Wall
                </label>
                <span className={`text-xs ${message.length > 150 ? "text-red-500 font-bold" : "text-muted-foreground"}`}>
                  {message.length} / 150
                </span>
              </div>
              <div className="flex gap-3 items-end">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={message}
                    onChange={(e) => setMessage(e.target.value.slice(0, 150))}
                    placeholder="Emiway has changed the Indian hip-hop scene forever! Organic flows only..."
                    className="w-full bg-background border border-border rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent placeholder:text-muted-foreground/60 pr-10"
                    required
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center text-xs text-muted-foreground pointer-events-none">
                    Enter
                  </div>
                </div>
                <Button 
                  type="submit" 
                  disabled={submitting || !message.trim()} 
                  className="rounded-xl px-4 py-3 shrink-0 h-[46px]"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                <AlertCircle className="h-3 w-3 shrink-0 text-amber-500" />
                <span>To keep the wall clean and organic, all posts are moderated before they go public.</span>
              </div>
            </form>
          ) : (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
              <div>
                <p className="font-bold text-sm">Join the organic movement</p>
                <p className="text-xs text-muted-foreground">Login to write your message and react on the Fan Wall.</p>
              </div>
              <Button onClick={() => navigate("/login")} className="shrink-0 w-full sm:w-auto font-bold">
                Login / Register
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
