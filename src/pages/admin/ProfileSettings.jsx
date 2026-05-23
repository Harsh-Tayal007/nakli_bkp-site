import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useAuthStore } from "@/store/useAuthStore";
import { databases, ID } from "@/lib/appwrite";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Loader2, Image as ImageIcon, Camera, Share2, Check,
  AlertTriangle, Upload, Award, ShieldAlert, Sparkles, Clock,
  X
} from "lucide-react";
import { Permission, Role, Query } from "appwrite";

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
      <path d="M107.7,8.07A105.15,105.15,0,0,0,77.26,0a77.19,77.19,0,0,0-3.3,6.83A96.67,96.67,0,0,0,53.22,6.83,77.19,77.19,0,0,0,49.88,0,105.15,105.15,0,0,0,19.44,8.07C3.66,31.58-1.95,54.65,1,77.53a107.84,107.84,0,0,0,32,16.15,86.39,86.39,0,0,0,6.85-11.11,68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.65-2a75.58,75.58,0,0,0,71,0c.85.68,1.74,1.36,2.65,2a68.28,68.28,0,0,1-10.85,5.18,86.78,86.78,0,0,0,6.85,11.11,107.84,107.84,0,0,0,32-16.15C129.66,48.24,123.63,25.41,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53S36.18,40.36,42.45,40.36,53.83,46,53.83,53,48.72,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.24,60,73.24,53S78.41,40.36,84.69,40.36,96.07,46,96.07,53,91,65.69,84.69,65.69Z" />
    </svg>
  );
}

function RedditIcon(props) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className={props.className}>
      <path d="M17.16,8.74a2.21,2.21,0,0,0-3.66-1.57,11.89,11.89,0,0,0-5.18-1.63l1.1-3.46,3,1a1.64,1.64,0,1,0,1.63-1.63,1.62,0,0,0-1.55,1.15l-3.26-1.07a.4.4,0,0,0-.49.25L7.49,6.07A11.9,11.9,0,0,0,2.5,7.17,2.21,2.21,0,0,0,1,10.74c0,.08,0,.16,0,.24a4.91,4.91,0,0,0,2.15,3.9c-.06.27-.1.55-.1.83C3,18.06,6.15,20,10,20s7-1.94,7-4.29c0-.28,0-.56-.1-.83A4.91,4.91,0,0,0,19,11c0-.08,0-.16,0-.24A2.22,2.22,0,0,0,17.16,8.74ZM6.67,11.39A1.33,1.33,0,1,1,8,12.72,1.33,1.33,0,0,1,6.67,11.39Zm7.19,3.78c-1.12,1.12-3.23,1.21-3.86,1.21s-2.74-.09-3.86-1.21a.34.34,0,1,1,.48-.48c.91.91,2.69,1,3.38,1s2.47-.09,3.38-1a.34.34,0,1,1,.48.48Zm-.52-2.45A1.33,1.33,0,1,1,14.67,11.39,1.33,1.33,0,0,1,13.34,12.72Z" />
    </svg>
  );
}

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

const DATABASE_ID = "nakli_bkp_db";
const COLLECTION_ID = "users";
const CONCERT_COLL = "concert_proofs";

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

  // Concert proofs states
  const [showName, setShowName] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [proofPreview, setProofPreview] = useState("");
  const [uploadingProof, setUploadingProof] = useState(false);
  const [savingProof, setSavingProof] = useState(false);
  const [proofsHistory, setProofsHistory] = useState([]);

  // Cropper modal states
  const [showCropModal, setShowCropModal] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState("");
  const [cropFileType, setCropFileType] = useState("image/jpeg");
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [croppingAndUploading, setCroppingAndUploading] = useState(false);
  const [touchStartDist, setTouchStartDist] = useState(0);
  const [touchStartZoom, setTouchStartZoom] = useState(1);
  const viewportRef = useRef(null);

  useEffect(() => {
    if (!user) return;

    const fetchOrCreateProfile = async () => {
      try {
        setLoading(true);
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
          const defaultUsername = user.name.toLowerCase().replace(/[^a-z0-9]/g, "") + Math.floor(Math.random() * 1000);
          try {
            const listAll = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [Query.limit(1)]);
            const isFirstUser = listAll.total === 0;

            const newDoc = await databases.createDocument(
              DATABASE_ID,
              COLLECTION_ID,
              user.$id,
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

  // Fetch submitted concert proofs
  useEffect(() => {
    if (!user) return;
    const fetchProofs = async () => {
      try {
        const res = await databases.listDocuments(DATABASE_ID, CONCERT_COLL, [
          Query.equal("user_id", user.$id),
          Query.orderDesc("created_at"),
          Query.limit(20)
        ]);
        setProofsHistory(res.documents);
      } catch (err) {
        console.error("Failed to load proofs history:", err);
      }
    };
    fetchProofs();
  }, [user]);

  const handleAvatarUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setCropFileType(file.type || "image/jpeg");

    const reader = new FileReader();
    reader.onload = () => {
      setCropImageSrc(reader.result);
      setZoom(1);
      setPosition({ x: 0, y: 0 });
      setShowCropModal(true);
    };
    reader.readAsDataURL(file);
  };

  const handleMouseDown = (e) => {
    e.preventDefault();
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleTouchStart = (e) => {
    if (e.touches.length === 1) {
      setIsDragging(true);
      setDragStart({
        x: e.touches[0].clientX - position.x,
        y: e.touches[0].clientY - position.y
      });
      setTouchStartDist(0);
    } else if (e.touches.length === 2) {
      setIsDragging(false); // Stop dragging when zooming
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      setTouchStartDist(dist);
      setTouchStartZoom(zoom);
    }
  };

  const handleTouchMove = (e) => {
    if (e.touches.length === 1 && isDragging) {
      setPosition({
        x: e.touches[0].clientX - dragStart.x,
        y: e.touches[0].clientY - dragStart.y
      });
    } else if (e.touches.length === 2 && touchStartDist > 0) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const factor = dist / touchStartDist;
      setZoom(Math.min(Math.max(touchStartZoom * factor, 1), 3));
    }
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
    setTouchStartDist(0);
  };

  // Bind non-passive wheel event to viewport ref to allow mouse scroll zoom without page scrolling
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const onWheel = (e) => {
      e.preventDefault();
      const zoomIntensity = 0.05;
      const delta = e.deltaY < 0 ? 1 : -1;
      setZoom((prev) => Math.min(Math.max(prev + delta * zoomIntensity, 1), 3));
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
    };
  }, [showCropModal]);

  const handleCropAndSave = async () => {
    if (!cropImageSrc) return;

    const workerUrl = import.meta.env.VITE_WORKER_UPLOAD_URL;
    if (!workerUrl) {
      setMessage({ type: "error", text: "Cloudflare Worker upload URL is missing in .env" });
      setShowCropModal(false);
      return;
    }

    setCroppingAndUploading(true);
    setMessage({ type: "", text: "" });

    try {
      // 1. Load image in memory
      const img = new Image();
      img.src = cropImageSrc;
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error("Failed to load image for cropping"));
      });

      // 2. Calculate displayed size inside container
      const containerSize = 300;
      const naturalWidth = img.naturalWidth;
      const naturalHeight = img.naturalHeight;
      let dispWidth, dispHeight;
      if (naturalWidth > naturalHeight) {
        dispWidth = containerSize;
        dispHeight = containerSize * (naturalHeight / naturalWidth);
      } else {
        dispHeight = containerSize;
        dispWidth = containerSize * (naturalWidth / naturalHeight);
      }

      // 3. Render cropped area on canvas
      const canvasSize = 256;
      const canvas = document.createElement("canvas");
      canvas.width = canvasSize;
      canvas.height = canvasSize;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not get 2D canvas context");

      // Draw background
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, canvasSize, canvasSize);

      // Translate origin to center
      ctx.translate(canvasSize / 2, canvasSize / 2);

      // Conversion factor: crop circle is 192px in container, 256px on canvas
      const scaleFactor = canvasSize / 192;

      ctx.translate(position.x * scaleFactor, position.y * scaleFactor);
      ctx.scale(zoom * scaleFactor, zoom * scaleFactor);

      // Draw image
      ctx.drawImage(img, -dispWidth / 2, -dispHeight / 2, dispWidth, dispHeight);

      // 4. Export to blob
      const blob = await new Promise((resolve) => {
        canvas.toBlob((b) => resolve(b), cropFileType, 0.95);
      });

      if (!blob) throw new Error("Failed to crop image");

      const croppedFile = new File([blob], "avatar.jpg", { type: cropFileType });
      const formData = new FormData();
      formData.append("file", croppedFile);

      setUploading(true);

      const response = await fetch(workerUrl, {
        method: "POST",
        body: formData,
      });
      const data = await response.json();
      if (data.secure_url) {
        const oldAvatarUrl = avatarUrl;
        
        // Immediately persist to Appwrite database
        await databases.updateDocument(DATABASE_ID, COLLECTION_ID, user.$id, {
          avatar_url: data.secure_url
        });

        // Immediately sync local and global states
        setAvatarUrl(data.secure_url);
        const updatedDoc = {
          ...profile,
          avatar_url: data.secure_url
        };
        setProfile(updatedDoc);
        setGlobalProfile(updatedDoc);

        setMessage({ type: "success", text: "Avatar updated successfully!" });
        setShowCropModal(false);

        // Clean up the old profile picture from Cloudinary
        if (oldAvatarUrl) {
          const oldPublicId = getPublicIdFromUrl(oldAvatarUrl);
          if (oldPublicId) {
            await deleteFromCloudinary(oldPublicId);
          }
        }
      } else {
        throw new Error("Upload response missing secure_url");
      }
    } catch (err) {
      console.error("Cropping/upload failed:", err);
      setMessage({ type: "error", text: err.message || "Failed to crop or upload image." });
    } finally {
      setCroppingAndUploading(false);
      setUploading(false);
    }
  };

  const handleProofUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const workerUrl = import.meta.env.VITE_WORKER_UPLOAD_URL;
    if (!workerUrl) {
      setMessage({ type: "error", text: "Cloudflare Worker upload URL is missing in .env" });
      return;
    }

    setUploadingProof(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch(workerUrl, {
        method: "POST",
        body: formData,
      });
      const data = await response.json();
      if (data.secure_url) {
        setProofUrl(data.secure_url);
        setProofPreview(data.secure_url);
      }
    } catch (err) {
      console.error("Proof upload failed:", err);
    } finally {
      setUploadingProof(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!user || !profile) return;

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

  const handleSaveProofSubmit = async (e) => {
    e.preventDefault();
    if (!showName.trim()) return;
    if (!proofUrl) return;

    setSavingProof(true);
    try {
      const newDoc = await databases.createDocument(DATABASE_ID, CONCERT_PROOFS_COLL_ID(), ID.unique(), {
        user_id: user.$id,
        username: profile?.username || user.name,
        ticket_image_url: proofUrl,
        show_name: showName.trim(),
        status: "pending",
        created_at: new Date().toISOString(),
      });
      setProofsHistory(prev => [newDoc, ...prev]);
      setShowName("");
      setProofUrl("");
      setProofPreview("");
      setMessage({ type: "success", text: "Concert memory submitted for validation! Verification badge will be added once approved." });
    } catch (err) {
      console.error("Proof save failed:", err);
      setMessage({ type: "error", text: "Failed to submit concert memory." });
    } finally {
      setSavingProof(false);
    }
  };

  // Helper because APPWRITE collection name
  const CONCERT_PROOFS_COLL_ID = () => {
    return "concert_proofs";
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <Loader2 className="h-8 w-8 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-heading mb-2">Profile Settings</h1>
        <p className="text-muted-foreground">Manage your public profile information, bio, and social connections.</p>
      </div>

      {message.text && (
        <div
          className={`p-4 rounded-xl border flex items-start gap-3 ${message.type === "success"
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
              className="flex min-h-[100px] w-full rounded-md border border-border bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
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

        <Button type="submit" className="w-full font-bold" disabled={saving || uploading}>
          {saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</> : "Save Profile Settings"}
        </Button>
      </form>

      {/* ─── CONCERT BADGES VERIFICATION FORM ─── */}
      <div className="bg-card border border-border rounded-2xl p-6 md:p-8 space-y-6">
        <div className="border-b border-border pb-4">
          <h2 className="text-xl font-heading font-black flex items-center gap-2.5 text-primary">
            <Award className="h-6 w-6 text-primary animate-pulse" /> Concert Memory Badges
          </h2>
          <p className="text-muted-foreground text-xs mt-1">
            Claim certified badges on your public profile card by submitting photo evidence from Emiway Bantai live concerts.
          </p>
        </div>

        <div className="grid gap-8 md:grid-cols-2">
          {/* Submit form */}
          <form onSubmit={handleSaveProofSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="show-name">Concert / Show Name *</Label>
              <Input
                id="show-name"
                value={showName}
                onChange={(e) => setShowName(e.target.value)}
                placeholder="e.g. EB Dharavi Cypher 2025 or Bantai Live Mumbai"
                required
              />
            </div>

            <div className="space-y-2">
              <Label>Proof Image (Ticket / Live photo) *</Label>
              {proofPreview ? (
                <div className="relative rounded-xl overflow-hidden border border-border h-40 bg-muted">
                  <img src={proofPreview} alt="Concert Proof" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => { setProofUrl(""); setProofPreview(""); }}
                    className="absolute top-2 right-2 p-1 bg-black/60 rounded-full text-white hover:bg-black/80"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center h-40 border-2 border-dashed border-border rounded-xl cursor-pointer hover:border-primary/50 transition-colors">
                  <input
                    type="file"
                    className="hidden"
                    accept="image/*"
                    onChange={handleProofUpload}
                    disabled={uploadingProof}
                  />
                  {uploadingProof ? (
                    <><Loader2 className="h-6 w-6 animate-spin text-primary mb-1" /><span className="text-xs text-muted-foreground">Uploading proof...</span></>
                  ) : (
                    <><Upload className="h-7 w-7 text-muted-foreground/60 mb-1" /><span className="text-xs text-muted-foreground font-bold">Choose proof image</span></>
                  )}
                </label>
              )}
            </div>

            <Button
              type="submit"
              className="w-full font-bold"
              disabled={savingProof || uploadingProof || !proofUrl || !showName.trim()}
            >
              {savingProof ? <Loader2 className="h-4 w-4 animate-spin" /> : "Submit Concert Memory"}
            </Button>
          </form>

          {/* Submission history list */}
          <div className="space-y-4">
            <h3 className="text-xs font-black text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <Clock className="h-4 w-4" /> Submission History
            </h3>

            {proofsHistory.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-border rounded-xl text-xs text-muted-foreground">
                No memories submitted yet. Go ahead and submit your first concert memory proof!
              </div>
            ) : (
              <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
                {proofsHistory.map((pr) => (
                  <div key={pr.$id} className="p-3 bg-muted/40 border border-border rounded-xl flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-bold text-xs truncate" title={pr.show_name}>{pr.show_name}</p>
                      <p className="text-[10px] text-muted-foreground">{new Date(pr.created_at).toLocaleDateString()}</p>
                    </div>

                    <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border shrink-0 ${pr.status === "pending"
                      ? "bg-amber-500/10 border-amber-500/30 text-amber-500 animate-pulse"
                      : pr.status === "approved"
                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-500"
                        : "bg-red-500/10 border-red-500/30 text-red-500"
                      }`}>
                      {pr.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Profile Picture Crop Modal */}
      {showCropModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border p-6 rounded-3xl max-w-sm w-full space-y-6 shadow-2xl relative overflow-hidden select-none">
            <div className="text-center space-y-1.5">
              <h3 className="text-lg font-heading font-black tracking-tight">Crop Profile Picture</h3>
              <p className="text-muted-foreground text-xs leading-relaxed">
                Drag to reposition • Pinch or scroll to zoom
              </p>
            </div>

            {/* Viewport Box */}
            <div 
              ref={viewportRef}
              className="relative w-[300px] h-[300px] mx-auto bg-black/40 border border-border rounded-2xl overflow-hidden cursor-move flex items-center justify-center"
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
            >
              {/* Image */}
              <img
                src={cropImageSrc}
                alt="Crop preview"
                className="pointer-events-none select-none max-w-full max-h-full object-contain"
                style={{
                  transform: `translate(${position.x}px, ${position.y}px) scale(${zoom})`,
                  transformOrigin: "center center",
                  transition: isDragging ? "none" : "transform 0.15s ease-out",
                }}
              />
              
              {/* circular mask spotlight */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden">
                <div className="w-[192px] h-[192px] rounded-full border-2 border-dashed border-primary shadow-[0_0_0_9999px_rgba(0,0,0,0.5)]" />
              </div>
            </div>

            {/* Action buttons */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <Button 
                variant="outline"
                onClick={() => setShowCropModal(false)}
                disabled={croppingAndUploading}
                className="w-full font-bold border-border text-xs h-9.5 rounded-xl"
              >
                Cancel
              </Button>
              <Button 
                onClick={handleCropAndSave}
                disabled={croppingAndUploading}
                className="w-full font-bold bg-primary hover:bg-primary/95 text-primary-foreground text-xs h-9.5 rounded-xl flex items-center justify-center gap-1.5"
              >
                {croppingAndUploading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <span>Crop & Apply</span>
                )}
              </Button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
