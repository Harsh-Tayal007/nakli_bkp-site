import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { databases } from "@/lib/appwrite";
import { motion } from "framer-motion";
import { Input } from "@/components/ui/input";
import { Search, Filter, LayoutGrid, List as ListIcon, Shield, ChevronRight, Loader2, ImageIcon } from "lucide-react";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLLECTION_ID = import.meta.env.VITE_APPWRITE_COLLECTION_PROOFS || "proofs";

const ALL_CATEGORIES = ["All", "Achievement", "Social Media", "Charity", "Public Records"];

export function Archive() {
  const [proofs, setProofs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState("list");
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");

  useEffect(() => {
    const fetchProofs = async () => {
      try {
        setLoading(true);
        const res = await databases.listDocuments(DATABASE_ID, COLLECTION_ID);
        // Only show published proofs on the public side
        setProofs(res.documents.filter(p => p.status === "published" || !p.status));
      } catch (err) {
        console.error("Failed to fetch proofs:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchProofs();
  }, []);

  // Derive unique tag categories from the actual data
  const dbCategories = Array.from(
    new Set(proofs.flatMap(p => (Array.isArray(p.tags) ? p.tags : [])))
  );
  const categories = ["All", ...dbCategories.slice(0, 6)];

  const filtered = proofs.filter(proof => {
    const matchSearch =
      !search ||
      proof.title?.toLowerCase().includes(search.toLowerCase()) ||
      proof.description?.toLowerCase().includes(search.toLowerCase()) ||
      (Array.isArray(proof.tags) && proof.tags.some(t => t.toLowerCase().includes(search.toLowerCase())));

    const matchCat =
      activeCategory === "All" ||
      (Array.isArray(proof.tags) && proof.tags.some(t =>
        t.toLowerCase() === activeCategory.toLowerCase()
      ));

    return matchSearch && matchCat;
  });

  return (
    <div className="container mx-auto px-6 py-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
        <div>
          <h1 className="text-4xl md:text-5xl font-black font-heading mb-4">The Archive</h1>
          <p className="text-xl text-muted-foreground max-w-2xl">
            Browse through our verified collection of community milestones, achievements, and facts.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="bg-card border border-border p-1 rounded-lg flex">
            <button
              onClick={() => setViewMode("grid")}
              className={`p-2 rounded-md transition-colors ${viewMode === "grid" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}
            >
              <LayoutGrid className="h-5 w-5" />
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`p-2 rounded-md transition-colors ${viewMode === "list" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}
            >
              <ListIcon className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="flex flex-col md:flex-row gap-4 mb-8">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-12 h-14 text-lg bg-card border-border rounded-xl shadow-sm"
            placeholder="Search proofs, events, or keywords..."
          />
        </div>
      </div>

      {/* Category Filters */}
      <div className="flex gap-3 overflow-x-auto pb-4 mb-8 scrollbar-hide">
        {categories.map(cat => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`whitespace-nowrap px-6 py-2 rounded-full border text-sm font-medium transition-colors ${
              activeCategory === cat
                ? "bg-primary text-primary-foreground border-primary"
                : "border-border bg-card hover:border-primary hover:text-primary"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Loading */}
      {loading ? (
        <div className="flex justify-center items-center py-24">
          <Loader2 className="h-8 w-8 text-primary animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-24 text-center space-y-4">
          <Filter className="h-12 w-12 text-muted-foreground/30 mx-auto" />
          <p className="text-muted-foreground text-lg">
            {proofs.length === 0
              ? "No proofs published yet. Check back soon!"
              : "No proofs match your search or filters."}
          </p>
        </div>
      ) : (
        <div className={viewMode === "grid"
          ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8"
          : "flex flex-col gap-4"
        }>
          {filtered.map((proof, i) => {
            const thumb = Array.isArray(proof.image_urls) && proof.image_urls.length > 0
              ? proof.image_urls[0]
              : null;
            const primaryTag = Array.isArray(proof.tags) && proof.tags.length > 0
              ? proof.tags[0]
              : null;
            const createdDate = proof.created_at
              ? new Date(proof.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
              : null;

            return (
              <motion.div
                key={proof.$id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <Link
                  to={`/archive/${proof.$id}`}
                  className={`group rounded-2xl border border-border bg-card overflow-hidden hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 transition-all flex ${
                    viewMode === "list" ? "flex-row items-center h-32" : "flex-col h-full"
                  }`}
                >
                  {/* Thumbnail */}
                  <div className={`${viewMode === "list" ? "w-40 h-full" : "h-48 w-full"} bg-muted relative overflow-hidden flex-shrink-0`}>
                    {thumb ? (
                      <img src={thumb} alt={proof.title} className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-500" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-muted">
                        <ImageIcon className="h-8 w-8 text-muted-foreground/40" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-background/70 to-transparent z-10" />
                    {primaryTag && (
                      <div className="absolute bottom-3 left-3 z-20">
                        <span className="px-3 py-1 bg-primary text-primary-foreground text-xs font-bold uppercase tracking-wider rounded-full">
                          {primaryTag}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Content */}
                  <div className={`p-5 flex-1 flex flex-col ${viewMode === "list" ? "justify-center" : "justify-between"}`}>
                    <div>
                      <h3 className="text-lg font-bold mb-1.5 group-hover:text-primary transition-colors line-clamp-2">{proof.title}</h3>
                      {proof.description && viewMode === "list" && (
                        <p className="text-sm text-muted-foreground line-clamp-1">{proof.description}</p>
                      )}
                      {createdDate && (
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-2">
                          <Shield className="h-3.5 w-3.5 text-primary" />
                          Verified on {createdDate}
                        </div>
                      )}
                    </div>
                    {viewMode === "list" && (
                      <div className="ml-auto">
                        <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                      </div>
                    )}
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
