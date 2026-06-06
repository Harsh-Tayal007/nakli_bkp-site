import React, { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useAuthStore } from "@/store/useAuthStore";
import { databases } from "@/lib/appwrite";
import { markAsRead } from "@/services/notification/notificationService";
import { ArrowLeft, Megaphone, ShieldAlert, Clock, Bell } from "lucide-react";
import { useToast } from "@/context/ToastContext";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const NOTIF_COL   = import.meta.env.VITE_APPWRITE_COLLECTION_NOTIFICATIONS || "notifications";

const timeAgo = (dateStr) => {
  if (!dateStr) return "";
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
};

export function NotificationDetail() {
  const { id } = useParams();
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const { showError } = useToast();

  const [notif, setNotif] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;

    const loadNotification = async () => {
      setLoading(true);
      try {
        const doc = await databases.getDocument(DATABASE_ID, NOTIF_COL, id);
        setNotif(doc);

        // Mark as read immediately on load
        if (!doc.read && user?.$id) {
          await markAsRead(doc.$id, user.$id);
        }
      } catch (err) {
        console.error("[NotificationDetail] Load failed:", err.message);
        showError("Notification not found or access denied.");
      } finally {
        setLoading(false);
      }
    };

    loadNotification();
  }, [id, user]);

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center text-rose-500">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-rose-500 border-t-transparent animate-spin" />
          <span className="text-xs font-mono font-bold tracking-widest uppercase">Loading notification…</span>
        </div>
      </div>
    );
  }

  if (!notif) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-3xl border border-zinc-900 bg-zinc-950/40 p-8 text-center space-y-4">
          <div className="flex justify-center text-rose-500">
            <ShieldAlert size={40} className="animate-bounce" />
          </div>
          <h2 className="font-heading font-black text-xl text-white uppercase tracking-wider">Not Found</h2>
          <p className="text-xs font-light text-zinc-400 font-body">
            This notification could not be retrieved, or it does not exist.
          </p>
          <button
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1 text-xs font-bold text-rose-500 hover:text-rose-400 font-mono uppercase tracking-wider hover:underline"
          >
            <ArrowLeft size={12} /> Go Back
          </button>
        </div>
      </div>
    );
  }

  const isBroadcast = notif.type === "broadcast";
  const titleText = notif.title || (isBroadcast ? "Global Announcement" : "System Alert");
  const authorName = notif.actorName || (isBroadcast ? "HAILBantai Admin" : "System");

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-body pb-20">
      {/* Top Header Bar similar to Reddit */}
      <header className="flex items-center h-14 border-b border-zinc-900 px-4 gap-4 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-50">
        <button
          onClick={() => navigate(-1)}
          className="text-zinc-400 hover:text-white transition-colors p-1"
          aria-label="Go back"
        >
          <ArrowLeft size={20} />
        </button>
        <span className="text-base font-bold text-zinc-100">Notification</span>
      </header>

      {/* Background radial glow */}
      <div className="absolute top-0 right-1/4 w-[400px] h-[400px] bg-rose-500/5 rounded-full blur-[100px] pointer-events-none select-none" />

      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 space-y-5 relative z-10">
        {/* Title */}
        <h1 className="text-xl sm:text-2xl font-bold text-zinc-100 tracking-tight leading-snug">
          {titleText}
        </h1>

        {/* Sender Info / Meta */}
        <div className="flex items-center border-b border-zinc-900 pb-4">
          <div className="flex items-center gap-3">
            {/* Avatar */}
            <div className="relative shrink-0">
              <div className="w-10 h-10 rounded-full overflow-hidden border border-zinc-800 bg-zinc-900 flex items-center justify-center">
                <img src="/logo.png" alt="" className="w-full h-full object-cover" />
              </div>
              <div className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full ring-2 ring-zinc-950 flex items-center justify-center shadow-sm
                ${isBroadcast ? "bg-yellow-500 text-white" : "bg-red-500 text-white"}`}>
                {isBroadcast ? <Megaphone size={8} /> : <ShieldAlert size={8} />}
              </div>
            </div>

            {/* Username & Time */}
            <div className="text-sm">
              <span className="font-semibold text-zinc-300">
                {isBroadcast ? "u/HAILBantai" : `@${authorName.replace(/\s+/g, "")}`}
              </span>
              <span className="text-zinc-650 mx-1.5">·</span>
              <span className="text-zinc-500 font-mono text-xs">
                {timeAgo(notif.$createdAt)}
              </span>
            </div>
          </div>
        </div>

        {/* Message Content */}
        <div className="space-y-4 pt-2">
          <div className="text-[15px] sm:text-base text-zinc-200 leading-relaxed font-body whitespace-pre-wrap">
            {notif.message}
          </div>

          {notif.replyContent && notif.replyContent !== notif.message && (
            <div className="mt-4 p-4 rounded-xl bg-zinc-900/40 border border-zinc-900/60 font-body text-sm text-zinc-300 whitespace-pre-wrap">
              {notif.replyContent}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default NotificationDetail;
