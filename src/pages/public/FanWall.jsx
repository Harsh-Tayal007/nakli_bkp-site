import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { client, databases, ID } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey, clearCache, setCache } from "@/lib/queryCache";
import { useAuthStore } from "@/store/useAuthStore";
import { useToast } from "@/context/ToastContext";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { 
  Heart, Flame, Send, MessageSquare, Loader2, 
  Sparkles, CheckCircle2, User, Clock, AlertCircle,
  Smile, Plus, Search, X, ChevronLeft
} from "lucide-react";

const DB = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const POSTS = "fan_wall_posts";

/* ── Emoji Frequency & Category Helpers ─────────────────────── */
const DEFAULT_QUICK_EMOJIS = ["❤️", "😂", "😮", "😢", "😡"];

function getQuickEmojis() {
  try {
    const freq = JSON.parse(localStorage.getItem("bkp_emoji_freq") || "{}");
    const sorted = Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .map(entry => entry[0]);
    const list = [...sorted];
    for (const def of DEFAULT_QUICK_EMOJIS) {
      if (list.length >= 5) break;
      if (!list.includes(def)) list.push(def);
    }
    return list.slice(0, 5);
  } catch {
    return DEFAULT_QUICK_EMOJIS;
  }
}

function trackEmojiUsage(emoji) {
  try {
    const freq = JSON.parse(localStorage.getItem("bkp_emoji_freq") || "{}");
    freq[emoji] = (freq[emoji] || 0) + 1;
    localStorage.setItem("bkp_emoji_freq", JSON.stringify(freq));
  } catch { }
}

const EMOJI_KEYWORDS = {
  "❤️": "heart love like red favorite", "🧡": "heart orange", "💛": "heart yellow",
  "💚": "heart green", "💙": "heart blue", "💜": "heart purple",
  "👍": "thumbs up ok yes cool like agree", "👎": "thumbs down no dislike disagree",
  "👏": "clap hand celebrate congrats", "😂": "laugh cry fun smile happy lol lmfao",
  "🤣": "laugh lol smile rofl", "😀": "smile happy joy",
  "🔥": "fire hot lit clean trend warm flame", "✨": "sparkle shine clean star gold",
  "🌟": "star shine gold celebrity", "💯": "100 percent perfect real true",
  "💀": "dead skull rip lmfao lol bone", "💩": "poop dump brown crap",
  "😮": "wow shock surprise oh stunned", "😢": "sad cry teardrop weep",
  "😡": "angry mad rage furious", "🙏": "pray hand respect thank please namaste",
  "🎉": "party celebrate pop balloon", "👀": "eyes look see spy alert",
};

const CATEGORIZED_EMOJIS = [
  { name: "Smileys", emojis: ["😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "😊", "😇", "🙂", "🙃", "😉", "😌", "😍", "🥰", "😘", "😋", "😛", "😝", "😜", "🤪", "🤨", "🧐", "🤓", "😎", "🤩", "🥳", "😏", "😒", "😞", "😔", "😟", "😕", "🙁", "☹️", "😣", "😖", "😫", "😩", "🥺", "😢", "😭", "😤", "😠", "😡", "🤬", "🤯", "😳", "🥵", "🥶", "😱", "😨", "😰", "😥", "😓", "🤗", "🤔", "🤭", "🤫", "🤥", "😶", "😐", "😑", "😬", "🙄", "😯", "😦", "😧", "😮", "😲", "😴", "🤤", "😪", "😵", "🤐", "🥴", "🤢", "🤮", "🤧", "😷", "🤒", "🤕"] },
  { name: "Hearts & Hands", emojis: ["❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍", "🤎", "💔", "❣️", "💕", "💞", "💓", "💗", "💖", "💘", "💝", "💟", "🤝", "👍", "👎", "👊", "✊", "🤛", "🤜", "🤞", "🤟", "🤘", "👌", "🤌", "🤏", "👈", "👉", "👆", "👇", "☝️", "✋", "🤚", "🖐️", "🖖", "👋", "✍️", "👏", "🙌", "👐", "🤲", "🙏"] },
  { name: "Fire & Life", emojis: ["🔥", "✨", "🌟", "⚡", "💥", "💯", "🎉", "👑", "💀", "👻", "👽", "🤖", "💩", "👀", "🧠", "❤️‍🔥", "❤️‍🩹"] },
  { name: "Animals", emojis: ["🐶", "🐱", "🐭", "🐹", "🐰", "🦊", "🐻", "🐼", "🐨", "🐯", "🦁", "🐮", "🐷", "🐸", "🐵", "🐔", "🐧", "🐦", "🦆", "🦅", "🦉", "🐺", "🦄", "🐝", "🦋", "🐢", "🐍", "🐙", "🦑", "🐠", "🐟", "🐬", "🐳", "🦈", "🐆", "🦓", "🦍", "🦒"] },
  { name: "Activities", emojis: ["⚽", "🏀", "🏈", "⚾", "🎾", "🏐", "🏉", "🎱", "🏓", "🏸", "⛳", "🎣", "🥋", "🥊", "🎿", "🏂", "🛹", "🧗", "🚴", "🏋️", "🏊", "🧘"] },
];

export function FanWall() {
  const { user, profile } = useAuthStore();
  const navigate = useNavigate();
  const { showSuccess, showError } = useToast();

  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Dynamic reactions schema variables
  const [reactionsMap, setReactionsMap] = useState({});
  const [activeReactPostId, setActiveReactPostId] = useState(null);
  const [reactionView, setReactionView] = useState("bar");
  const [searchQuery, setSearchQuery] = useState("");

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

  // Reset reaction popover views when target post shifts
  useEffect(() => {
    setReactionView("bar");
    setSearchQuery("");
  }, [activeReactPostId]);

  // Click outside to collapse active popover safely
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (activeReactPostId && !e.target.closest(".reaction-popover-container")) {
        setActiveReactPostId(null);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [activeReactPostId]);

  // Fetch reactions relational list from Appwrite (maximum 1000 items)
  useEffect(() => {
    const fetchReactions = async () => {
      try {
        const res = await databases.listDocuments(DB, "fan_wall_reactions", [Query.limit(1000)]);
        const map = {};
        res.documents.forEach((doc) => {
          if (!map[doc.post_id]) map[doc.post_id] = [];
          map[doc.post_id].push(doc);
        });
        setReactionsMap(map);
      } catch (err) {
        console.error("Failed to load reactions:", err);
      }
    };
    fetchReactions();
  }, [postsRaw]);

  // Real-time server push binding for instant interaction updates
  useEffect(() => {
    const unsubReactions = client.subscribe(
      `databases.${DB}.collections.fan_wall_reactions.documents`,
      ({ events, payload }) => {
        if (!events?.length) return;
        if (events.some(e => e.endsWith(".create"))) {
          setReactionsMap(prev => {
            const existing = prev[payload.post_id] || [];
            if (existing.some(r => r.$id === payload.$id)) return prev;
            return {
              ...prev,
              [payload.post_id]: [...existing, payload],
            };
          });
        } else if (events.some(e => e.endsWith(".delete"))) {
          setReactionsMap(prev => {
            const existing = prev[payload.post_id] || [];
            return {
              ...prev,
              [payload.post_id]: existing.filter(r => r.$id !== payload.$id),
            };
          });
        } else if (events.some(e => e.endsWith(".update"))) {
          setReactionsMap(prev => {
            const existing = prev[payload.post_id] || [];
            return {
              ...prev,
              [payload.post_id]: existing.map(r => r.$id === payload.$id ? payload : r),
            };
          });
        }
      }
    );
    return () => unsubReactions();
  }, []);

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

  const handleToggleReaction = async (postId, emoji) => {
    if (!user) {
      navigate("/login");
      return;
    }

    const postReactions = reactionsMap[postId] || [];
    const myReaction = postReactions.find(r => r.user_id === user.$id);

    try {
      if (!myReaction) {
        // Case A: No reaction yet. Create one!
        const payload = {
          post_id: postId,
          user_id: user.$id,
          username: profile?.username || user.name,
          avatar_url: profile?.avatar_url || "",
          emoji,
          reacted_at: new Date().toISOString(),
        };
        await databases.createDocument(DB, "fan_wall_reactions", ID.unique(), payload);
      } else if (myReaction.emoji === emoji) {
        // Case B: Same emoji. Toggle off! Delete it!
        await databases.deleteDocument(DB, "fan_wall_reactions", myReaction.$id);
      } else {
        // Case C: Different emoji. Update to the new one!
        await databases.updateDocument(DB, "fan_wall_reactions", myReaction.$id, {
          emoji,
          reacted_at: new Date().toISOString(),
        });
      }
    } catch (err) {
      showError("Reaction update failed: " + err.message);
    }
  };

  const formatCount = (num) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
    if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, "") + "K";
    return num.toString();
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
                const postReactions = reactionsMap[post.$id] || [];
                const emojiGroups = {};
                postReactions.forEach(r => {
                  if (!emojiGroups[r.emoji]) {
                    emojiGroups[r.emoji] = {
                      emoji: r.emoji,
                      count: 0,
                      users: []
                    };
                  }
                  emojiGroups[r.emoji].count++;
                  emojiGroups[r.emoji].users.push(r.user_id);
                });
                const sortedGroups = Object.values(emojiGroups).sort((a, b) => b.count - a.count);
                const top3 = sortedGroups.slice(0, 3);
                const remainingGroups = sortedGroups.slice(3);
                const remainingCount = remainingGroups.reduce((sum, g) => sum + g.count, 0);
                const myReaction = postReactions.find(r => r.user_id === user?.$id);
                const myReactedEmoji = myReaction?.emoji;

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

                    {/* Footer: Reactions (Instagram Broadcast style) */}
                    <div className="flex items-center flex-wrap gap-2 pt-3 border-t border-border/60">
                      {top3.map((group) => {
                        const hasReactedThis = myReactedEmoji === group.emoji;
                        return (
                          <button
                            key={group.emoji}
                            onClick={() => handleToggleReaction(post.$id, group.emoji)}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all border select-none ${
                              hasReactedThis
                                ? "bg-primary/10 border-primary/30 text-primary shadow-[0_0_12px_rgba(239,68,68,0.15)] animate-pulse"
                                : "bg-muted border-border text-muted-foreground hover:border-primary/30 hover:text-primary transition-all"
                            }`}
                          >
                            <span className="text-sm select-none leading-none">{group.emoji}</span>
                            <span>{formatCount(group.count)}</span>
                          </button>
                        );
                      })}

                      {remainingCount > 0 && (
                        <button
                          onClick={() => setActiveReactPostId(post.$id)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all border select-none ${
                            remainingGroups.some(g => g.emoji === myReactedEmoji)
                              ? "bg-primary/10 border-primary/30 text-primary shadow-[0_0_12px_rgba(239,68,68,0.15)]"
                              : "bg-muted border-border text-muted-foreground hover:border-primary/30 hover:text-primary transition-all"
                          }`}
                        >
                          <span>+{formatCount(remainingCount)}</span>
                        </button>
                      )}

                      {/* Smiley Plus React Trigger */}
                      <div className="relative reaction-popover-container inline-flex">
                        <button
                          onClick={() => setActiveReactPostId(activeReactPostId === post.$id ? null : post.$id)}
                          className={`w-8 h-8 rounded-full border flex items-center justify-center transition-all ${
                            activeReactPostId === post.$id
                              ? "bg-primary/10 border-primary/30 text-primary scale-110"
                              : "bg-muted border-border text-muted-foreground hover:border-primary/30 hover:text-primary hover:scale-105"
                          }`}
                          title="React to post"
                        >
                          <Smile className="h-4 w-4" />
                        </button>

                        {/* Reaction popup overlay */}
                        <AnimatePresence>
                          {activeReactPostId === post.$id && (
                            <motion.div
                              initial={{ opacity: 0, scale: 0.95, y: 8 }}
                              animate={{ opacity: 1, scale: 1, y: 0 }}
                              exit={{ opacity: 0, scale: 0.95, y: 8 }}
                              transition={{ type: "spring", stiffness: 450, damping: 28 }}
                              className="absolute bottom-full left-0 mb-2 z-30"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {reactionView === "bar" ? (
                                <div className="flex items-center gap-0.5 bg-[#18181b]/95 border border-zinc-800 px-1.5 py-1 rounded-full shadow-[0_8px_32px_rgba(0,0,0,0.65)] backdrop-blur-md">
                                  {getQuickEmojis().map((emoji) => {
                                    const hasReacted = postReactions.some(r => r.user_id === user?.$id && r.emoji === emoji);
                                    return (
                                      <motion.button
                                        key={emoji}
                                        type="button"
                                        whileHover={{ scale: 1.25, y: -2 }}
                                        whileTap={{ scale: 0.9 }}
                                        onClick={() => {
                                          trackEmojiUsage(emoji);
                                          handleToggleReaction(post.$id, emoji);
                                          setActiveReactPostId(null);
                                        }}
                                        className={`text-lg w-8 h-8 rounded-full flex items-center justify-center select-none transition-all duration-150 ${
                                          hasReacted
                                            ? "bg-primary/20 ring-2 ring-primary ring-offset-1 ring-offset-[#18181b] scale-110"
                                            : "hover:bg-zinc-800"
                                        }`}
                                      >
                                        {emoji}
                                      </motion.button>
                                    );
                                  })}

                                  {/* Plus Button */}
                                  <motion.button
                                    type="button"
                                    whileHover={{ scale: 1.15 }}
                                    whileTap={{ scale: 0.9 }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setReactionView("picker");
                                    }}
                                    className="w-7 h-7 rounded-full flex items-center justify-center select-none ml-0.5 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 hover:text-white transition-all animate-pulse"
                                    title="More emojis"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </motion.button>
                                </div>
                              ) : (
                                <div
                                  className="bg-zinc-950 border border-zinc-800 rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.7)] flex flex-col backdrop-blur-xl"
                                  style={{ width: 240, height: 220 }}
                                >
                                  {/* Back + search */}
                                  <div className="flex items-center gap-2 px-2.5 pt-2.5 pb-2 shrink-0 border-b border-zinc-900">
                                    <button
                                      onClick={() => { setReactionView("bar"); setSearchQuery(""); }}
                                      className="w-6 h-6 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-900 transition-all shrink-0 border border-zinc-800"
                                    >
                                      <ChevronLeft className="w-3.5 h-3.5" />
                                    </button>
                                    <div className="relative flex-1 min-w-0">
                                      <input
                                        type="text"
                                        autoFocus
                                        placeholder="Search..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-2 pr-6 py-1 text-[11px] text-white placeholder:text-zinc-600 outline-none focus:border-primary/50 transition-colors"
                                      />
                                      {searchQuery && (
                                        <button
                                          onClick={() => setSearchQuery("")}
                                          className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                                        >
                                          <X className="w-3 h-3" />
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {/* Scrollable emoji grid */}
                                  <div className="flex-1 overflow-y-auto no-scrollbar px-2.5 pb-2.5 pt-2 space-y-2">
                                    {(() => {
                                      let totalMatch = 0;
                                      const q = searchQuery.trim().toLowerCase();
                                      const rows = CATEGORIZED_EMOJIS.map((cat) => {
                                        const filtered = cat.emojis.filter(emoji => {
                                          if (!q) return true;
                                          return emoji.includes(q) || (EMOJI_KEYWORDS[emoji] || "").toLowerCase().includes(q);
                                        });
                                        if (!filtered.length) return null;
                                        totalMatch += filtered.length;
                                        return (
                                          <div key={cat.name}>
                                            <p className="text-[8px] font-bold text-zinc-600 uppercase tracking-widest mb-1">{cat.name}</p>
                                            <div className="grid grid-cols-6 gap-[2px] justify-items-center">
                                              {filtered.map((emoji) => {
                                                const hasReacted = postReactions.some(r => r.user_id === user?.$id && r.emoji === emoji);
                                                return (
                                                  <motion.button
                                                    key={emoji} type="button"
                                                    whileHover={{ scale: 1.22 }} whileTap={{ scale: 0.9 }}
                                                    onClick={() => {
                                                      trackEmojiUsage(emoji);
                                                      handleToggleReaction(post.$id, emoji);
                                                      setActiveReactPostId(null);
                                                    }}
                                                    className={`text-base w-7 h-7 rounded-lg flex items-center justify-center select-none transition-all ${
                                                      hasReacted
                                                        ? "bg-primary/20 ring-1 ring-primary ring-offset-1 ring-offset-zinc-950 scale-105"
                                                        : "hover:bg-zinc-800"
                                                    }`}
                                                  >
                                                    {emoji}
                                                  </motion.button>
                                                );
                                              })}
                                            </div>
                                          </div>
                                        );
                                      });
                                      return totalMatch === 0
                                        ? <p className="text-center text-xs text-zinc-600 py-8">No results.</p>
                                        : rows;
                                    })()}
                                  </div>
                                </div>
                              )}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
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
