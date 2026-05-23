import { useState, useEffect } from "react";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Trash2, Link as LinkIcon, Loader2, ArrowUp, ArrowDown, ExternalLink } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { clearCache } from "@/lib/queryCache";

const DATABASE_ID = "nakli_bkp_db";
const COLLECTION_ID = "community_links";

export function CommunityLinks() {
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  // Form States
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [category, setCategory] = useState("fan_community");
  const [platform, setPlatform] = useState("web");
  const [description, setDescription] = useState("");
  const [order, setOrder] = useState(1);

  const fetchLinks = async () => {
    try {
      setLoading(true);
      const res = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [
        Query.orderAsc("order"),
      ]);
      setLinks(res.documents);
    } catch (err) {
      console.error("Failed to load community links:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchLinks();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !url.trim()) return;

    setSaving(true);
    try {
      const data = {
        title: title.trim(),
        url: url.trim(),
        category,
        platform,
        description: description.trim(),
        order: parseInt(order) || 1,
      };

      const newDoc = await databases.createDocument(DATABASE_ID, COLLECTION_ID, "unique()", data);
      setLinks([...links, newDoc].sort((a, b) => a.order - b.order));
      clearCache("hub"); // bust public Artist Hub cache
      
      // Reset Form
      setIsCreating(false);
      setTitle("");
      setUrl("");
      setDescription("");
      setPlatform("web");
      setOrder(links.length + 2);
    } catch (err) {
      console.error("Failed to add link:", err);
      alert(err.message || "Failed to add community link.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (docId) => {
    if (!confirm("Are you sure you want to delete this community link?")) return;
    try {
      await databases.deleteDocument(DATABASE_ID, COLLECTION_ID, docId);
      setLinks(links.filter((l) => l.$id !== docId));
      clearCache("hub"); // bust public Artist Hub cache
    } catch (err) {
      console.error("Failed to delete link:", err);
      alert("Failed to delete link.");
    }
  };

  const handleMove = async (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= links.length) return;

    const listCopy = [...links];
    // Swap order values in DB
    const itemA = listCopy[index];
    const itemB = listCopy[targetIndex];

    try {
      // Optimistic state swap
      const tempOrder = itemA.order;
      itemA.order = itemB.order;
      itemB.order = tempOrder;
      
      listCopy[index] = itemB;
      listCopy[targetIndex] = itemA;
      setLinks(listCopy.sort((a, b) => a.order - b.order));

      // Persist in DB
      await databases.updateDocument(DATABASE_ID, COLLECTION_ID, itemA.$id, { order: itemA.order });
      await databases.updateDocument(DATABASE_ID, COLLECTION_ID, itemB.$id, { order: itemB.order });
    } catch (err) {
      console.error("Failed to reorder links:", err);
      fetchLinks(); // rollback
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-heading mb-2">Community & Team Links CRUD</h1>
          <p className="text-muted-foreground">Manage fan-page channels and development team links dynamically.</p>
        </div>
        <Button onClick={() => { setIsCreating(!isCreating); setOrder(links.length + 1); }}>
          {isCreating ? "Cancel" : <><Plus className="mr-2 h-4 w-4" /> Add Link</>}
        </Button>
      </div>

      <AnimatePresence>
        {isCreating && (
          <motion.form 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={handleSubmit} 
            className="bg-card p-6 rounded-2xl border border-border shadow-sm space-y-4 overflow-hidden"
          >
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Link Title</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g. Reddit Fan Community" />
              </div>
              <div className="space-y-2">
                <Label>URL</Label>
                <Input value={url} onChange={(e) => setUrl(e.target.value)} required type="url" placeholder="https://reddit.com/r/..." />
              </div>
              <div className="space-y-2">
                <Label>Category</Label>
                <select 
                  value={category} 
                  onChange={(e) => setCategory(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-border bg-background px-3 py-2 text-sm ring-offset-background"
                >
                  <option value="fan_community">Fan Community</option>
                  <option value="developer_team">Developer Team</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label>Platform Icon</Label>
                <select 
                  value={platform} 
                  onChange={(e) => setPlatform(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-border bg-background px-3 py-2 text-sm ring-offset-background"
                >
                  <option value="web">Webpage / Default</option>
                  <option value="discord">Discord</option>
                  <option value="reddit">Reddit</option>
                  <option value="instagram">Instagram</option>
                  <option value="twitter">Twitter / X</option>
                  <option value="github">GitHub</option>
                </select>
              </div>
              <div className="space-y-2 col-span-2">
                <Label>Description (Optional)</Label>
                <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short description of this group..." />
              </div>
              <div className="space-y-2">
                <Label>Sort Order</Label>
                <Input type="number" value={order} onChange={(e) => setOrder(e.target.value)} min={1} />
              </div>
            </div>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving Link..." : "Save Link"}
            </Button>
          </motion.form>
        )}
      </AnimatePresence>

      <div className="bg-card rounded-2xl border border-border overflow-hidden">
        {loading ? (
          <div className="flex justify-center items-center py-12">
            <Loader2 className="h-8 w-8 text-primary animate-spin" />
          </div>
        ) : links.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            No community links created yet. Click 'Add Link' to configure.
          </div>
        ) : (
          <div className="divide-y divide-border">
            {links.map((link, index) => (
              <div key={link.$id} className="p-4 flex items-center justify-between hover:bg-muted/30 transition-colors">
                <div className="flex items-center gap-4">
                  <div className="p-2.5 bg-muted rounded-xl">
                    <LinkIcon className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-lg">{link.title}</p>
                      <a href={link.url} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                    <p className="text-xs text-muted-foreground truncate max-w-sm">{link.description || "No description"}</p>
                    <div className="flex gap-2 mt-1">
                      <span className="px-2 py-0.5 bg-secondary text-secondary-foreground text-[10px] rounded font-bold uppercase">
                        {link.category.replace("_", " ")}
                      </span>
                      <span className="px-2 py-0.5 bg-primary/10 text-primary text-[10px] rounded font-bold uppercase">
                        {link.platform}
                      </span>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <div className="flex flex-col gap-1">
                    <button
                      onClick={() => handleMove(index, -1)}
                      disabled={index === 0}
                      className="p-1 rounded hover:bg-muted disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleMove(index, 1)}
                      disabled={index === links.length - 1}
                      className="p-1 rounded hover:bg-muted disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <Button variant="destructive" size="icon" onClick={() => handleDelete(link.$id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
