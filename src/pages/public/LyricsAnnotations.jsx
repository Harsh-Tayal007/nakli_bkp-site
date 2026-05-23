import { useState, useEffect } from "react";
import { databases, ID } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey, clearCache, setCache } from "@/lib/queryCache";
import { useAuthStore } from "@/store/useAuthStore";
import { useToast } from "@/context/ToastContext";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { 
  Loader2, Music, CheckSquare, Plus, Heart, MessageSquare, 
  X, Sparkles, ExternalLink, Calendar, User, CornerDownRight,
  Bold, Italic, Strikethrough, List, ListOrdered, Quote, Undo, Redo,
  AlertCircle
} from "lucide-react";

// Tiptap Rich Text imports
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";

const DB = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const TRACKS = "tracks";
const ANNOTATIONS = "lyric_annotations";

/* ─── Tiptap Mini Menu Toolbar ──────────────────────────────────── */
function MiniMenuBar({ editor }) {
  if (!editor) return null;

  return (
    <div className="flex flex-wrap items-center gap-1 p-1 bg-muted/60 border-b border-border/80 rounded-t-lg">
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBold().run()}
        className={`p-1 rounded hover:bg-muted transition-colors ${editor.isActive("bold") ? "text-primary bg-muted" : "text-muted-foreground"}`}
        title="Bold"
      >
        <Bold className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleItalic().run()}
        className={`p-1 rounded hover:bg-muted transition-colors ${editor.isActive("italic") ? "text-primary bg-muted" : "text-muted-foreground"}`}
        title="Italic"
      >
        <Italic className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        className={`p-1 rounded hover:bg-muted transition-colors ${editor.isActive("bulletList") ? "text-primary bg-muted" : "text-muted-foreground"}`}
        title="List"
      >
        <List className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        className={`p-1 rounded hover:bg-muted transition-colors ${editor.isActive("blockquote") ? "text-primary bg-muted" : "text-muted-foreground"}`}
        title="Blockquote"
      >
        <Quote className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

/* ─── Lyrics & Annotations Main view ──────────────────────────── */
export function LyricsAnnotations() {
  const { user, profile } = useAuthStore();
  const { showSuccess, showError } = useToast();

  const [selectedTrack, setSelectedTrack] = useState(null);
  const [selectedLineIdx, setSelectedLineIdx] = useState(null);
  const [annotations, setAnnotations] = useState([]);
  const [loadingAnnotations, setLoadingAnnotations] = useState(false);
  const [savingAnnotation, setSavingAnnotation] = useState(false);

  // Tiptap for Annotations
  const editor = useEditor({
    extensions: [StarterKit],
    content: "",
    editorProps: {
      attributes: {
        class: "prose prose-sm max-w-none focus:outline-none min-h-[60px] p-2 text-xs text-foreground bg-background placeholder:text-muted-foreground/60 rounded-b-lg",
      },
    },
  });

  // Fetch Tracks
  const { data: tracksRaw, loading: loadingTracks } = useQuery(
    cacheKey("lyrics", "tracks"),
    async () => {
      const res = await databases.listDocuments(DB, TRACKS, [
        Query.limit(20),
      ]);
      return res.documents;
    },
    { ttl: 10 * 60 * 1000 }
  );

  const tracks = tracksRaw ?? [];

  // Fetch Annotations when line is selected
  useEffect(() => {
    if (!selectedTrack || selectedLineIdx === null) {
      setAnnotations([]);
      return;
    }

    const fetchAnnotations = async () => {
      setLoadingAnnotations(true);
      try {
        const res = await databases.listDocuments(DB, ANNOTATIONS, [
          Query.equal("track_id", selectedTrack.$id),
          Query.equal("line_index", selectedLineIdx),
          Query.orderDesc("like_count"),
          Query.limit(20),
        ]);
        setAnnotations(res.documents);
      } catch (err) {
        console.error("Failed to load annotations:", err);
      } finally {
        setLoadingAnnotations(false);
      }
    };

    fetchAnnotations();
  }, [selectedTrack, selectedLineIdx]);

  const handleAddAnnotation = async (e) => {
    e.preventDefault();
    if (!user) {
      showError("Please sign in to submit annotations.");
      return;
    }
    if (!editor) return;

    const htmlContent = editor.getHTML();
    const textOnly = editor.getText().trim();
    if (!textOnly) return;

    setSavingAnnotation(true);
    try {
      const newDoc = await databases.createDocument(DB, ANNOTATIONS, ID.unique(), {
        track_id:        selectedTrack.$id,
        line_index:      selectedLineIdx,
        user_id:         user.$id,
        username:        profile?.username || user.name,
        annotation_text: htmlContent,
        like_count:      0,
        created_at:      new Date().toISOString(),
      });

      setAnnotations(prev => [newDoc, ...prev]);
      editor.commands.clearContent();
      showSuccess("Annotation submitted successfully! 🔥");
    } catch (err) {
      showError("Failed to submit: " + err.message);
    } finally {
      setSavingAnnotation(true);
      setSavingAnnotation(false);
    }
  };

  const handleUpvoteAnnotation = async (ann) => {
    if (!user) { showError("Please sign in to upvote."); return; }

    const newLikes = (ann.like_count ?? 0) + 1;

    // Optimistic state update
    setAnnotations(prev => prev.map(a => a.$id === ann.$id ? { ...a, like_count: newLikes } : a));

    try {
      await databases.updateDocument(DB, ANNOTATIONS, ann.$id, {
        like_count: newLikes
      });
    } catch (err) {
      // Revert optimistic on error
      setAnnotations(prev => prev.map(a => a.$id === ann.$id ? { ...a, like_count: ann.like_count } : a));
      showError("Could not save upvote.");
    }
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl min-h-screen">
      {/* Header */}
      <div className="text-center space-y-4 mb-12">
        <div className="inline-flex items-center gap-2 bg-primary/10 border border-primary/20 px-3 py-1.5 rounded-full text-xs font-black text-primary tracking-wider uppercase animate-pulse">
          <Music className="h-3.5 w-3.5" /> Track Annotations
        </div>
        <h1 className="text-4xl md:text-5xl font-black font-heading tracking-tight">
          Bantai Lyric <span className="bg-gradient-to-r from-orange-500 to-amber-500 bg-clip-text text-transparent">Deconstructions</span>
        </h1>
        <p className="text-muted-foreground text-sm max-w-xl mx-auto">
          Explore annotations by organic BKP members on Emiway Bantai's tracks. Select a track, highlight a bar, and decode the meaning.
        </p>
      </div>

      {loadingTracks && tracks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-xs text-muted-foreground mt-2">Loading lyrics...</p>
        </div>
      ) : !selectedTrack ? (
        /* Track grid list */
        <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3">
          {tracks.map((track) => (
            <motion.div
              key={track.$id}
              whileHover={{ scale: 1.02 }}
              onClick={() => setSelectedTrack(track)}
              className="cursor-pointer bg-card border border-border rounded-2xl overflow-hidden hover:border-primary/30 hover:shadow-xl hover:shadow-primary/5 transition-all flex flex-col"
            >
              {/* Cover Art */}
              <div className="aspect-video relative overflow-hidden bg-muted">
                {track.cover_url ? (
                  <img src={track.cover_url} alt={track.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                    <Music className="h-10 w-10" />
                  </div>
                )}
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                  <span className="bg-primary text-primary-foreground font-black text-xs uppercase px-3 py-1.5 rounded-full tracking-wider">
                    Read Lyrics
                  </span>
                </div>
              </div>

              {/* Info */}
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <h3 className="font-bold text-lg">{track.title}</h3>
                  <p className="text-xs text-muted-foreground">Emiway Bantai</p>
                </div>
                
                <div className="flex items-center gap-1 text-[10px] text-primary font-black uppercase tracking-wider pt-2 border-t border-border/50">
                  <CheckSquare className="h-3.5 w-3.5" /> Lyric Annotations Enabled
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        /* Detailed Lyrics + Annotations Panel */
        <div className="grid gap-8 lg:grid-cols-12 items-start">
          
          {/* Left panel: Lyrics Block */}
          <div className="lg:col-span-7 bg-card border border-border rounded-2xl p-6 md:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-border/60 pb-4">
              <div>
                <button 
                  onClick={() => { setSelectedTrack(null); setSelectedLineIdx(null); }}
                  className="text-xs text-muted-foreground hover:text-primary transition-colors mb-1 block"
                >
                  &larr; Back to Tracks
                </button>
                <h2 className="text-2xl font-black font-heading">{selectedTrack.title}</h2>
                <p className="text-xs text-muted-foreground">Emiway Bantai</p>
              </div>

              {/* Spotify URL */}
              {selectedTrack.spotify_url && (
                <a
                  href={selectedTrack.spotify_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-[10px] font-black uppercase bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 px-3 py-1.5 rounded-full"
                >
                  Spotify <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            {/* Split lines raw */}
            <div className="space-y-2 select-none">
              <p className="text-[10px] font-black uppercase text-muted-foreground tracking-wider mb-4 flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5 text-primary" /> Click on any line to view annotations
              </p>

              {selectedTrack.lyrics_raw.split("\n").map((line, idx) => {
                const isSelected = selectedLineIdx === idx;
                const isBlank = !line.trim();

                if (isBlank) return <div key={idx} className="h-4" />;

                return (
                  <motion.div
                    key={idx}
                    onClick={() => setSelectedLineIdx(idx)}
                    className={`cursor-pointer px-3 py-2 rounded-lg transition-all text-sm font-medium ${
                      isSelected
                        ? "bg-primary/20 text-primary border-l-4 border-primary font-bold shadow-sm"
                        : "hover:bg-muted/50 hover:text-foreground text-muted-foreground border-l-4 border-transparent"
                    }`}
                  >
                    {line}
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Right panel: Annotations list */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-card border border-border rounded-2xl p-6 space-y-5 sticky top-24">
              <div className="flex items-center justify-between border-b border-border/60 pb-3">
                <h3 className="font-bold text-base font-heading flex items-center gap-2">
                  <MessageSquare className="h-4.5 w-4.5 text-primary" /> Line Explanations
                </h3>
                {selectedLineIdx !== null && (
                  <span className="text-xs bg-primary/10 border border-primary/20 text-primary px-2.5 py-0.5 rounded-full font-bold">
                    Bar #{selectedLineIdx + 1}
                  </span>
                )}
              </div>

              {selectedLineIdx === null ? (
                <div className="py-16 text-center space-y-3">
                  <AlertCircle className="h-7 w-7 text-muted-foreground/40 mx-auto" />
                  <h4 className="text-sm font-bold">No bar selected</h4>
                  <p className="text-xs text-muted-foreground max-w-[240px] mx-auto leading-relaxed">
                    Select any highlighted line of lyrics on the left to read its community annotations.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Annotation Input Form */}
                  {user ? (
                    <form onSubmit={handleAddAnnotation} className="space-y-2">
                      <Label className="text-[10px] font-black uppercase text-muted-foreground tracking-wider block">
                        Add Annotation for Bar #{selectedLineIdx + 1}
                      </Label>
                      
                      <div className="border border-border rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-primary/40">
                        {/* Mini Tiptap Toolbar */}
                        <MiniMenuBar editor={editor} />
                        
                        {/* Editor content */}
                        <EditorContent editor={editor} />
                      </div>

                      <Button 
                        type="submit" 
                        size="sm" 
                        disabled={savingAnnotation || !editor?.getText().trim()}
                        className="w-full font-bold mt-1"
                      >
                        {savingAnnotation ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : "Submit Annotation"}
                      </Button>
                    </form>
                  ) : (
                    <div className="p-4 bg-muted/30 border border-border rounded-xl text-center space-y-2">
                      <p className="text-xs font-bold text-muted-foreground">Want to annotate this line?</p>
                      <p className="text-[10px] text-muted-foreground leading-relaxed">Login to add your deconstruction and unlock organic contributions.</p>
                    </div>
                  )}

                  {/* List of Annotations */}
                  <div className="space-y-4 max-h-[350px] overflow-y-auto pr-1">
                    {loadingAnnotations ? (
                      <div className="py-8 flex justify-center">
                        <Loader2 className="h-6 w-6 animate-spin text-primary" />
                      </div>
                    ) : annotations.length === 0 ? (
                      <div className="py-12 text-center text-xs text-muted-foreground space-y-1">
                        <CornerDownRight className="h-5 w-5 text-muted-foreground/30 mx-auto mb-1" />
                        <p className="font-bold">No annotations yet</p>
                        <p className="text-[10px] opacity-70">Be the first to explain what Emiway meant in this bar!</p>
                      </div>
                    ) : (
                      annotations.map((ann) => (
                        <div 
                          key={ann.$id}
                          className="p-4 bg-muted/40 border border-border rounded-xl space-y-3"
                        >
                          {/* Header */}
                          <div className="flex items-center justify-between text-[10px] text-muted-foreground border-b border-border/50 pb-2">
                            <div className="flex items-center gap-1.5 font-bold text-foreground">
                              <User className="h-3.5 w-3.5 text-primary" /> @{ann.username}
                            </div>
                            <span className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" /> {new Date(ann.created_at).toLocaleDateString()}
                            </span>
                          </div>

                          {/* Annotation Body HTML */}
                          <div 
                            className="prose prose-xs max-w-none text-xs text-foreground/90 break-words leading-relaxed"
                            dangerouslySetInnerHTML={{ __html: ann.annotation_text }}
                          />

                          {/* Upvotes */}
                          <div className="flex justify-end pt-1">
                            <button
                              onClick={() => handleUpvoteAnnotation(ann)}
                              className="flex items-center gap-1 text-[10px] font-black uppercase text-muted-foreground hover:text-red-500 transition-colors"
                            >
                              <Heart className="h-3.5 w-3.5 fill-red-500/10 text-muted-foreground hover:fill-red-500 hover:text-red-500 transition-all" />
                              <span>{ann.like_count ?? 0} Upvotes</span>
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
