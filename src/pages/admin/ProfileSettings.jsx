import { useState, useEffect } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { databases } from "@/lib/appwrite";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Image as ImageIcon, Camera, Share2, Check, AlertTriangle } from "lucide-react";
import { Permission, Role, Query } from "appwrite";

// Custom SVG components for brand/social icons
function InstagramIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={props.className}>
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function TwitterIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={props.className}>
      <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
    </svg>
  );
}

function DiscordIcon(props) {
  return (
    <svg viewBox="0 0 127.14 96.36" fill="currentColor" className={props.className}>
      <path d="M107.7,8.07A105.15,105.15,0,0,0,77.26,0a77.19,77.19,0,0,0-3.3,6.83A96.67,96.67,0,0,0,53.22,6.83,77.19,77.19,0,0,0,49.88,0,105.15,105.15,0,0,0,19.44,8.07C3.66,31.58-1.95,54.65,1,77.53a107.84,107.84,0,0,0,32,16.15,86.39,86.39,0,0,0,6.85-11.11,68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.65-2a75.58,75.58,0,0,0,71,0c.85.68,1.74,1.36,2.65,2a68.28,68.28,0,0,1-10.85,5.18,86.78,86.78,0,0,0,6.85,11.11,107.84,107.84,0,0,0,32-16.15C129.66,48.24,123.63,25.41,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53S36.18,40.36,42.45,40.36,53.83,46,53.83,53,48.72,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.24,60,73.24,53S78.41,40.36,84.69,40.36,96.07,46,96.07,53,91,65.69,84.69,65.69Z"/>
    </svg>
  );
}

function RedditIcon(props) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className={props.className}>
      <path d="M17.16,8.74a2.21,2.21,0,0,0-3.66-1.57,11.89,11.89,0,0,0-5.18-1.63l1.1-3.46,3,1a1.64,1.64,0,1,0,1.63-1.63,1.62,1.62,0,0,0-1.55,1.15l-3.26-1.07a.4.4,0,0,0-.49.25L7.49,6.07A11.9,11.9,0,0,0,2.5,7.17,2.21,2.21,0,0,0,1,10.74c0,.08,0,.16,0,.24a4.91,4.91,0,0,0,2.15,3.9c-.06.27-.1.55-.1.83C3,18.06,6.15,20,10,20s7-1.94,7-4.29c0-.28,0-.56-.1-.83A4.91,4.91,0,0,0,19,11c0-.08,0-.16,0-.24A2.22,2.22,0,0,0,17.16,8.74ZM6.67,11.39A1.33,1.33,0,1,1,8,12.72,1.33,1.33,0,0,1,6.67,11.39Zm7.19,3.78c-1.12,1.12-3.23,1.21-3.86,1.21s-2.74-.09-3.86-1.21a.34.34,0,1,1,.48-.48c.91.91,2.69,1,3.38,1s2.47-.09,3.38-1a.34.34,0,1,1,.48.48Zm-.52-2.45A1.33,1.33,0,1,1,14.67,11.39,1.33,1.33,0,0,1,13.34,12.72Z" />
    </svg>
  );
}

const DATABASE_ID = "nakli_bkp_db";
const COLLECTION_ID = "users";

export function ProfileSettings() {
  const { user, setProfile: setGlobalProfile } = useAuthStore();
  const [profile, setProfile] = useState(null);
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [instagram, setInstagram] = useState("");
  const [twitter, setTwitter] = useState("");
  const [discord, setDiscord] = useState("");
  const [reddit, setReddit] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  useEffect(() => {
    if (!user) return;

    const fetchOrCreateProfile = async () => {
      try {
        setLoading(true);
        // Try to fetch profile document by matching ID with user Auth ID
        const doc = await databases.getDocument(DATABASE_ID, COLLECTION_ID, user.$id);
        setProfile(doc);
        setUsername(doc.username || "");
        setBio(doc.bio || "");
        setAvatarUrl(doc.avatar_url || "");
        setInstagram(doc.instagram_link || "");
        setTwitter(doc.twitter_link || "");
        setDiscord(doc.discord_link || "");
        setReddit(doc.reddit_link || "");
      } catch (error) {
        if (error.code === 404) {
          // Profile doesn't exist, create default
          const defaultUsername = user.name.toLowerCase().replace(/[^a-z0-9]/g, "") + Math.floor(Math.random() * 1000);
          try {
            const listAll = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [Query.limit(1)]);
            const isFirstUser = listAll.total === 0;

            const newDoc = await databases.createDocument(
              DATABASE_ID,
              COLLECTION_ID,
              user.$id, // Use Auth ID as Document ID
              {
                user_id: user.$id,
                username: defaultUsername,
                bio: "",
                avatar_url: "",
                role: isFirstUser ? "super_admin" : "user",
                join_date: new Date().toISOString(),
                instagram_link: "",
                twitter_link: "",
                discord_link: "",
                reddit_link: "",
              },
              [
                Permission.read(Role.any()),
                Permission.update(Role.user(user.$id)),
                Permission.delete(Role.user(user.$id)),
              ]
            );
            setProfile(newDoc);
            setGlobalProfile(newDoc);
            setUsername(defaultUsername);
          } catch (createErr) {
            console.error("Failed to create default profile:", createErr);
            setMessage({ type: "error", text: "Failed to initialize profile. Please contact an admin." });
          }
        } else {
          console.error("Error fetching profile:", error);
          setMessage({ type: "error", text: error.message || "Failed to load profile settings." });
        }
      } finally {
        setLoading(false);
      }
    };

    fetchOrCreateProfile();
  }, [user, setGlobalProfile]);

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
        setMessage({ type: "success", text: "Avatar uploaded! Save changes to apply." });
      } else {
        throw new Error("Upload response missing secure_url");
      }
    } catch (err) {
      console.error("Avatar upload failed:", err);
      setMessage({ type: "error", text: "Failed to upload avatar image." });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!user || !profile) return;

    // Basic username validation
    if (!username.trim() || username.length < 3) {
      setMessage({ type: "error", text: "Username must be at least 3 characters." });
      return;
    }

    setSaving(true);
    setMessage({ type: "", text: "" });

    try {
      const updatedDoc = {
        ...profile,
        username: username.trim().toLowerCase().replace(/[^a-z0-9_]/g, ""),
        bio: bio.trim(),
        avatar_url: avatarUrl,
        instagram_link: instagram.trim(),
        twitter_link: twitter.trim(),
        discord_link: discord.trim(),
        reddit_link: reddit.trim(),
      };
      await databases.updateDocument(DATABASE_ID, COLLECTION_ID, user.$id, {
        username: updatedDoc.username,
        bio: updatedDoc.bio,
        avatar_url: updatedDoc.avatar_url,
        instagram_link: updatedDoc.instagram_link,
        twitter_link: updatedDoc.twitter_link,
        discord_link: updatedDoc.discord_link,
        reddit_link: updatedDoc.reddit_link,
      });
      setProfile(updatedDoc);
      setGlobalProfile(updatedDoc);
      setMessage({ type: "success", text: "Profile settings saved successfully!" });
    } catch (error) {
      console.error("Failed to save profile:", error);
      if (error.message.includes("unique")) {
        setMessage({ type: "error", text: "Username is already taken by another user." });
      } else {
        setMessage({ type: "error", text: error.message || "Failed to save profile settings." });
      }
    } finally {
      setSaving(false);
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
        <h1 className="text-3xl font-heading mb-2">Profile Settings</h1>
        <p className="text-muted-foreground">Manage your public profile information, bio, and social connections.</p>
      </div>

      {message.text && (
        <div
          className={`p-4 rounded-xl border flex items-start gap-3 ${
            message.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
              : "bg-red-500/10 border-red-500/30 text-red-400"
          }`}
        >
          {message.type === "success" ? <Check className="h-5 w-5 shrink-0" /> : <AlertTriangle className="h-5 w-5 shrink-0" />}
          <span className="text-sm font-medium">{message.text}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6 bg-card border border-border rounded-2xl p-6 md:p-8">
        {/* Avatar Upload */}
        <div className="flex flex-col sm:flex-row items-center gap-6 pb-6 border-b border-border">
          <div className="relative group">
            <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-primary/20 bg-muted flex items-center justify-center">
              {avatarUrl ? (
                <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <ImageIcon className="h-8 w-8 text-muted-foreground" />
              )}
            </div>
            <label className="absolute inset-0 bg-black/60 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity">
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
            <h3 className="font-heading text-lg">Profile Avatar</h3>
            <p className="text-xs text-muted-foreground max-w-xs">
              Upload a picture using your Cloudinary bucket. Max size 2MB.
            </p>
            {uploading && (
              <span className="inline-flex items-center text-xs text-primary font-medium animate-pulse gap-1 pt-1">
                <Loader2 className="h-3 w-3 animate-spin" /> Uploading image...
              </span>
            )}
          </div>
        </div>

        {/* User Details */}
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                placeholder="e.g. bkp_fan_01"
                required
              />
              <p className="text-xs text-muted-foreground">Only letters, numbers, and underscores.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" value={user?.email || ""} disabled className="opacity-60 cursor-not-allowed" />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="bio">Biography</Label>
            <textarea
              id="bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="flex min-h-[100px] w-full rounded-md border border-border bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              placeholder="Tell the community about yourself..."
              maxLength={500}
            />
            <p className="text-right text-xs text-muted-foreground">{bio.length}/500</p>
          </div>
        </div>

        {/* Social Links Setup */}
        <div className="space-y-4 pt-4 border-t border-border">
          <h3 className="font-heading text-lg flex items-center gap-2">
            <Share2 className="h-5 w-5 text-primary" /> Social Links
          </h3>
          <p className="text-sm text-muted-foreground">
            Provide links to your social media profiles. These will render as beautiful icons on your profile card.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="instagram" className="flex items-center gap-2 text-pink-500">
                <InstagramIcon className="h-4 w-4" /> Instagram Profile Link
              </Label>
              <Input
                id="instagram"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="https://instagram.com/yourusername"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="twitter" className="flex items-center gap-2 text-sky-400">
                <TwitterIcon className="h-4 w-4" /> Twitter / X Profile Link
              </Label>
              <Input
                id="twitter"
                value={twitter}
                onChange={(e) => setTwitter(e.target.value)}
                placeholder="https://twitter.com/yourusername"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="discord" className="flex items-center gap-2 text-indigo-400">
                <DiscordIcon className="h-4 w-4" /> Discord Link (Invite or Username)
              </Label>
              <Input
                id="discord"
                value={discord}
                onChange={(e) => setDiscord(e.target.value)}
                placeholder="https://discord.gg/invite or username"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="reddit" className="flex items-center gap-2 text-orange-500">
                <RedditIcon className="h-4 w-4" /> Reddit Profile Link
              </Label>
              <Input
                id="reddit"
                value={reddit}
                onChange={(e) => setReddit(e.target.value)}
                placeholder="https://reddit.com/user/yourusername"
              />
            </div>
          </div>
        </div>

        <Button type="submit" className="w-full" disabled={saving || uploading}>
          {saving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...
            </>
          ) : (
            "Save Changes"
          )}
        </Button>
      </form>
    </div>
  );
}
