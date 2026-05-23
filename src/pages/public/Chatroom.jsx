import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import { client, databases, ID } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useAuthStore } from "@/store/useAuthStore";
import { useToast } from "@/context/ToastContext";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Loader2, Send, Sparkles, AlertCircle, ImageIcon,
  Search, X, Trash2, CornerUpLeft, MessageSquare, Camera,
  Download, ZoomIn, ChevronLeft
} from "lucide-react";

const DB = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const CHAT = "chatroom_messages";
const GIPHY_KEY = import.meta.env.VITE_GIPHY_API_KEY || "dc6zaTOxFJmzC";

function stripHtml(html) {
  if (!html) return "";
  return html.replace(/<[^>]*>/g, "").trim();
}

/* ── Image Lightbox ──────────────────────────────────────────── */
function ImageLightbox({ src, onClose }) {
  const handleSave = useCallback(async () => {
    try {
      const res = await fetch(src);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `hailbantai-${Date.now()}.jpg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // fallback: open in new tab so user can long-press save on mobile
      window.open(src, "_blank");
    }
  }, [src]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={onClose}
      className="fixed inset-0 z-[9999] bg-black/95 backdrop-blur-md flex flex-col items-center justify-center"
    >
      {/* Top bar */}
      <div
        className="absolute top-0 left-0 right-0 flex items-center justify-between px-4 py-3 z-10"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="flex items-center gap-1.5 text-white/70 hover:text-white text-xs font-medium transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          Close
        </button>
        <button
          onClick={handleSave}
          className="flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold px-3.5 py-2 rounded-full transition-all active:scale-95"
        >
          <Download className="h-3.5 w-3.5" />
          Save to device
        </button>
      </div>

      {/* Image */}
      <motion.img
        src={src}
        alt="Full size"
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.92, opacity: 0 }}
        transition={{ duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94] }}
        onClick={(e) => e.stopPropagation()}
        className="max-w-[92vw] max-h-[82vh] object-contain rounded-xl shadow-2xl"
        draggable={false}
      />
    </motion.div>
  );
}

/* ── Message Bubble ──────────────────────────────────────────── */
function MessageBubble({
  msg, isMe, isAdmin, userId,
  isHighlighted, hasActionsVisible,
  onReply, onDeleteConfirm, onScrollToQuote,
  onToggleActions, onTouchStart, onTouchEnd,
  onImageClick,
}) {
  const time = new Date(msg.created_at).toLocaleTimeString(undefined, {
    hour: "2-digit", minute: "2-digit",
  });
  const hasReply = !!msg.reply_to_id;

  // Detect if message contains an image
  const imgMatch = msg.message.match(/<img[^>]+src="([^">]+)"/);
  const imgSrc = imgMatch ? imgMatch[1] : null;
  const isImageOnly = imgSrc && stripHtml(msg.message).length === 0;
  const isGif = imgSrc && (imgSrc.includes("giphy") || imgSrc.includes(".gif"));

  return (
    <div
      id={`msg-${msg.$id}`}
      className={`group flex gap-2 max-w-full transition-all duration-200 ${isMe ? "ml-auto flex-row-reverse" : "mr-auto"
        } ${isHighlighted ? "scale-[1.01]" : ""}`}
    >
      {/* Avatar */}
      <Link
        to={`/profile/${msg.username}`}
        className="w-7 h-7 rounded-full overflow-hidden border border-white/8 shrink-0 bg-white/5 flex items-center justify-center font-bold text-[10px] select-none hover:border-primary/50 transition-colors mt-auto mb-0.5"
      >
        {msg.avatar_url ? (
          <img src={msg.avatar_url} alt="" className="w-full h-full object-cover" />
        ) : (
          <span className="text-primary">{msg.username?.charAt(0).toUpperCase()}</span>
        )}
      </Link>

      <div className="space-y-0.5 max-w-[78%] md:max-w-[68%]">
        {/* Name + time */}
        <div className={`flex items-center gap-1.5 text-[9px] text-white/30 px-1 ${isMe ? "justify-end" : "justify-start"
          }`}>
          <Link
            to={`/profile/${msg.username}`}
            className="font-semibold text-white/50 hover:text-primary transition-colors truncate max-w-[100px]"
          >
            @{msg.username}
          </Link>
          <span>·</span>
          <span>{time}</span>
        </div>

        <div className={`flex items-end gap-1.5 max-w-full ${isMe ? "flex-row-reverse" : "flex-row"}`}>

          {/* Bubble */}
          <div
            onTouchStart={() => onTouchStart(msg.$id)}
            onTouchEnd={onTouchEnd}
            onMouseDown={() => onTouchStart(msg.$id)}
            onMouseUp={onTouchEnd}
            onClick={() => onToggleActions(msg.$id)}
            className={`relative cursor-pointer rounded-2xl text-sm max-w-full overflow-hidden flex flex-col gap-1 transition-all duration-150 select-none
              ${isImageOnly
                ? "p-0.5 bg-transparent border-0"
                : isMe
                  ? "px-3 py-2 bg-primary border border-primary/30 text-primary-foreground rounded-br-sm"
                  : "px-3 py-2 bg-white/[0.07] border border-white/[0.06] text-white rounded-bl-sm"
              }
              ${isHighlighted ? "ring-2 ring-primary/60 ring-offset-1 ring-offset-black" : ""}
            `}
          >
            {/* Reply preview */}
            {hasReply && (
              <div
                onClick={(e) => { e.stopPropagation(); onScrollToQuote(msg.reply_to_id); }}
                className={`border-l-2 pl-2 py-1 rounded-r-md text-[10px] space-y-0.5 cursor-pointer transition-colors ${isMe
                  ? "border-white/40 bg-black/15 hover:bg-black/25 text-white/70"
                  : "border-primary/50 bg-primary/8 hover:bg-primary/14 text-white/50"
                  }`}
              >
                <p className={`font-bold text-[9px] ${isMe ? "text-white/80" : "text-primary"}`}>
                  @{msg.reply_to_user}
                </p>
                <p className="truncate max-w-[180px] italic">{msg.reply_to_msg}</p>
              </div>
            )}

            {/* Image */}
            {imgSrc && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onImageClick(imgSrc); }}
                className="relative group/img block rounded-xl overflow-hidden"
              >
                <img
                  src={imgSrc}
                  alt="Shared"
                  className="max-w-[220px] max-h-[280px] w-auto h-auto object-cover rounded-xl block"
                  loading="lazy"
                />
                {/* Hover overlay with zoom icon */}
                <div className="absolute inset-0 bg-black/0 group-hover/img:bg-black/30 transition-all duration-150 rounded-xl flex items-center justify-center">
                  <ZoomIn className="h-6 w-6 text-white opacity-0 group-hover/img:opacity-100 transition-opacity drop-shadow-lg" />
                </div>
              </button>
            )}

            {/* Text content (if any, and not just an image) */}
            {!isImageOnly && !imgSrc && (
              <p className="text-xs leading-relaxed whitespace-pre-wrap break-words">{msg.message}</p>
            )}
            {/* Text alongside image */}
            {imgSrc && !isImageOnly && (
              <p className="text-xs leading-relaxed whitespace-pre-wrap break-words mt-1">
                {stripHtml(msg.message.replace(/<p><img[^>]*><\/p>/g, "")).trim()}
              </p>
            )}
          </div>

          {/* Desktop hover actions */}
          <div className="hidden md:flex opacity-0 group-hover:opacity-100 items-center gap-0.5 transition-opacity shrink-0 pb-1">
            <button
              onClick={(e) => { e.stopPropagation(); onReply({ id: msg.$id, username: msg.username, text: msg.message }); }}
              className="p-1.5 text-white/30 hover:text-primary hover:bg-white/5 rounded-lg transition-colors"
              title="Reply"
            >
              <CornerUpLeft className="h-3.5 w-3.5" />
            </button>
            {(isMe || isAdmin) && (
              <button
                onClick={(e) => { e.stopPropagation(); onDeleteConfirm(msg.$id); }}
                className="p-1.5 text-white/30 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                title="Delete"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Mobile action drawer */}
        <AnimatePresence>
          {hasActionsVisible && (
            <motion.div
              initial={{ opacity: 0, y: -4, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.96 }}
              transition={{ duration: 0.12 }}
              className={`flex md:hidden items-center gap-1.5 mt-1 px-1 ${isMe ? "justify-end" : "justify-start"}`}
            >
              <button
                onClick={(e) => { e.stopPropagation(); onReply({ id: msg.$id, username: msg.username, text: msg.message }); onToggleActions(null); }}
                className="flex items-center gap-1 text-[9px] font-bold uppercase text-primary bg-primary/10 border border-primary/20 px-2.5 py-1.5 rounded-lg transition-all active:scale-95"
              >
                <CornerUpLeft className="h-3 w-3" />
                Reply
              </button>
              {(isMe || isAdmin) && (
                <button
                  onClick={(e) => { e.stopPropagation(); onDeleteConfirm(msg.$id); onToggleActions(null); }}
                  className="flex items-center gap-1 text-[9px] font-bold uppercase text-red-400 bg-red-500/8 border border-red-500/20 px-2.5 py-1.5 rounded-lg transition-all active:scale-95"
                >
                  <Trash2 className="h-3 w-3" />
                  Delete
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ── Main Chatroom ───────────────────────────────────────────── */
export function Chatroom() {
  const { user, profile } = useAuthStore();
  const navigate = useNavigate();
  const { showSuccess, showError } = useToast();

  const messagesEndRef = useRef(null);
  const pressTimerRef = useRef(null);
  const inputRef = useRef(null);
  const giphyContainerRef = useRef(null);
  const imageInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const [messages, setMessages] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [messageText, setMessageText] = useState("");

  const [showGiphy, setShowGiphy] = useState(false);
  const [giphySearch, setGiphySearch] = useState("");
  const [giphyGifs, setGiphyGifs] = useState([]);
  const [loadingGiphy, setLoadingGiphy] = useState(false);
  const [giphyError, setGiphyError] = useState("");

  const [replyingTo, setReplyingTo] = useState(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState(null);
  const [activeActionMsgId, setActiveActionMsgId] = useState(null);
  const [deleteConfirmMsgId, setDeleteConfirmMsgId] = useState(null);

  const [pendingImageFile, setPendingImageFile] = useState(null);
  const [pendingImageUrl, setPendingImageUrl] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);

  // Lightbox
  const [lightboxSrc, setLightboxSrc] = useState(null);

  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin" || profile?.role === "moderator";

  useEffect(() => {
    if (!user) navigate("/login");
  }, [user, navigate]);

  // Fetch history
  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const res = await databases.listDocuments(DB, CHAT, [
          Query.orderDesc("created_at"),
          Query.limit(80),
        ]);
        setMessages([...res.documents].reverse());
      } catch (err) {
        console.error("Failed to load chat history:", err);
      } finally {
        setLoadingHistory(false);
      }
    };
    fetchHistory();
  }, []);

  // Scroll after initial load
  useEffect(() => {
    if (!loadingHistory) {
      setTimeout(() => messagesEndRef.current?.scrollIntoView(), 80);
    }
  }, [loadingHistory]);

  // Realtime
  useEffect(() => {
    if (!user) return;
    const unsub = client.subscribe(
      `databases.${DB}.collections.${CHAT}.documents`,
      ({ events, payload }) => {
        if (!events?.length) return;
        if (events.some(e => e.endsWith(".create"))) {
          setMessages(prev => prev.some(m => m.$id === payload.$id) ? prev : [...prev, payload]);
          setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 80);
        } else if (events.some(e => e.endsWith(".delete"))) {
          setMessages(prev => prev.filter(m => m.$id !== payload.$id));
        }
      }
    );
    return () => unsub();
  }, [user]);

  // Giphy fetch
  useEffect(() => {
    if (!showGiphy) return;
    const fetchGifs = async () => {
      setLoadingGiphy(true);
      setGiphyError("");
      try {
        const base = giphySearch.trim()
          ? `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_KEY}&q=${encodeURIComponent(giphySearch)}&limit=20&rating=pg-13`
          : `https://api.giphy.com/v1/gifs/trending?api_key=${GIPHY_KEY}&limit=20&rating=pg-13`;
        const res = await fetch(base);
        if (!res.ok) throw new Error(`Status ${res.status}`);
        const data = await res.json();
        setGiphyGifs(data.data || []);
      } catch (err) {
        setGiphyError("Could not load GIFs. Check your GIPHY key or connection.");
      } finally {
        setLoadingGiphy(false);
      }
    };
    const t = setTimeout(fetchGifs, 380);
    return () => clearTimeout(t);
  }, [giphySearch, showGiphy]);

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (pendingImageUrl?.startsWith("blob:")) URL.revokeObjectURL(pendingImageUrl);
    setPendingImageFile(file);
    setPendingImageUrl(URL.createObjectURL(file));
    if (imageInputRef.current) imageInputRef.current.value = "";
    if (cameraInputRef.current) cameraInputRef.current.value = "";
  };

  const handleCancelImage = () => {
    if (pendingImageUrl?.startsWith("blob:")) URL.revokeObjectURL(pendingImageUrl);
    setPendingImageFile(null);
    setPendingImageUrl("");
  };

  const getPublicIdFromUrl = (url) => {
    if (!url?.includes("cloudinary.com")) return null;
    try {
      const parts = url.split("/");
      const idx = parts.indexOf("upload");
      if (idx === -1) return null;
      return parts.slice(idx + 2).join("/").replace(/\.[^/.]+$/, "");
    } catch { return null; }
  };

  const deleteFromCloudinary = async (publicId) => {
    const { VITE_CLOUDINARY_CLOUD_NAME: cn, VITE_CLOUDINARY_API_KEY: ak, VITE_CLOUDINARY_API_SECRET: as } = import.meta.env;
    if (!cn || !ak || !as) return;
    const ts = Math.round(Date.now() / 1000);
    const msg = `public_id=${publicId}&timestamp=${ts}${as}`;
    try {
      const buf = await window.crypto.subtle.digest("SHA-1", new TextEncoder().encode(msg));
      const sig = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
      const fd = new FormData();
      fd.append("public_id", publicId); fd.append("api_key", ak);
      fd.append("timestamp", ts); fd.append("signature", sig);
      await fetch(`https://api.cloudinary.com/v1_1/${cn}/image/destroy`, { method: "POST", body: fd });
    } catch { /* silent */ }
  };

  const handleSendMessage = async (e) => {
    e?.preventDefault();
    if (!user) return;
    const trimmed = messageText.trim();
    if (!trimmed && !pendingImageFile) return;

    let uploadedUrl = "", uploadedPublicId = "";
    setUploadingImage(true);
    try {
      if (pendingImageFile) {
        const workerUrl = import.meta.env.VITE_WORKER_UPLOAD_URL;
        if (!workerUrl) throw new Error("Image upload not configured.");
        const fd = new FormData();
        fd.append("file", pendingImageFile);
        const res = await fetch(workerUrl, { method: "POST", body: fd });
        if (!res.ok) throw new Error(`Upload failed: ${res.status}`);
        const data = await res.json();
        if (!data.secure_url) throw new Error("Missing secure_url in response");
        uploadedUrl = data.secure_url;
        uploadedPublicId = data.public_id || getPublicIdFromUrl(data.secure_url);
      }

      let body = trimmed;
      if (uploadedUrl) {
        const imgTag = `<p><img src="${uploadedUrl}" alt="img" /></p>`;
        body = trimmed ? `${trimmed}\n${imgTag}` : imgTag;
      }

      const payload = {
        user_id: user.$id,
        username: profile?.username || user.name,
        avatar_url: profile?.avatar_url || "",
        message: body,
        created_at: new Date().toISOString(),
        ...(replyingTo && {
          reply_to_id: replyingTo.id,
          reply_to_user: replyingTo.username,
          reply_to_msg: stripHtml(replyingTo.text),
        }),
      };

      await databases.createDocument(DB, CHAT, ID.unique(), payload);
      if (pendingImageUrl?.startsWith("blob:")) URL.revokeObjectURL(pendingImageUrl);
      setPendingImageFile(null);
      setPendingImageUrl("");
      setMessageText("");
      setReplyingTo(null);
    } catch (err) {
      showError("Could not send message: " + err.message);
      if (uploadedPublicId) await deleteFromCloudinary(uploadedPublicId);
    } finally {
      setUploadingImage(false);
    }
  };

  const handlePostGif = async (gifUrl) => {
    if (!user) return;
    try {
      await databases.createDocument(DB, CHAT, ID.unique(), {
        user_id: user.$id,
        username: profile?.username || user.name,
        avatar_url: profile?.avatar_url || "",
        message: `<p><img src="${gifUrl}" alt="gif" /></p>`,
        created_at: new Date().toISOString(),
        ...(replyingTo && {
          reply_to_id: replyingTo.id,
          reply_to_user: replyingTo.username,
          reply_to_msg: stripHtml(replyingTo.text),
        }),
      });
      setShowGiphy(false);
      setReplyingTo(null);
    } catch (err) {
      showError("Could not send GIF: " + err.message);
    }
  };

  const handleDeleteMessage = async (id) => {
    try {
      const m = messages.find(m => m.$id === id);
      if (m) {
        const match = m.message.match(/<img[^>]+src="([^">]+)"/);
        if (match) {
          const pid = getPublicIdFromUrl(match[1]);
          if (pid) await deleteFromCloudinary(pid);
        }
      }
      await databases.deleteDocument(DB, CHAT, id);
      showSuccess("Message deleted.");
    } catch (err) {
      showError("Failed to delete: " + err.message);
    }
  };

  const handleScrollToQuote = (replyId) => {
    const el = document.getElementById(`msg-${replyId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setHighlightedMsgId(replyId);
      setTimeout(() => setHighlightedMsgId(null), 1500);
    } else {
      showError("Original message no longer in view.");
    }
  };

  const handleTouchStart = (msgId) => {
    pressTimerRef.current = setTimeout(() => {
      setActiveActionMsgId(prev => prev === msgId ? null : msgId);
    }, 550);
  };
  const handleTouchEnd = () => {
    if (pressTimerRef.current) clearTimeout(pressTimerRef.current);
  };

  useEffect(() => {
    if (replyingTo) inputRef.current?.focus();
  }, [replyingTo]);

  useEffect(() => {
    if (showGiphy) {
      setTimeout(() => giphyContainerRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 150);
    }
  }, [showGiphy]);

  return (
    <>
      {/* Scoped styles — thin image borders, full-screen mobile */}
      <style>{`
        .chat-prose img {
          max-width: 100% !important;
          height: auto !important;
          display: block;
          border-radius: 0.75rem;
        }
        /* Full-screen on mobile */
        @media (max-width: 767px) {
          .chatroom-root {
            position: fixed !important;
            inset: 0 !important;
            max-width: 100% !important;
            height: 100dvh !important;
            padding: 0 !important;
            margin: 0 !important;
            z-index: 50;
            border-radius: 0 !important;
          }
          .chatroom-root .chat-header {
            border-radius: 0 !important;
            border-left: 0 !important;
            border-right: 0 !important;
            border-top: 0 !important;
          }
          .chatroom-root .chat-input-bar {
            border-radius: 0 !important;
            border-left: 0 !important;
            border-right: 0 !important;
            border-bottom: 0 !important;
          }
          .chatroom-root .chat-messages {
            border-radius: 0 !important;
            border: 0 !important;
          }
        }
      `}</style>

      {/* Lightbox */}
      <AnimatePresence>
        {lightboxSrc && (
          <ImageLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />
        )}
      </AnimatePresence>

      {/* Root — fixed full-screen on mobile, contained on desktop */}
      <div className="chatroom-root container mx-auto px-4 py-4 max-w-3xl md:my-6 flex flex-col bg-[#0d0d0e] md:bg-transparent md:rounded-2xl overflow-hidden">

        {/* ── Header ─────────────────────────────────────────── */}
        <div className="chat-header flex items-center justify-between border-b border-white/[0.06] px-4 py-3 bg-[#0d0d0e]/95 backdrop-blur-xl shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-primary" />
              <h1 className="text-sm font-bold tracking-tight">BKP Live Chat</h1>
            </div>
            <span className="text-white/20 text-xs">·</span>
            <div className="flex items-center gap-1 text-[10px] text-primary font-semibold">
              <span className="w-1.5 h-1.5 bg-primary rounded-full animate-pulse" />
              Live
            </div>
          </div>
          <p className="text-[9px] text-white/25 hidden sm:block">Be respectful · Keep it organic</p>
        </div>

        {/* ── Messages ───────────────────────────────────────── */}
        <div
          className="chat-messages flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-[#0d0d0e] overscroll-contain"
          style={{ scrollbarWidth: "none" }}
        >
          {loadingHistory ? (
            <div className="flex flex-col items-center justify-center h-full py-16 gap-3">
              <Loader2 className="h-6 w-6 animate-spin text-primary/60" />
              <p className="text-xs text-white/25">Loading messages…</p>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full py-16 gap-3 text-center">
              <MessageSquare className="h-8 w-8 text-white/10" />
              <p className="text-xs text-white/30 font-medium">No messages yet — break the silence.</p>
            </div>
          ) : (
            messages.map((msg) => (
              <MessageBubble
                key={msg.$id}
                msg={msg}
                isMe={msg.user_id === user?.$id}
                isAdmin={isAdmin}
                userId={user?.$id}
                isHighlighted={highlightedMsgId === msg.$id}
                hasActionsVisible={activeActionMsgId === msg.$id}
                onReply={setReplyingTo}
                onDeleteConfirm={setDeleteConfirmMsgId}
                onScrollToQuote={handleScrollToQuote}
                onToggleActions={(id) => setActiveActionMsgId(prev => prev === id ? null : id)}
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
                onImageClick={setLightboxSrc}
              />
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* ── Input area ─────────────────────────────────────── */}
        <div className="chat-input-bar border-t border-white/[0.06] bg-[#0d0d0e]/95 backdrop-blur-xl px-3 py-2.5 space-y-2 shrink-0">

          {/* Reply bar */}
          <AnimatePresence>
            {replyingTo && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.15 }}
                className="flex items-center justify-between bg-white/[0.04] border border-white/[0.06] px-3 py-1.5 rounded-xl"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <CornerUpLeft className="h-3 w-3 text-primary shrink-0" />
                  <div className="truncate">
                    <span className="text-[10px] font-semibold text-white/70">@{replyingTo.username}</span>
                    <p className="text-[9px] text-white/35 italic truncate max-w-[280px]">
                      {stripHtml(replyingTo.text)}
                    </p>
                  </div>
                </div>
                <button onClick={() => setReplyingTo(null)} className="text-white/25 hover:text-white/60 transition-colors ml-2 shrink-0">
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Staged image preview */}
          <AnimatePresence>
            {pendingImageUrl && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="relative inline-block rounded-xl overflow-hidden border border-white/10 max-w-[140px]"
              >
                <img src={pendingImageUrl} alt="Preview" className="w-full h-auto max-h-24 object-cover" />
                <button
                  type="button"
                  onClick={handleCancelImage}
                  className="absolute top-1 right-1 p-0.5 bg-black/70 rounded-full text-white hover:bg-black/90 transition-colors"
                >
                  <X className="h-3 w-3" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Input row */}
          <form onSubmit={handleSendMessage}>
            <div className="flex items-center gap-2 bg-white/[0.05] border border-white/[0.07] rounded-2xl px-3 py-2 focus-within:border-primary/30 focus-within:bg-white/[0.07] transition-all">
              <input
                ref={inputRef}
                type="text"
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="Message…"
                maxLength={450}
                className="flex-1 bg-transparent border-none outline-none text-xs text-white placeholder:text-white/25 min-w-0"
              />

              <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageSelect} />
              <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleImageSelect} />

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  disabled={uploadingImage}
                  className={`p-1.5 rounded-lg transition-colors ${pendingImageUrl ? "text-primary" : "text-white/30 hover:text-white/60"}`}
                  title="Attach image"
                >
                  {uploadingImage ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  disabled={uploadingImage}
                  className="p-1.5 rounded-lg text-white/30 hover:text-white/60 transition-colors"
                  title="Camera"
                >
                  <Camera className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setShowGiphy(!showGiphy)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors ${showGiphy ? "text-primary bg-primary/10" : "text-white/30 hover:text-white/60"
                    }`}
                >
                  GIF
                </button>

                <button
                  type="submit"
                  disabled={!messageText.trim() && !pendingImageUrl}
                  className="ml-1 h-7 w-7 rounded-full bg-primary hover:bg-primary/90 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-all active:scale-95 shrink-0"
                >
                  <Send className="h-3.5 w-3.5 text-primary-foreground" />
                </button>
              </div>
            </div>
          </form>

          {/* GIF picker */}
          <AnimatePresence>
            {showGiphy && (
              <motion.div
                ref={giphyContainerRef}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                transition={{ duration: 0.15 }}
                className="bg-white/[0.04] border border-white/[0.06] rounded-xl p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-bold uppercase text-white/30 tracking-widest">GIFs via GIPHY</span>
                  <button onClick={() => setShowGiphy(false)} className="text-white/25 hover:text-white/60 transition-colors">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-white/25" />
                  <input
                    value={giphySearch}
                    onChange={(e) => setGiphySearch(e.target.value)}
                    className="w-full pl-7 pr-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/[0.06] text-xs text-white placeholder:text-white/25 outline-none focus:border-primary/30 transition-colors"
                    placeholder="Search GIFs…"
                  />
                </div>
                {giphyError ? (
                  <div className="flex items-center gap-2 text-[10px] text-red-400 bg-red-500/8 border border-red-500/15 p-2.5 rounded-lg">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {giphyError}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto" style={{ scrollbarWidth: "none" }}>
                    {loadingGiphy ? (
                      <div className="col-span-full flex justify-center py-6">
                        <Loader2 className="h-5 w-5 animate-spin text-primary/50" />
                      </div>
                    ) : giphyGifs.length === 0 ? (
                      <div className="col-span-full text-center text-[10px] text-white/25 py-4">No GIFs found.</div>
                    ) : (
                      giphyGifs.map((gif) => (
                        <button
                          key={gif.id}
                          type="button"
                          onClick={() => handlePostGif(gif.images.fixed_height.url)}
                          className="aspect-video rounded-lg overflow-hidden bg-white/5 border border-white/[0.05] hover:border-primary/40 transition-all active:scale-95"
                        >
                          <img
                            src={gif.images.fixed_height_small.url}
                            alt=""
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                        </button>
                      ))
                    )}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Delete confirmation modal */}
      <AnimatePresence>
        {deleteConfirmMsgId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDeleteConfirmMsgId(null)}
            className="fixed inset-0 z-[999] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
          >
            <motion.div
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              transition={{ type: "spring", stiffness: 400, damping: 35 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#18181b] border border-white/[0.06] p-5 rounded-2xl w-full max-w-xs space-y-4 shadow-2xl"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-red-500/10 border border-red-500/20 rounded-full flex items-center justify-center text-red-400 shrink-0">
                  <Trash2 className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold">Delete message?</h3>
                  <p className="text-[10px] text-white/40 mt-0.5">This can't be undone.</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setDeleteConfirmMsgId(null)}
                  className="py-2 rounded-xl border border-white/[0.07] text-xs text-white/60 hover:text-white hover:bg-white/5 transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={async () => {
                    const id = deleteConfirmMsgId;
                    setDeleteConfirmMsgId(null);
                    await handleDeleteMessage(id);
                  }}
                  className="py-2 rounded-xl bg-red-500/90 hover:bg-red-500 text-white text-xs font-semibold transition-all active:scale-95"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}