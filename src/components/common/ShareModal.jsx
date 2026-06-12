import React, { useState, useEffect } from "react";
import { X, Copy, MessageSquare, Share2, Loader2, Check } from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { databases, ID } from "@/lib/appwrite";
import { useToast } from "@/context/ToastContext";
import { useNavigate } from "react-router-dom";

export function ShareModal() {
  const { user, profile } = useAuthStore();
  const { showSuccess, showError } = useToast();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [type, setType] = useState("");
  const [loading, setLoading] = useState(false);
  const [shared, setShared] = useState(false);

  useEffect(() => {
    const handleTrigger = (e) => {
      setUrl(e.detail.url);
      setTitle(e.detail.title || "");
      setType(e.detail.type || "");
      setIsOpen(true);
      setShared(false);
      setLoading(false);
    };
    window.addEventListener("trigger-share-modal", handleTrigger);
    return () => window.removeEventListener("trigger-share-modal", handleTrigger);
  }, []);

  // Lock scroll on open
  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleShareToChat = async () => {
    if (!user) {
      window.dispatchEvent(new CustomEvent("trigger-auth-modal", { detail: { title: "Sign in to share to Chat Room" } }));
      setIsOpen(false);
      return;
    }
    setLoading(true);
    try {
      const DB = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
      const CHAT = "chatroom_messages";
      await databases.createDocument(DB, CHAT, ID.unique(), {
        user_id: user.$id,
        username: profile?.username || user.name || "Anonymous",
        avatar_url: profile?.avatar_url || "",
        message: url,
        created_at: new Date().toISOString()
      });
      setShared(true);
      showSuccess("Shared to Live Chat Room!");
      setTimeout(() => {
        setIsOpen(false);
      }, 1200);
    } catch (err) {
      showError("Failed to share to Chat Room: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      showSuccess("Link copied to clipboard!");
      setIsOpen(false);
    } catch (err) {
      showError("Failed to copy link.");
    }
  };

  const handleSystemShare = async () => {
    try {
      await navigator.share({
        title: title || "BKP Fan Platform",
        url: url
      });
      setIsOpen(false);
    } catch (err) {
      if (err.name !== "AbortError") {
        showError("System sharing failed.");
      }
    }
  };

  const shareLabel = type === "artwork" ? "Artwork" : type === "forum-reply" ? "Comment" : "Post";

  return (
    <div className="fixed inset-0 z-[99999] flex flex-col justify-end sm:justify-center sm:items-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={() => !loading && setIsOpen(false)}
      />

      {/* Sheet */}
      <div
        className="
          relative w-full sm:max-w-md
          bg-zinc-950 rounded-t-3xl sm:rounded-3xl
          border border-zinc-900 shadow-2xl z-10
          max-h-[85vh] flex flex-col overflow-hidden
        "
        style={{ animation: "slideUpShare 0.25s cubic-bezier(0.16, 1, 0.3, 1)" }}
      >
        {/* Drag handle (mobile) */}
        <div className="w-10 h-1 bg-zinc-850 rounded-full mx-auto mt-3 mb-1 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-900/60 shrink-0">
          <div className="flex flex-col min-w-0">
            <span className="text-[9px] font-black uppercase tracking-widest text-zinc-500 leading-none mb-1">Share {shareLabel}</span>
            <h2 className="text-sm font-extrabold text-zinc-100 truncate pr-4 max-w-[280px] sm:max-w-[320px]">
              {title || url}
            </h2>
          </div>
          <button
            onClick={() => setIsOpen(false)}
            disabled={loading}
            className="w-8 h-8 rounded-xl flex items-center justify-center text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900 transition-colors shrink-0 disabled:opacity-50"
          >
            <X size={15} />
          </button>
        </div>

        {/* List of Options */}
        <div className="p-4 space-y-2.5 overflow-y-auto no-scrollbar">
          {/* Share to Live Chatroom */}
          <button
            onClick={handleShareToChat}
            disabled={loading}
            className="w-full flex items-center gap-4 p-4 rounded-2xl bg-rose-500/5 hover:bg-rose-500/10 border border-rose-500/15 hover:border-rose-500/35 transition-all text-left group active:scale-[0.99] disabled:opacity-50"
          >
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-500 shrink-0 select-none">
              {loading ? (
                <Loader2 size={16} className="animate-spin text-rose-500" />
              ) : shared ? (
                <Check size={16} className="text-emerald-400" />
              ) : (
                <MessageSquare size={16} className="group-hover:scale-110 transition-transform" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-extrabold text-rose-400 uppercase tracking-wide">Share to Chat Room</p>
              <p className="text-[10px] text-zinc-500 font-light mt-0.5">Post directly into the Live Chat Room</p>
            </div>
          </button>

          {/* Copy Link to Clipboard */}
          <button
            onClick={handleCopyLink}
            disabled={loading}
            className="w-full flex items-center gap-4 p-4 rounded-2xl bg-zinc-900/40 hover:bg-zinc-900/80 border border-zinc-900 hover:border-zinc-800 transition-all text-left group active:scale-[0.99] disabled:opacity-50"
          >
            <div className="w-10 h-10 rounded-xl bg-zinc-800/80 border border-zinc-700/50 flex items-center justify-center text-zinc-300 shrink-0 select-none">
              <Copy size={16} className="group-hover:scale-110 transition-transform" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-extrabold text-zinc-300 uppercase tracking-wide">Copy Link</p>
              <p className="text-[10px] text-zinc-500 font-light mt-0.5">Copy thread URL to your clipboard</p>
            </div>
          </button>

          {/* Native System Share (Optional) */}
          {navigator.share && (
            <button
              onClick={handleSystemShare}
              disabled={loading}
              className="w-full flex items-center gap-4 p-4 rounded-2xl bg-zinc-900/40 hover:bg-zinc-900/80 border border-zinc-900 hover:border-zinc-800 transition-all text-left group active:scale-[0.99] disabled:opacity-50"
            >
              <div className="w-10 h-10 rounded-xl bg-zinc-800/80 border border-zinc-700/50 flex items-center justify-center text-zinc-300 shrink-0 select-none">
                <Share2 size={16} className="group-hover:scale-110 transition-transform" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-extrabold text-zinc-300 uppercase tracking-wide">Share via System</p>
                <p className="text-[10px] text-zinc-500 font-light mt-0.5">Open other social & message apps</p>
              </div>
            </button>
          )}

          {shared && (
            <div className="pt-2 text-center select-none" style={{ animation: "fadeInShare 0.2s ease-out" }}>
              <button
                onClick={() => { setIsOpen(false); navigate("/chat"); }}
                className="text-[10px] text-rose-500 font-extrabold tracking-widest uppercase hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                Go to Live Chat Room &rarr;
              </button>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes slideUpShare {
          from { transform: translateY(40px); opacity: 0; }
          to   { transform: translateY(0);    opacity: 1; }
        }
        @keyframes fadeInShare {
          from { opacity: 0; transform: translateY(5px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
