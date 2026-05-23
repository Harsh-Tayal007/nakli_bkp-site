import { useState, useEffect, useRef } from "react";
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
  Search, X, Trash2, CornerUpLeft, MessageSquare, Camera
} from "lucide-react";

const DB = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const CHAT = "chatroom_messages";
const GIPHY_KEY = import.meta.env.VITE_GIPHY_API_KEY || "dc6zaTOxFJmzC"; // public key

// Helper to strip HTML tags for reply snippet previews
function stripHtml(html) {
  if (!html) return "";
  return html.replace(/<[^>]*>/g, "").trim();
}

export function Chatroom() {
  const { user, profile } = useAuthStore();
  const navigate = useNavigate();
  const { showSuccess, showError } = useToast();

  const messagesEndRef = useRef(null);
  const chatContainerRef = useRef(null);
  const pressTimerRef = useRef(null);
  const inputRef = useRef(null);
  const giphyContainerRef = useRef(null);
  
  const [messages, setMessages] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [messageText, setMessageText] = useState("");

  // Giphy panel states
  const [showGiphy, setShowGiphy] = useState(false);
  const [giphySearch, setGiphySearch] = useState("");
  const [giphyGifs, setGiphyGifs] = useState([]);
  const [loadingGiphy, setLoadingGiphy] = useState(false);
  const [giphyError, setGiphyError] = useState("");

  // Reply and Action States
  const [replyingTo, setReplyingTo] = useState(null); // { id, username, text }
  const [highlightedMsgId, setHighlightedMsgId] = useState(null);
  const [activeActionMsgId, setActiveActionMsgId] = useState(null); // toggles reply/delete options below bubble
  const [deleteConfirmMsgId, setDeleteConfirmMsgId] = useState(null);

  // Image upload states
  const [pendingImageFile, setPendingImageFile] = useState(null); // staged raw file object
  const [pendingImageUrl, setPendingImageUrl] = useState(""); // staged local object URL (preview)
  const [uploadingImage, setUploadingImage] = useState(false);
  const imageInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin" || profile?.role === "moderator";

  // Redirect guest users
  useEffect(() => {
    if (!user) {
      navigate("/login");
    }
  }, [user, navigate]);

  // Fetch initial history once
  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const res = await databases.listDocuments(DB, CHAT, [
          Query.orderDesc("created_at"),
          Query.limit(80),
        ]);
        const sorted = [...res.documents].reverse();
        setMessages(sorted);
      } catch (err) {
        console.error("Failed to load chat history:", err);
      } finally {
        setLoadingHistory(false);
        scrollToBottom();
      }
    };

    fetchHistory();
  }, []);

  // WebSockets Realtime Channel integration
  useEffect(() => {
    if (!user) return;

    const unsubscribe = client.subscribe(
      `databases.${DB}.collections.${CHAT}.documents`,
      (response) => {
        const { events, payload } = response;
        if (!events || events.length === 0) return;

        if (events.some(e => e.endsWith(".create"))) {
          setMessages(prev => {
            if (prev.some(m => m.$id === payload.$id)) return prev;
            return [...prev, payload];
          });
          scrollToBottom();
        } else if (events.some(e => e.endsWith(".delete"))) {
          setMessages(prev => prev.filter(m => m.$id !== payload.$id));
        }
      }
    );

    return () => {
      unsubscribe();
    };
  }, [user]);

  // Scroll to bottom helper
  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  };

  useEffect(() => {
    if (messages.length > 0) {
      scrollToBottom();
    }
  }, [messages]);

  // Fetch Giphy GIFs
  useEffect(() => {
    if (!showGiphy) return;

    const fetchGifs = async () => {
      setLoadingGiphy(true);
      setGiphyError("");
      try {
        let url = `https://api.giphy.com/v1/gifs/trending?api_key=${GIPHY_KEY}&limit=20&rating=pg-13`;
        if (giphySearch.trim()) {
          url = `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_KEY}&q=${encodeURIComponent(giphySearch)}&limit=20&rating=pg-13`;
        }
        const res = await fetch(url);
        if (!res.ok) {
          throw new Error(`GIPHY API returned status ${res.status}`);
        }
        const data = await res.json();
        if (data.data) {
          setGiphyGifs(data.data);
        } else {
          setGiphyGifs([]);
        }
      } catch (err) {
        console.error("Giphy fetch failed:", err);
        setGiphyError("Could not retrieve GIFs. Please check your GIPHY key config or rate limits.");
      } finally {
        setLoadingGiphy(false);
      }
    };

    const delay = setTimeout(fetchGifs, 400);
    return () => clearTimeout(delay);
  }, [giphySearch, showGiphy]);

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Revoke previous local object URL if it exists to avoid memory leaks
    if (pendingImageUrl && pendingImageUrl.startsWith("blob:")) {
      URL.revokeObjectURL(pendingImageUrl);
    }

    setPendingImageFile(file);
    setPendingImageUrl(URL.createObjectURL(file));

    // Reset file inputs so the same file can be re-selected
    if (imageInputRef.current) imageInputRef.current.value = "";
    if (cameraInputRef.current) cameraInputRef.current.value = "";
  };

  const handleCancelStagedImage = () => {
    if (pendingImageUrl && pendingImageUrl.startsWith("blob:")) {
      URL.revokeObjectURL(pendingImageUrl);
    }
    setPendingImageFile(null);
    setPendingImageUrl("");
    if (imageInputRef.current) imageInputRef.current.value = "";
    if (cameraInputRef.current) cameraInputRef.current.value = "";
  };

  const deleteFromCloudinary = async (publicId) => {
    const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
    const apiKey = import.meta.env.VITE_CLOUDINARY_API_KEY;
    const apiSecret = import.meta.env.VITE_CLOUDINARY_API_SECRET;

    if (!cloudName || !apiKey || !apiSecret) {
      console.warn("Cloudinary credentials missing. Cannot delete image from Cloudinary.");
      return;
    }

    const timestamp = Math.round(new Date().getTime() / 1000);
    const msgToSign = `public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;

    let signature = "";
    try {
      const msgBuffer = new TextEncoder().encode(msgToSign);
      const hashBuffer = await window.crypto.subtle.digest("SHA-1", msgBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      signature = hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
    } catch (err) {
      console.error("Failed to generate signature:", err);
      return;
    }

    try {
      const formData = new FormData();
      formData.append("public_id", publicId);
      formData.append("api_key", apiKey);
      formData.append("timestamp", timestamp.toString());
      formData.append("signature", signature);

      const destroyUrl = `https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`;
      const res = await fetch(destroyUrl, {
        method: "POST",
        body: formData
      });
      const data = await res.json();
      if (data.result === "ok") {
        console.log(`Successfully deleted image from Cloudinary: ${publicId}`);
      } else {
        console.warn(`Cloudinary delete response:`, data);
      }
    } catch (err) {
      console.error("Failed to delete image from Cloudinary:", err);
    }
  };

  const extractImageUrl = (messageText) => {
    if (!messageText) return null;
    const match = messageText.match(/<img[^>]+src="([^">]+)"/);
    return match ? match[1] : null;
  };

  const getPublicIdFromUrl = (url) => {
    if (!url || !url.includes("cloudinary.com")) return null;
    try {
      const parts = url.split("/");
      const uploadIndex = parts.indexOf("upload");
      if (uploadIndex === -1) return null;
      const publicIdWithExt = parts.slice(uploadIndex + 2).join("/");
      return publicIdWithExt.replace(/\.[^/.]+$/, "");
    } catch (e) {
      console.error("Failed to parse Cloudinary URL:", e);
      return null;
    }
  };

  const handleSendMessage = async (e) => {
    e?.preventDefault();
    if (!user) return;

    const trimmed = messageText.trim();
    if (!trimmed && !pendingImageFile) return;

    let uploadedUrl = "";
    let uploadedPublicId = "";
    setUploadingImage(true);

    try {
      // 1. If there is a staged local file, upload it now
      if (pendingImageFile) {
        const workerUrl = import.meta.env.VITE_WORKER_UPLOAD_URL;
        if (!workerUrl) {
          throw new Error("Image upload is not configured. Missing VITE_WORKER_UPLOAD_URL.");
        }

        const formData = new FormData();
        formData.append("file", pendingImageFile);
        const res = await fetch(workerUrl, { method: "POST", body: formData });
        if (!res.ok) {
          throw new Error(`Upload worker returned status ${res.status}`);
        }
        const data = await res.json();
        if (data.secure_url) {
          uploadedUrl = data.secure_url;
          uploadedPublicId = data.public_id || getPublicIdFromUrl(data.secure_url);
        } else {
          throw new Error("Upload response missing secure_url");
        }
      }

      // 2. Build message body
      let msgBody = trimmed;
      if (uploadedUrl) {
        const imgTag = `<p><img src="${uploadedUrl}" alt="Shared image" class="max-w-full h-auto rounded-xl mt-1 object-contain" /></p>`;
        msgBody = trimmed ? `${trimmed}\n${imgTag}` : imgTag;
      }

      const payload = {
        user_id: user.$id,
        username: profile?.username || user.name,
        avatar_url: profile?.avatar_url || "",
        message: msgBody,
        created_at: new Date().toISOString(),
      };

      if (replyingTo) {
        payload.reply_to_id = replyingTo.id;
        payload.reply_to_user = replyingTo.username;
        payload.reply_to_msg = stripHtml(replyingTo.text);
      }

      // 3. Create document in Appwrite
      await databases.createDocument(DB, CHAT, ID.unique(), payload);
      
      // Cleanup staged states
      if (pendingImageUrl && pendingImageUrl.startsWith("blob:")) {
        URL.revokeObjectURL(pendingImageUrl);
      }
      setPendingImageFile(null);
      setPendingImageUrl("");
      setMessageText("");
      setReplyingTo(null);
    } catch (err) {
      showError("Could not send message: " + err.message);
      // Clean up uploaded image if DB write failed
      if (uploadedPublicId) {
        await deleteFromCloudinary(uploadedPublicId);
      }
    } finally {
      setUploadingImage(false);
    }
  };

  const handlePostGif = async (gifUrl) => {
    if (!user) return;
    try {
      const imgHtml = `<p><img src="${gifUrl}" alt="Giphy GIF" class="max-w-full h-auto rounded-xl mt-1 object-contain" /></p>`;
      
      const payload = {
        user_id: user.$id,
        username: profile?.username || user.name,
        avatar_url: profile?.avatar_url || "",
        message: imgHtml,
        created_at: new Date().toISOString(),
      };

      if (replyingTo) {
        payload.reply_to_id = replyingTo.id;
        payload.reply_to_user = replyingTo.username;
        payload.reply_to_msg = stripHtml(replyingTo.text);
      }

      await databases.createDocument(DB, CHAT, ID.unique(), payload);
      setShowGiphy(false);
      setReplyingTo(null);
    } catch (err) {
      showError("Could not send GIF: " + err.message);
    }
  };

  const handleDeleteMessage = async (id) => {
    try {
      const msgToDelete = messages.find(m => m.$id === id);
      if (msgToDelete) {
        const imageUrl = extractImageUrl(msgToDelete.message);
        if (imageUrl) {
          const publicId = getPublicIdFromUrl(imageUrl);
          if (publicId) {
            await deleteFromCloudinary(publicId);
          }
        }
      }
      await databases.deleteDocument(DB, CHAT, id);
      showSuccess("Message deleted successfully!");
    } catch (err) {
      showError("Failed to delete message: " + err.message);
    }
  };

  const handleScrollToQuote = (replyId) => {
    const el = document.getElementById(`msg-${replyId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setHighlightedMsgId(replyId);
      setTimeout(() => setHighlightedMsgId(null), 1500);
    } else {
      showError("This message is no longer available in the log.");
    }
  };

  // Autofocus input on replyingTo state change
  useEffect(() => {
    if (replyingTo) {
      inputRef.current?.focus();
    }
  }, [replyingTo]);

  // Auto scroll to gifs grid when showGiphy is toggled on
  useEffect(() => {
    if (showGiphy) {
      setTimeout(() => {
        giphyContainerRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 150);
    }
  }, [showGiphy]);

  // Mobile / Desktop Touch Gestures (Click or Long-press triggers action options below the bubble)
  const handleTouchStart = (msgId) => {
    pressTimerRef.current = setTimeout(() => {
      setActiveActionMsgId(prev => prev === msgId ? null : msgId);
    }, 600); // 600ms hold
  };

  const handleTouchEnd = () => {
    if (pressTimerRef.current) {
      clearTimeout(pressTimerRef.current);
    }
  };

  return (
    <div className="container mx-auto px-4 py-6 max-w-3xl min-h-[85vh] flex flex-col justify-between">
      {/* Scoped CSS to enforce responsive images inside the chat message bubbles */}
      <style>{`
        .prose-chat img {
          max-width: 100% !important;
          height: auto !important;
          display: block;
          border-radius: 0.75rem;
        }
      `}</style>

      {/* Header Panel */}
      <div className="flex items-center justify-between border-b border-border pb-4 mb-4">
        <div>
          <h1 className="text-xl md:text-2xl font-black font-heading tracking-tight flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary animate-pulse" /> BKP Live Chatroom
          </h1>
          <p className="text-muted-foreground text-[10px] mt-0.5">
            Realtime community chat workspace. Be respectful and keep conversations organic.
          </p>
        </div>
        <div className="flex items-center gap-1.5 bg-primary/10 border border-primary/20 text-primary text-[10px] font-black uppercase px-2.5 py-1 rounded-full tracking-wider animate-pulse">
          <span className="w-1.5 h-1.5 bg-primary rounded-full" /> Live
        </div>
      </div>

      {/* Chat Messages Log Panel */}
      <div 
        ref={chatContainerRef}
        className="flex-1 min-h-[50vh] max-h-[60vh] border border-border bg-card/30 backdrop-blur-xl rounded-2xl p-4 overflow-y-auto no-scrollbar space-y-4 mb-4 flex flex-col scroll-smooth select-none"
      >
        {loadingHistory ? (
          <div className="flex flex-col items-center justify-center flex-1 py-12 space-y-3">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
            <p className="text-xs text-muted-foreground">Reading chat log...</p>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center flex-1 py-12 text-center space-y-2">
            <MessageSquare className="h-8 w-8 text-muted-foreground/40" />
            <p className="text-sm font-bold">No messages here yet</p>
            <p className="text-xs text-muted-foreground">Start the conversation! Be the first to speak.</p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMe = msg.user_id === user?.$id;
            const time = new Date(msg.created_at).toLocaleTimeString(undefined, {
              hour: "2-digit",
              minute: "2-digit"
            });
            const hasReply = !!msg.reply_to_id;
            const isHighlighted = highlightedMsgId === msg.$id;
            const hasActionsVisible = activeActionMsgId === msg.$id;

            return (
              <div 
                key={msg.$id}
                id={`msg-${msg.$id}`}
                className={`group flex gap-2 max-w-full transition-all duration-300 ${
                  isMe ? "ml-auto flex-row-reverse" : "mr-auto"
                } ${isHighlighted ? "scale-102 ring-2 ring-primary/45 p-1 rounded-2xl bg-primary/5" : ""}`}
              >
                {/* Profile Avatar */}
                <Link 
                  to={`/profile/${msg.username}`}
                  className="w-8 h-8 rounded-full overflow-hidden border border-border shrink-0 bg-muted flex items-center justify-center font-bold text-xs select-none hover:border-primary/50 transition-colors"
                >
                  {msg.avatar_url ? (
                    <img src={msg.avatar_url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-primary text-[10px]">{msg.username?.charAt(0).toUpperCase()}</span>
                  )}
                </Link>

                {/* Message Bubble wrapper */}
                <div className="space-y-0.5 max-w-[80%] md:max-w-[70%]">
                  {/* Name and Time Header */}
                  <div className={`flex items-center gap-1.5 text-[9px] text-muted-foreground px-1 ${
                    isMe ? "justify-end" : "justify-start"
                  }`}>
                    <Link 
                      to={`/profile/${msg.username}`}
                      className="font-bold text-foreground/90 hover:text-primary transition-colors truncate max-w-[120px]"
                    >
                      @{msg.username}
                    </Link>
                    <span>&bull;</span>
                    <span>{time}</span>
                  </div>

                  {/* Bubble body with hover actions on desktop */}
                  <div className={`flex items-center gap-2 max-w-full ${isMe ? "flex-row-reverse" : "flex-row"}`}>
                    
                    {/* The message bubble itself (Click/Tap toggles action panel underneath on mobile) */}
                    <div 
                      onTouchStart={() => handleTouchStart(msg.$id)}
                      onTouchEnd={handleTouchEnd}
                      onMouseDown={() => handleTouchStart(msg.$id)}
                      onMouseUp={handleTouchEnd}
                      onClick={() => setActiveActionMsgId(prev => prev === msg.$id ? null : msg.$id)}
                      className={`cursor-pointer p-2.5 px-3.5 rounded-2xl border text-sm max-w-full overflow-hidden break-words flex flex-col gap-1.5 transition-all select-none hover:shadow-md ${
                        isMe 
                          ? "bg-primary border-primary/20 text-primary-foreground rounded-tr-none ml-auto" 
                          : "bg-muted/70 border-border text-foreground rounded-tl-none mr-auto"
                      }`}
                    >
                      {/* Quoted reply preview header */}
                      {hasReply && (
                        <div 
                          onClick={(e) => {
                            e.stopPropagation();
                            handleScrollToQuote(msg.reply_to_id);
                          }}
                          className={`border-l-2 pl-2 py-1 pr-1 text-left rounded-r-lg max-w-full truncate text-[10px] space-y-0.5 select-none transition-colors cursor-pointer ${
                            isMe
                              ? "border-white/50 bg-black/20 hover:bg-black/30 text-white/80"
                              : "border-primary/60 bg-primary/8 hover:bg-primary/14 text-muted-foreground"
                          }`}
                        >
                          <p className={`font-bold text-[9px] ${isMe ? "text-white/90" : "text-primary"}`}>@{msg.reply_to_user}</p>
                          <p className="truncate max-w-[200px] italic">
                            {msg.reply_to_msg}
                          </p>
                        </div>
                      )}

                      {/* Safe HTML rendering for GIFs/tiptap logs */}
                      {msg.message.includes("<p") || msg.message.includes("<img") ? (
                        <div 
                          className="prose-chat prose prose-sm max-w-full text-xs break-words"
                          dangerouslySetInnerHTML={{ __html: msg.message }}
                        />
                      ) : (
                        <p className="text-xs leading-relaxed whitespace-pre-wrap">{msg.message}</p>
                      )}
                    </div>

                    {/* Desktop Hover Actions (Left of bubble for isMe, Right for others) */}
                    <div className="hidden md:flex opacity-0 group-hover:opacity-100 items-center gap-1 transition-opacity shrink-0 select-none">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setReplyingTo({ id: msg.$id, username: msg.username, text: msg.message });
                        }}
                        className="p-1 text-muted-foreground hover:text-primary hover:bg-muted/40 rounded transition-colors"
                        title="Reply"
                      >
                        <CornerUpLeft className="h-3.5 w-3.5" />
                      </button>
                      {(isMe || isAdmin) && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteConfirmMsgId(msg.$id);
                          }}
                          className="p-1 text-muted-foreground hover:text-red-500 hover:bg-red-500/10 rounded transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Actions Drawer - renders UNDER message bubble on mobile devices only */}
                  {hasActionsVisible && (
                    <div className={`flex md:hidden items-center gap-2 mt-1.5 px-1 animate-fade-in ${
                      isMe ? "justify-end" : "justify-start"
                    }`}>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setReplyingTo({ id: msg.$id, username: msg.username, text: msg.message });
                          setActiveActionMsgId(null);
                        }}
                        className="flex items-center gap-1 text-[9px] font-black uppercase text-primary bg-primary/10 border border-primary/20 px-2 py-1 rounded-lg hover:bg-primary/20 transition-all"
                      >
                        <CornerUpLeft className="h-3 w-3" />
                        <span>Reply</span>
                      </button>
                      {(isMe || isAdmin) && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteConfirmMsgId(msg.$id);
                            setActiveActionMsgId(null);
                          }}
                          className="flex items-center gap-1 text-[9px] font-black uppercase text-red-500 bg-red-500/10 border border-red-500/20 px-2 py-1 rounded-lg hover:bg-red-500/20 transition-all"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  )}

                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Reply input control box */}
      <div className="bg-card border border-border rounded-2xl shadow-xl p-3 space-y-2 relative z-10 select-none">
        
        {/* Active quoting reply state bar */}
        {replyingTo && (
          <div className="flex items-center justify-between bg-muted/40 border border-border p-2 rounded-xl text-[10px] animate-fade-in shrink-0">
            <div className="flex items-start gap-1.5 min-w-0">
              <CornerUpLeft className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
              <div className="truncate text-left">
                <span className="font-bold text-foreground">Replying to @{replyingTo.username}</span>
                <p className="text-muted-foreground italic truncate max-w-[400px] mt-0.5">
                  {stripHtml(replyingTo.text)}
                </p>
              </div>
            </div>
            <button 
              onClick={() => setReplyingTo(null)}
              className="text-muted-foreground hover:text-foreground p-1 transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Text chat input bar */}
        <form onSubmit={handleSendMessage} className="space-y-2">
          {/* Staged image preview (shown before send) */}
          <AnimatePresence>
            {pendingImageUrl && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                className="relative inline-flex rounded-xl overflow-hidden border border-border max-w-[180px] group"
              >
                <img src={pendingImageUrl} alt="Staged" className="w-full h-auto max-h-32 object-cover" />
                <button
                  type="button"
                  onClick={handleCancelStagedImage}
                  className="absolute top-1 right-1 p-1 bg-black/60 rounded-full text-white hover:bg-black/80 transition-colors"
                >
                  <X className="h-3 w-3" />
                </button>
                <div className="absolute bottom-1 left-1 text-[8px] font-bold bg-black/60 text-white px-1.5 py-0.5 rounded-full">
                  Ready to send
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex gap-2 items-center bg-background border border-border rounded-xl px-3 py-2 focus-within:ring-2 focus-within:ring-primary/40 relative">
            <input
              ref={inputRef}
              type="text"
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Message..."
              className="flex-1 bg-transparent border-none outline-none text-xs text-foreground placeholder:text-muted-foreground/60 min-w-0"
              maxLength={450}
            />

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Hidden image file input */}
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageSelect}
              />

              {/* Hidden camera capture input */}
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={handleImageSelect}
              />

              {/* Image upload trigger button */}
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                disabled={uploadingImage}
                className={`flex items-center justify-center p-1.5 rounded-full hover:bg-muted transition-colors ${
                  pendingImageUrl
                    ? "text-primary"
                    : "text-muted-foreground/80 hover:text-foreground"
                }`}
                title="Attach image"
              >
                {uploadingImage
                  ? <Loader2 className="h-4 w-4 animate-spin" />
                  : <ImageIcon className="h-4 w-4" />
                }
              </button>

              {/* Camera capture trigger button */}
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                disabled={uploadingImage}
                className="flex items-center justify-center p-1.5 rounded-full hover:bg-muted text-muted-foreground/80 hover:text-foreground transition-colors"
                title="Capture image from camera"
              >
                <Camera className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setShowGiphy(!showGiphy)}
                className={`flex items-center px-2.5 py-1.5 rounded-full text-xs font-bold hover:bg-muted hover:text-foreground active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed transition-[color,background-color,transform] duration-150 select-none ${
                  showGiphy 
                    ? "bg-primary/10 text-primary hover:bg-primary/20" 
                    : "text-muted-foreground/80"
                }`}
                title="Send GIF"
              >
                GIF
              </button>
              
              <Button
                type="submit"
                size="sm"
                disabled={!messageText.trim() && !pendingImageUrl}
                className="h-7 w-7 p-0 rounded-full shrink-0 flex items-center justify-center"
              >
                <Send className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </form>

        {/* Giphy Picker Panel (Redesigned: 2 columns on mobile, 4-5 on desktop with larger cards) */}
        <AnimatePresence>
          {showGiphy && (
            <motion.div
              ref={giphyContainerRef}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 5 }}
              className="border border-border/80 rounded-xl p-3 bg-muted/40 space-y-3 mt-1.5 flex flex-col shrink-0"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase text-muted-foreground tracking-wider flex items-center gap-1">
                  <ImageIcon className="h-3.5 w-3.5 text-primary" /> GIFs - GIPHY
                </span>
                <button 
                  onClick={() => setShowGiphy(false)}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Giphy Search input */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground/60" />
                <Input
                  value={giphySearch}
                  onChange={(e) => setGiphySearch(e.target.value)}
                  className="pl-9 h-9 text-xs bg-background border-border/60"
                  placeholder="Search GIFs on Giphy..."
                />
              </div>

              {/* Giphy Grid: 2 columns on mobile, 4 on tablet, 5 on desktop */}
              {giphyError ? (
                <div className="flex items-center gap-1.5 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-[10px] text-red-400">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{giphyError}</span>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3 max-h-[220px] overflow-y-auto pr-1">
                  {loadingGiphy ? (
                    <div className="col-span-full py-8 flex justify-center">
                      <Loader2 className="h-5 w-5 animate-spin text-primary" />
                    </div>
                  ) : giphyGifs.length === 0 ? (
                    <div className="col-span-full py-6 text-center text-xs text-muted-foreground">
                      No GIFs found.
                    </div>
                  ) : (
                    giphyGifs.map((gif) => (
                      <button
                        key={gif.id}
                        type="button"
                        onClick={() => handlePostGif(gif.images.fixed_height.url)}
                        className="relative aspect-video rounded-xl overflow-hidden border border-border/40 hover:border-primary/50 transition-all bg-black flex items-center justify-center shrink-0 shadow-sm"
                      >
                        <img 
                          src={gif.images.fixed_height_small.url} 
                          alt=""
                          className="w-full h-full object-cover hover:scale-108 transition-transform duration-300"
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

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteConfirmMsgId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDeleteConfirmMsgId(null)}
            className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card border border-border p-6 rounded-2xl max-w-xs w-full text-center space-y-4 shadow-2xl"
              onClick={e => e.stopPropagation()}
            >
              <div className="w-11 h-11 bg-red-500/10 border border-red-500/20 rounded-full flex items-center justify-center mx-auto text-red-500">
                <Trash2 className="h-5 w-5" />
              </div>
              
              <div className="space-y-1">
                <h3 className="text-base font-heading font-black tracking-tight">Delete Message?</h3>
                <p className="text-muted-foreground text-[11px] leading-relaxed">
                  Are you sure you want to permanently delete this message? This action cannot be undone.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <Button 
                  variant="outline"
                  onClick={() => setDeleteConfirmMsgId(null)}
                  className="w-full font-bold border-border text-xs h-8.5 rounded-xl"
                >
                  Cancel
                </Button>
                <Button 
                  onClick={async () => {
                    const id = deleteConfirmMsgId;
                    setDeleteConfirmMsgId(null);
                    await handleDeleteMessage(id);
                  }}
                  className="w-full font-bold bg-red-600 hover:bg-red-500 text-white text-xs h-8.5 rounded-xl"
                >
                  Delete
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
