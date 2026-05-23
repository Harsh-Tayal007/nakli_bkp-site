import { useState, useEffect } from "react";
import { databases } from "@/lib/appwrite";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { motion } from "framer-motion";
import { Save, Loader2, Image as ImageIcon, Camera, AlertCircle, CheckCircle2 } from "lucide-react";
import { clearCache } from "@/lib/queryCache";

const DATABASE_ID = "nakli_bkp_db";
const COLLECTION_ID = "artist_profile";
const DOC_ID = "emiway_bantai";

export function ArtistHubEditor() {
  const [name, setName] = useState("Emiway Bantai");
  const [description, setDescription] = useState("Independent Hip-Hop Artist from India.");
  const [birthDate, setBirthDate] = useState("1995-11-13");
  const [avatarUrl, setAvatarUrl] = useState("");
  
  // Streaming URLs
  const [spotify, setSpotify] = useState("");
  const [youtube, setYoutube] = useState("");
  const [appleMusic, setAppleMusic] = useState("");
  const [jioSaavn, setJioSaavn] = useState("");

  // Official Socials
  const [instagram, setInstagram] = useState("");
  const [twitter, setTwitter] = useState("");

  // Config Flags
  const [showUpcomingShows, setShowUpcomingShows] = useState(false);
  const [carouselAutoPlay, setCarouselAutoPlay] = useState(true);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [syncingMerch, setSyncingMerch] = useState(false);
  const [syncingReleases, setSyncingReleases] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  useEffect(() => {
    const fetchArtistData = async () => {
      try {
        setLoading(true);
        const doc = await databases.getDocument(DATABASE_ID, COLLECTION_ID, DOC_ID);
        setName(doc.name || "");
        setDescription(doc.description || "");
        setBirthDate(doc.birth_date ? doc.birth_date.split("T")[0] : "");
        setAvatarUrl(doc.avatar_url || "");
        setShowUpcomingShows(doc.show_upcoming_shows === true);
        // Appwrite may return null for newly-added boolean attrs on old docs;
        // treat null/undefined as true (default on), only explicit false = off
        const rawAutoPlay = doc.carousel_autoplay;
        console.log("[ArtistHubEditor] carousel_autoplay from Appwrite:", rawAutoPlay, typeof rawAutoPlay);
        setCarouselAutoPlay(rawAutoPlay === false ? false : true);

        // Parse streaming links
        if (doc.streaming_links) {
          try {
            const streams = JSON.parse(doc.streaming_links);
            setSpotify(streams.spotify || "");
            setYoutube(streams.youtube || "");
            setAppleMusic(streams.apple_music || "");
            setJioSaavn(streams.jio_saavn || "");
          } catch (e) {
            console.error("Failed to parse streaming links", e);
          }
        }

        // Parse social links
        if (doc.social_links) {
          try {
            const socials = JSON.parse(doc.social_links);
            setInstagram(socials.instagram || "");
            setTwitter(socials.twitter || "");
          } catch (e) {
            console.error("Failed to parse social links", e);
          }
        }
      } catch (error) {
        if (error.code === 404) {
          // Document does not exist, we'll create it on the first save.
          console.log("Artist profile document 'emiway_bantai' not found. Will create on save.");
        } else {
          console.error("Failed to load artist data:", error);
          setMessage({ type: "error", text: "Failed to load artist profile." });
        }
      } finally {
        setLoading(false);
      }
    };

    fetchArtistData();
  }, []);

  const handleAvatarUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const workerUrl = import.meta.env.VITE_WORKER_UPLOAD_URL;
    if (!workerUrl) {
      setMessage({ type: "error", text: "Cloudflare Worker upload URL is missing in .env" });
      return;
    }

    setUploading(true);
    setMessage({ type: "", text: "" });

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch(workerUrl, {
        method: "POST",
        body: formData,
      });
      const data = await response.json();
      if (data.secure_url) {
        setAvatarUrl(data.secure_url);
        setMessage({ type: "success", text: "Profile image uploaded! Click Save to publish." });
      } else {
        throw new Error("Upload failed");
      }
    } catch (err) {
      console.error("Avatar upload failed:", err);
      setMessage({ type: "error", text: "Failed to upload image to Cloudinary." });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage({ type: "", text: "" });

    const streaming_links = JSON.stringify({
      spotify: spotify.trim(),
      youtube: youtube.trim(),
      apple_music: appleMusic.trim(),
      jio_saavn: jioSaavn.trim(),
    });

    const social_links = JSON.stringify({
      instagram: instagram.trim(),
      twitter: twitter.trim(),
    });

    const data = {
      name: name.trim(),
      description: description.trim(),
      birth_date: birthDate ? new Date(birthDate).toISOString() : null,
      avatar_url: avatarUrl,
      streaming_links,
      social_links,
      show_upcoming_shows: Boolean(showUpcomingShows),
      carousel_autoplay: Boolean(carouselAutoPlay),
    };
    console.log("[ArtistHubEditor] Saving carousel_autoplay:", Boolean(carouselAutoPlay));

    try {
      try {
        // Try updating first
        await databases.updateDocument(DATABASE_ID, COLLECTION_ID, DOC_ID, data);
      } catch (err) {
        if (err.code === 404) {
          // Create if not found
          await databases.createDocument(DATABASE_ID, COLLECTION_ID, DOC_ID, data);
        } else {
          throw err;
        }
      }
      setMessage({ type: "success", text: "Artist Hub configuration updated successfully!" });
      clearCache("hub"); // bust public Artist Hub cache
    } catch (error) {
      console.error("Failed to save artist config:", error);
      setMessage({ type: "error", text: error.message || "Failed to save configuration." });
    } finally {
      setSaving(false);
    }
  };

  const handleSyncMerch = async () => {
    const workerUrl = import.meta.env.VITE_WORKER_MERCH_URL;
    if (!workerUrl) {
      setMessage({ type: "error", text: "Merch Worker URL (VITE_WORKER_MERCH_URL) is missing in .env" });
      return;
    }

    setSyncingMerch(true);
    setMessage({ type: "", text: "" });

    try {
      const response = await fetch(workerUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" }
      });
      const data = await response.json();
      
      if (data.success) {
        setMessage({ type: "success", text: `Merch Sync Complete! Saved ${data.total_saved} items to database.` });
        clearCache("hub"); // bust hub cache — merch data changed
      } else {
        throw new Error(data.error || "Unknown error during sync");
      }
    } catch (err) {
      console.error("Merch sync failed:", err);
      setMessage({ type: "error", text: "Failed to trigger merch sync worker. Check console for details." });
    } finally {
      setSyncingMerch(false);
    }
  };

  const handleSyncReleases = async () => {
    const workerUrl = import.meta.env.VITE_WORKER_RELEASES_URL;
    if (!workerUrl) {
      setMessage({ type: "error", text: "Releases Worker URL (VITE_WORKER_RELEASES_URL) is missing in .env" });
      return;
    }

    setSyncingReleases(true);
    setMessage({ type: "", text: "" });

    try {
      const response = await fetch(workerUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" }
      });
      const data = await response.json();
      
      if (data.success) {
        setMessage({ type: "success", text: `Releases Sync Complete! Saved ${data.total_saved} releases to database.` });
        clearCache("hub"); // bust hub cache — releases data changed
      } else {
        throw new Error(data.error || "Unknown error during sync");
      }
    } catch (err) {
      console.error("Releases sync failed:", err);
      setMessage({ type: "error", text: "Failed to trigger releases sync worker. Check console for details." });
    } finally {
      setSyncingReleases(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <Loader2 className="h-8 w-8 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-heading mb-2">Artist Hub Editor</h1>
        <p className="text-muted-foreground">Manage Emiway Bantai's public details, streaming channels, and socials dynamically.</p>
      </div>

      {message.text && (
        <div
          className={`p-4 rounded-xl border flex items-center gap-2 ${
            message.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
              : "bg-red-500/10 border-red-500/30 text-red-400"
          }`}
        >
          {message.type === "success" ? <CheckCircle2 className="h-5 w-5 shrink-0" /> : <AlertCircle className="h-5 w-5 shrink-0" />}
          <p className="text-sm font-medium">{message.text}</p>
        </div>
      )}

      <motion.form 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        onSubmit={handleSave} 
        className="bg-card p-6 md:p-8 rounded-2xl border border-border shadow-md space-y-6"
      >
        {/* Banner/Avatar Uploader */}
        <div className="flex flex-col sm:flex-row items-center gap-6 pb-6 border-b border-border">
          <div className="relative group">
            <div className="w-28 h-28 rounded-2xl overflow-hidden border-2 border-primary/20 bg-muted flex items-center justify-center">
              {avatarUrl ? (
                <img src={avatarUrl} alt="Emiway Banner" className="w-full h-full object-cover" />
              ) : (
                <ImageIcon className="h-10 w-10 text-muted-foreground" />
              )}
            </div>
            <label className="absolute inset-0 bg-black/60 rounded-2xl flex items-center justify-center opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity">
              <input
                type="file"
                className="hidden"
                accept="image/*"
                onChange={handleAvatarUpload}
                disabled={uploading}
              />
              <Camera className="h-6 w-6 text-white" />
            </label>
          </div>
          <div className="text-center sm:text-left space-y-1">
            <h3 className="font-heading text-lg">Artist Profile Cover Image</h3>
            <p className="text-xs text-muted-foreground max-w-xs">
              Upload a banner or cover photo. Powered by Cloudinary secure worker.
            </p>
            {uploading && (
              <span className="inline-flex items-center text-xs text-primary font-medium animate-pulse gap-1 pt-1">
                <Loader2 className="h-3 w-3 animate-spin" /> Uploading image...
              </span>
            )}
          </div>
        </div>

        {/* Basic Info */}
        <div className="space-y-4">
          <h2 className="text-xl font-heading text-primary border-b border-border pb-2">Basic Info</h2>
          
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Artist Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label>Birth Date</Label>
              <Input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Bio / Description</Label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="flex min-h-[100px] w-full rounded-md border border-border bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              placeholder="Write biography..."
              required
            />
          </div>
        </div>

        {/* Streaming */}
        <div className="space-y-4 pt-4 border-t border-border">
          <h2 className="text-xl font-heading text-primary border-b border-border pb-2">Streaming Platforms</h2>
          
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Spotify URL</Label>
              <Input value={spotify} onChange={(e) => setSpotify(e.target.value)} type="url" placeholder="https://open.spotify.com/artist/..." />
            </div>

            <div className="space-y-2">
              <Label>YouTube Channel URL</Label>
              <Input value={youtube} onChange={(e) => setYoutube(e.target.value)} type="url" placeholder="https://youtube.com/..." />
            </div>

            <div className="space-y-2">
              <Label>Apple Music URL</Label>
              <Input value={appleMusic} onChange={(e) => setAppleMusic(e.target.value)} type="url" placeholder="https://music.apple.com/..." />
            </div>

            <div className="space-y-2">
              <Label>JioSaavn URL</Label>
              <Input value={jioSaavn} onChange={(e) => setJioSaavn(e.target.value)} type="url" placeholder="https://jiosaavn.com/..." />
            </div>
          </div>
        </div>

        {/* Official Social Links */}
        <div className="space-y-4 pt-4 border-t border-border">
          <h2 className="text-xl font-heading text-primary border-b border-border pb-2">Official Socials</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Official Instagram Link</Label>
              <Input value={instagram} onChange={(e) => setInstagram(e.target.value)} type="url" placeholder="https://instagram.com/..." />
            </div>
            <div className="space-y-2">
              <Label>Official Twitter / X Link</Label>
              <Input value={twitter} onChange={(e) => setTwitter(e.target.value)} type="url" placeholder="https://twitter.com/..." />
            </div>
          </div>
        </div>

        {/* Visibility Config */}
        <div className="space-y-4 pt-4 border-t border-border">
          <h2 className="text-xl font-heading text-primary border-b border-border pb-2">Visibility Settings</h2>
          <div className="flex items-center justify-between p-4 border border-border rounded-lg bg-background">
            <div className="space-y-0.5">
              <Label className="text-base">Upcoming Shows Section</Label>
              <p className="text-xs text-muted-foreground">Toggle whether the Upcoming Shows carousel is visible on the Artist Hub.</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" className="sr-only peer" checked={showUpcomingShows} onChange={(e) => setShowUpcomingShows(e.target.checked)} disabled={saving} />
              <div className="w-11 h-6 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
            </label>
          </div>

          {/* Carousel Auto-Play */}
          <div className="flex items-center justify-between p-4 border border-border rounded-lg bg-background">
            <div className="space-y-0.5">
              <Label className="text-base">Carousel Auto-Play</Label>
              <p className="text-xs text-muted-foreground">When enabled, the Merch and Releases carousels will scroll automatically every few seconds.</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" className="sr-only peer" checked={carouselAutoPlay} onChange={(e) => setCarouselAutoPlay(e.target.checked)} disabled={saving} />
              <div className="w-11 h-6 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
            </label>
          </div>
        </div>

        {/* Integrations & Sync */}
        <div className="space-y-4 pt-4 border-t border-border">
          <h2 className="text-xl font-heading text-primary border-b border-border pb-2">Integrations & Sync</h2>
          
          {/* Merch Sync */}
          <div className="flex items-center justify-between p-4 border border-border rounded-lg bg-background">
            <div className="space-y-1">
              <Label className="text-base">Sync / Flush Merch Data</Label>
              <p className="text-xs text-muted-foreground max-w-sm">Manually trigger the Cloudflare Worker to scrape bantai.in and update the Appwrite database instantly. Useful if you don't want to wait for the next cron job.</p>
            </div>
            <Button 
              type="button" 
              variant="outline" 
              onClick={handleSyncMerch} 
              disabled={syncingMerch || saving}
              className="border-primary/50 text-primary hover:bg-primary hover:text-primary-foreground"
            >
              {syncingMerch ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Syncing...</>
              ) : (
                "Trigger Sync"
              )}
            </Button>
          </div>

          {/* Releases Sync */}
          <div className="flex items-center justify-between p-4 border border-border rounded-lg bg-background">
            <div className="space-y-1">
              <Label className="text-base">Sync / Flush Spotify Releases</Label>
              <p className="text-xs text-muted-foreground max-w-sm">Manually trigger the Cloudflare Worker to fetch Emiway Bantai's latest albums & singles from Spotify Web API and sync them to Appwrite.</p>
            </div>
            <Button 
              type="button" 
              variant="outline" 
              onClick={handleSyncReleases} 
              disabled={syncingReleases || saving}
              className="border-primary/50 text-primary hover:bg-primary hover:text-primary-foreground"
            >
              {syncingReleases ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Syncing...</>
              ) : (
                "Trigger Sync"
              )}
            </Button>
          </div>
        </div>

        <Button type="submit" className="w-full" disabled={saving || uploading}>
          {saving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving Configuration...
            </>
          ) : (
            <><Save className="mr-2 h-4 w-4" /> Save Configuration</>
          )}
        </Button>
      </motion.form>
    </div>
  );
}
