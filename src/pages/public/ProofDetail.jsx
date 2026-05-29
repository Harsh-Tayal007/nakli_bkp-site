/**
 * ProofDetail — Redesigned
 * Fonts: Barlow Condensed (headings) + DM Sans (body)
 */

import { useParams, Link } from "react-router-dom";
import { databases } from "@/lib/appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey } from "@/lib/queryCache";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft, Share2, Shield, Calendar, Tag,
  Loader2, ShieldAlert, ImageIcon,
} from "lucide-react";
import { useToast } from "@/context/ToastContext";

const FONTS = `@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;600;700;800;900&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,300&display=swap');`;

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLLECTION_ID = import.meta.env.VITE_APPWRITE_COLLECTION_PROOFS || "proofs";

const CATEGORY_LABELS = {
  general: "General",
  achievement: "Achievement",
  social_media: "Social Media",
  charity: "Charity",
  public_records: "Public Records",
  controversy: "Controversy",
  milestones: "Milestones",
};

const CATEGORY_CLR = {
  achievement: "text-amber-400 border-amber-500/25 bg-amber-500/8",
  social_media: "text-sky-400 border-sky-500/25 bg-sky-500/8",
  charity: "text-emerald-400 border-emerald-500/25 bg-emerald-500/8",
  milestones: "text-violet-400 border-violet-500/25 bg-violet-500/8",
  controversy: "text-rose-400 border-rose-500/25 bg-rose-500/8",
  public_records: "text-zinc-400 border-zinc-600/40 bg-zinc-800/50",
  general: "text-zinc-400 border-zinc-600/40 bg-zinc-800/50",
};

export function ProofDetail() {
  const { id } = useParams();

  const { data: proof, loading, error: fetchError } = useQuery(
    cacheKey("proof", id),
    () => databases.getDocument(DATABASE_ID, COLLECTION_ID, id),
    { ttl: 5 * 60 * 1000, deps: [id] }
  );

  const error = fetchError ?? "";

  const { showSuccess, showError } = useToast();

  const handleShare = async () => {
    if (navigator.share) {
      await navigator.share({ title: proof?.title, url: window.location.href });
    } else {
      try {
        await navigator.clipboard.writeText(window.location.href);
        showSuccess("Link copied to clipboard!");
      } catch {
        showError("Could not copy link.");
      }
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex justify-center items-center">
        <style>{FONTS}</style>
        <Loader2 className="h-7 w-7 text-rose-500 animate-spin" />
      </div>
    );
  }

  if (error || !proof) {
    return (
      <>
        <style>{FONTS}</style>
        <div className="min-h-[70vh] flex flex-col items-center justify-center gap-5 text-center px-6">
          <div className="p-4 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-500">
            <ShieldAlert className="h-9 w-9" />
          </div>
          <div>
            <h1 className="font-display font-900 text-4xl uppercase tracking-tight text-white">Not Found</h1>
            <p className="mt-2 font-body text-sm text-zinc-500 font-light max-w-sm">{error || "This milestone does not exist or has been removed."}</p>
          </div>
          <Button variant="outline" asChild className="font-display font-700 uppercase tracking-wider text-xs">
            <Link to="/archive"><ArrowLeft className="mr-2 h-3.5 w-3.5" /> Back to Archive</Link>
          </Button>
        </div>
      </>
    );
  }

  const categoryLabel = CATEGORY_LABELS[proof.category_id] || proof.category_id || "General";
  const categoryClr = CATEGORY_CLR[proof.category_id] || CATEGORY_CLR.general;
  const images = Array.isArray(proof.image_urls) ? proof.image_urls : [];
  const youtubeIds = Array.isArray(proof.youtube_ids) ? proof.youtube_ids : [];
  const tags = Array.isArray(proof.tags) ? proof.tags : [];
  const dateStr = proof.created_at
    ? new Date(proof.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : null;

  return (
    <div className="min-h-screen">
      <style>{FONTS}{`
        * { font-family: 'DM Sans', sans-serif; }
        .font-display { font-family: 'Barlow Condensed', sans-serif; }

        .proof-img { transition: transform 0.55s cubic-bezier(0.25,0.46,0.45,0.94); }
        .proof-img-wrap:hover .proof-img { transform: scale(1.03); }

        .yt-embed { aspect-ratio: 16/9; }

        .tag-chip { font-family: 'Barlow Condensed', sans-serif; font-weight: 700; letter-spacing: 0.08em; font-size: 0.65rem; text-transform: uppercase; }
      `}</style>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">

        {/* ── Back nav ── */}
        <Link to="/archive" className="inline-flex items-center gap-1.5 text-zinc-500 hover:text-zinc-300 transition-colors text-sm font-body mb-8 group">
          <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
          Archive
        </Link>

        {/* ── Hero header ── */}
        <div className="space-y-4 mb-8">
          {/* Meta row */}
          <div className="flex flex-wrap items-center gap-2">
            <span className={`tag-chip px-2.5 py-1 rounded border ${categoryClr}`}>
              {categoryLabel}
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-400 text-[11px] font-body font-500">
              <Shield className="h-3 w-3" />
              Verified
            </span>
            {dateStr && (
              <span className="inline-flex items-center gap-1 text-zinc-500 text-[11px] font-body">
                <Calendar className="h-3 w-3" />
                {dateStr}
              </span>
            )}
          </div>

          {/* Title + share */}
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <h1 className="font-display font-900 text-4xl sm:text-5xl md:text-6xl uppercase tracking-tight leading-none text-white max-w-2xl">
              {proof.title}
            </h1>
            <button
              onClick={handleShare}
              className="self-start shrink-0 inline-flex items-center gap-2 px-4 py-2 border border-zinc-700 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400 rounded-lg text-xs font-display font-700 uppercase tracking-widest transition-all"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>
          </div>

          {/* Tags */}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {tags.map(tag => (
                <span key={tag} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-zinc-800/70 border border-zinc-700/60 text-[11px] text-zinc-400 font-body">
                  <Tag className="h-2.5 w-2.5" />
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* ── Divider ── */}
        <div className="h-px bg-gradient-to-r from-rose-500/30 via-zinc-700/50 to-transparent mb-8" />

        {/* ── Description ── */}
        {proof.description && (
          <div className="mb-10 group">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-px flex-1 bg-zinc-800" />
              <span className="font-display font-700 text-xs uppercase tracking-[0.18em] text-zinc-500">Context</span>
              <div className="h-px flex-1 bg-zinc-800" />
            </div>
            <p className="font-body text-zinc-400 font-light text-base leading-relaxed whitespace-pre-wrap">
              {proof.description}
            </p>
          </div>
        )}

        {/* ── Media ── */}
        <div className="space-y-12">

          {/* Image Gallery */}
          {images.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-3">
                <ImageIcon className="h-4 w-4 text-rose-500" />
                <h2 className="font-display font-800 text-xl uppercase tracking-wider text-white">Verified Media</h2>
                <span className="font-body text-xs text-zinc-600 font-light ml-auto">{images.length} {images.length === 1 ? "image" : "images"}</span>
              </div>
              <div className={`grid gap-3 ${images.length === 1 ? "grid-cols-1 max-w-2xl" : "grid-cols-1 sm:grid-cols-2"}`}>
                {images.map((img, idx) => (
                  <motion.a
                    key={idx}
                    href={img}
                    target="_blank"
                    rel="noopener noreferrer"
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: idx * 0.07 }}
                    className="proof-img-wrap block rounded-xl overflow-hidden border border-zinc-800/70 bg-zinc-900 cursor-zoom-in"
                  >
                    <img
                      src={img}
                      alt={`Evidence ${idx + 1}`}
                      className="proof-img w-full h-auto object-cover"
                    />
                  </motion.a>
                ))}
              </div>
            </section>
          )}

          {/* YouTube Embeds */}
          {youtubeIds.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-3">
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4 text-rose-500">
                  <path d="M23.498 6.163a3.003 3.003 0 0 0-2.11-2.11C19.518 3.545 12 3.545 12 3.545s-7.518 0-9.388.508a3.003 3.003 0 0 0-2.11 2.11C0 8.033 0 12 0 12s0 3.967.502 5.837a3.003 3.003 0 0 0 2.11 2.11c1.87.508 9.388.508 9.388.508s7.518 0 9.388-.508a3.003 3.003 0 0 0 2.11-2.11C24 15.967 24 12 24 12s0-3.967-.502-5.837zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                </svg>
                <h2 className="font-display font-800 text-xl uppercase tracking-wider text-white">Video Evidence</h2>
              </div>
              <div className="space-y-4">
                {youtubeIds.map((vidId, idx) => (
                  <div key={idx} className="yt-embed w-full rounded-xl overflow-hidden border border-zinc-800/70 bg-zinc-900">
                    <iframe
                      width="100%" height="100%"
                      src={`https://www.youtube.com/embed/${vidId.trim()}`}
                      title={`Video evidence ${idx + 1}`}
                      frameBorder="0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      className="w-full h-full"
                    />
                  </div>
                ))}
              </div>
            </section>
          )}

          {images.length === 0 && youtubeIds.length === 0 && (
            <div className="py-14 text-center border border-dashed border-zinc-800 rounded-xl">
              <ImageIcon className="h-8 w-8 mx-auto mb-3 text-zinc-700" />
              <p className="font-body text-xs text-zinc-600 font-light">No media attached to this milestone.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}