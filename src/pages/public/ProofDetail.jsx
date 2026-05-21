import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { databases } from "@/lib/appwrite";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft, Share2, Shield, Calendar, Tag,
  Loader2, ShieldAlert, ImageIcon,
} from "lucide-react";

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

export function ProofDetail() {
  const { id } = useParams();
  const [proof, setProof] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchProof = async () => {
      try {
        setLoading(true);
        const doc = await databases.getDocument(DATABASE_ID, COLLECTION_ID, id);
        setProof(doc);
      } catch (err) {
        console.error("Failed to fetch proof:", err);
        setError(err.message || "Failed to load proof.");
      } finally {
        setLoading(false);
      }
    };
    fetchProof();
  }, [id]);

  const handleShare = async () => {
    if (navigator.share) {
      await navigator.share({ title: proof?.title, url: window.location.href });
    } else {
      navigator.clipboard.writeText(window.location.href);
      alert("Link copied to clipboard!");
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex justify-center items-center">
        <Loader2 className="h-8 w-8 text-primary animate-spin" />
      </div>
    );
  }

  if (error || !proof) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-4 text-center px-6">
        <div className="p-4 rounded-full bg-red-500/10 border border-red-500/20 text-red-500">
          <ShieldAlert className="h-10 w-10" />
        </div>
        <h1 className="text-3xl font-black font-heading">Proof Not Found</h1>
        <p className="text-muted-foreground max-w-md">{error || "This proof does not exist or has been removed."}</p>
        <Button variant="outline" asChild>
          <Link to="/archive"><ArrowLeft className="mr-2 h-4 w-4" /> Back to Archive</Link>
        </Button>
      </div>
    );
  }

  const categoryLabel = CATEGORY_LABELS[proof.category_id] || proof.category_id || "General";
  const images = Array.isArray(proof.image_urls) ? proof.image_urls : [];
  const youtubeIds = Array.isArray(proof.youtube_ids) ? proof.youtube_ids : [];
  const tags = Array.isArray(proof.tags) ? proof.tags : [];
  const dateStr = proof.created_at
    ? new Date(proof.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
    : null;

  return (
    <div className="container mx-auto px-6 py-12 max-w-5xl">
      <Button variant="ghost" className="mb-8" asChild>
        <Link to="/archive"><ArrowLeft className="mr-2 h-4 w-4" /> Back to Archive</Link>
      </Button>

      {/* Header */}
      <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between mb-8">
        <div>
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <span className="px-3 py-1 bg-primary/20 border border-primary/20 text-primary text-xs font-bold uppercase tracking-wider rounded-full">
              {categoryLabel}
            </span>
            {dateStr && (
              <span className="flex items-center text-sm text-muted-foreground">
                <Calendar className="mr-1.5 h-4 w-4" /> {dateStr}
              </span>
            )}
            <span className="flex items-center text-sm text-emerald-400 font-medium">
              <Shield className="mr-1.5 h-4 w-4" /> Verified
            </span>
          </div>
          <h1 className="text-4xl md:text-5xl font-black font-heading leading-tight">{proof.title}</h1>

          {/* Tags */}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-4">
              {tags.map(tag => (
                <span key={tag} className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-muted border border-border text-xs text-muted-foreground font-medium">
                  <Tag className="h-3 w-3" /> {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        <Button variant="outline" className="shrink-0" onClick={handleShare}>
          <Share2 className="mr-2 h-4 w-4" /> Share Proof
        </Button>
      </div>

      {/* Description */}
      {proof.description && (
        <div className="bg-card rounded-2xl border border-border p-6 md:p-10 mb-12 shadow-sm">
          <h2 className="text-2xl font-bold mb-4 font-heading border-b border-border pb-4">Context & Description</h2>
          <p className="text-lg text-muted-foreground leading-relaxed whitespace-pre-wrap">
            {proof.description}
          </p>
        </div>
      )}

      <div className="space-y-12">
        {/* Image Gallery */}
        {images.length > 0 && (
          <section>
            <h2 className="text-3xl font-black font-heading mb-6 flex items-center gap-3">
              <ImageIcon className="h-6 w-6 text-primary" /> Verified Media
            </h2>
            <div className={`grid gap-5 ${images.length === 1 ? "" : "grid-cols-1 sm:grid-cols-2"}`}>
              {images.map((img, idx) => (
                <motion.a
                  key={idx}
                  href={img}
                  target="_blank"
                  rel="noopener noreferrer"
                  initial={{ opacity: 0, scale: 0.95 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.06 }}
                  className="rounded-xl overflow-hidden border border-border bg-muted cursor-zoom-in block"
                >
                  <img
                    src={img}
                    alt={`Proof evidence ${idx + 1}`}
                    className="w-full h-auto object-cover hover:scale-[1.02] transition-transform duration-500"
                  />
                </motion.a>
              ))}
            </div>
          </section>
        )}

        {/* YouTube Embeds */}
        {youtubeIds.length > 0 && (
          <section>
            <h2 className="text-3xl font-black font-heading mb-6 flex items-center gap-3">
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6 text-red-500">
                <path d="M23.498 6.163a3.003 3.003 0 0 0-2.11-2.11C19.518 3.545 12 3.545 12 3.545s-7.518 0-9.388.508a3.003 3.003 0 0 0-2.11 2.11C0 8.033 0 12 0 12s0 3.967.502 5.837a3.003 3.003 0 0 0 2.11 2.11c1.87.508 9.388.508 9.388.508s7.518 0 9.388-.508a3.003 3.003 0 0 0 2.11-2.11C24 15.967 24 12 24 12s0-3.967-.502-5.837zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
              </svg>
              Video Evidence
            </h2>
            <div className="space-y-6">
              {youtubeIds.map((vidId, idx) => (
                <div key={idx} className="rounded-xl overflow-hidden border border-border bg-muted aspect-video w-full shadow-lg">
                  <iframe
                    width="100%"
                    height="100%"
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

        {/* Empty media state */}
        {images.length === 0 && youtubeIds.length === 0 && (
          <div className="py-12 text-center border border-dashed border-border rounded-2xl text-muted-foreground">
            <ImageIcon className="h-10 w-10 mx-auto mb-3 opacity-30" />
            <p>No media evidence attached to this proof.</p>
          </div>
        )}
      </div>
    </div>
  );
}
