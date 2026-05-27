import React, { useState, useRef } from "react";
import { Image, Loader2, X, Send } from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { useReplyActions } from "@/hooks/forum/useReplyActions";
import TiptapEditor from "./TiptapEditor";
import GifPicker from "./GifPicker";
import { useRepliesContext } from "./RepliesProvider";
import { useToast } from "@/context/ToastContext";

/**
 * Premium Obsidian-styled compact inline reply composer for desktop threaded comments
 * @param {object} param0
 * @param {string} param0.parentReplyId - Parent comment ID we are replying to
 * @param {string} param0.threadAuthor - OP userId
 * @param {function} param0.onCancel - Callback to close composer
 * @param {function} [param0.onSuccess] - Optional success callback
 * @returns {React.ReactElement}
 */
export function DesktopReplyBox({ parentReplyId, threadAuthor, onCancel, onSuccess = null }) {
  const { user, profile } = useAuthStore();
  const { setData } = useRepliesContext();
  const { showError } = useToast();

  const threadId = window.location.pathname.split("/").pop();
  const { submitting, submitReply } = useReplyActions(threadId, null);

  const [content, setContent] = useState("");
  const [gifUrl, setGifUrl] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imageUrl, setImageUrl] = useState("");
  const [gifPickerOpen, setGifPickerOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  const fileInputRef = useRef(null);

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      showError("Image is too large. Maximum size allowed is 5MB.");
      return;
    }

    const allowed = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    if (!allowed.includes(file.type)) {
      showError("Only JPG, PNG, GIF, and WEBP image formats are supported.");
      return;
    }

    setImageFile(file);
    setImageUrl(URL.createObjectURL(file));
    setGifUrl("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeSelectedImage = () => {
    if (imageUrl.startsWith("blob:")) {
      URL.revokeObjectURL(imageUrl);
    }
    setImageFile(null);
    setImageUrl("");
  };

  const removeSelectedGif = () => {
    setGifUrl("");
  };

  const handlePost = async () => {
    if (!user) return;

    const hasText = content.trim() !== "";
    if (!hasText && !gifUrl && !imageFile) return;

    let uploadedUrl = null;
    let uploadedPublicId = null;

    try {
      if (imageFile) {
        setUploading(true);
        const workerUrl = import.meta.env.VITE_WORKER_UPLOAD_URL;
        if (!workerUrl) throw new Error("Worker upload URL not configured.");

        const fd = new FormData();
        fd.append("file", imageFile);

        const res = await fetch(workerUrl, { method: "POST", body: fd });
        if (!res.ok) throw new Error(`Upload failed: ${res.status}`);

        const data = await res.json();
        if (!data.secure_url) throw new Error("Cloudinary upload failed.");

        uploadedUrl = data.secure_url;
        const parts = data.secure_url.split("/");
        const idx = parts.indexOf("upload");
        uploadedPublicId = idx === -1 ? null : parts.slice(idx + 2).join("/").replace(/\.[^/.]+$/, "");
      }

      const doc = await submitReply({
        content,
        gifUrl: gifUrl || null,
        imageUrl: uploadedUrl,
        imagePublicId: uploadedPublicId,
        authorId: user.$id,
        parentReplyId: parentReplyId,
      });

      if (doc && setData) {
        setData(prev => {
          if (!prev) return prev;

          const nextDocs = [...(prev.documents || []), doc];

          const nextProfiles = { ...prev.profilesMap };
          if (user && !nextProfiles[user.$id]) {
            nextProfiles[user.$id] = {
              user_id: user.$id,
              username: profile?.username || user.name || "user",
              avatar_url: profile?.avatar_url || "",
              role: profile?.role || "member"
            };
          }

          const nextVotes = { ...prev.votesMap };
          nextVotes[doc.$id] = { vote: "up", voteDocId: "default-vote-id" };

          return {
            ...prev,
            documents: nextDocs,
            profilesMap: nextProfiles,
            votesMap: nextVotes
          };
        });
      }

      setContent("");
      removeSelectedImage();
      removeSelectedGif();
      setGifPickerOpen(false);

      if (onSuccess) onSuccess();
      onCancel();
    } catch (err) {
      console.error("[DesktopReplyBox] Post failed:", err);
    } finally {
      setUploading(false);
    }
  };

  if (!user) {
    return (
      <div className="rounded-xl border border-dashed border-zinc-800/80 bg-zinc-950/20 p-4 text-center mt-2">
        <p className="text-xs text-zinc-500 font-body">
          Please sign in to reply.
        </p>
      </div>
    );
  }

  return (
    <div className="relative border border-zinc-800/80 bg-zinc-950/40 rounded-xl shadow-lg transition-all duration-200 mt-2 shadow-[0_0_12px_rgba(255,255,255,0.01)] flex flex-col overflow-hidden">
      {/* Editor component */}
      <div className="relative">
        <TiptapEditor
          content={content}
          onChange={setContent}
          onSubmit={handlePost}
          placeholder="Write a nested reply…"
          collapsibleToolbar={false}
          borderless={true}
          autoFocus={true}
        />
      </div>

      {/* Attachment Previews */}
      {(imageUrl || gifUrl) && (
        <div className="flex gap-4 px-3.5 py-2.5 flex-wrap border-t border-zinc-900/60 bg-zinc-950/20">
          {imageUrl && (
            <div className="relative w-36 aspect-video rounded-lg overflow-hidden border border-zinc-800 bg-zinc-900 shadow-md group">
              <img src={imageUrl} alt="Selected" className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={removeSelectedImage}
                className="absolute top-1 right-1 p-0.5 rounded bg-black/60 border border-zinc-800 text-zinc-400 hover:text-white transition-colors"
              >
                <X size={10} />
              </button>
            </div>
          )}

          {gifUrl && (
            <div className="relative w-36 aspect-video rounded-lg overflow-hidden border border-zinc-800 bg-zinc-900 shadow-md group">
              <img src={gifUrl} alt="Selected GIF" className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={removeSelectedGif}
                className="absolute top-1 right-1 p-0.5 rounded bg-black/60 border border-zinc-800 text-zinc-400 hover:text-white transition-colors"
              >
                <X size={10} />
              </button>
              <div className="absolute bottom-1 right-1 px-1 rounded bg-black/50 text-[7px] font-mono font-bold tracking-widest text-zinc-300">
                GIF
              </div>
            </div>
          )}
        </div>
      )}

      {/* Giphy Picker dropdown display */}
      {gifPickerOpen && (
        <div className="px-3.5 py-2.5 border-t border-zinc-900/60 bg-zinc-950/20">
          <GifPicker
            onSelect={(url) => {
              setGifUrl(url);
              removeSelectedImage();
              setGifPickerOpen(false);
            }}
            onClose={() => setGifPickerOpen(false)}
          />
        </div>
      )}

      {/* Actions footer */}
      <div className="flex items-center justify-between p-3 border-t border-zinc-900/60 bg-zinc-950/20">
        {/* Attachment Options */}
        <div className="flex items-center gap-1.5 select-none">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImageSelect}
            accept="image/jpeg,image/png,image/gif,image/webp"
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={submitting || uploading}
            className="flex items-center gap-1.5 h-7 px-3 rounded-full border border-zinc-850 bg-zinc-900/40 text-[10px] font-bold text-zinc-300 hover:text-white hover:bg-zinc-800/80 hover:border-zinc-700 transition-all disabled:opacity-40 cursor-pointer animate-none"
            title="Attach image"
          >
            <Image size={11} className="text-rose-500" />
            <span>Image</span>
          </button>

          <button
            type="button"
            onClick={() => setGifPickerOpen(v => !v)}
            disabled={submitting || uploading}
            className={`flex items-center justify-center h-7 px-3.5 rounded-full border transition-all disabled:opacity-40 cursor-pointer text-[11px] font-mono font-extrabold tracking-wider
              ${gifPickerOpen
                ? "border-rose-500/30 bg-rose-500/10 text-rose-400"
                : "border-zinc-850 bg-zinc-900/40 text-zinc-300 hover:text-white hover:bg-zinc-800/80 hover:border-zinc-700"}`}
            title="Search and attach a GIF"
          >
            <span>GIF</span>
          </button>
        </div>

        {/* Submit / Cancel actions */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting || uploading}
            className="h-7 px-3 rounded-full border border-zinc-800 hover:bg-zinc-900 text-zinc-400 hover:text-white text-[10px] font-bold transition-all cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handlePost}
            disabled={submitting || uploading || (!content.trim() && !imageUrl && !gifUrl)}
            className="flex items-center gap-1.5 h-7 px-3 rounded-full border border-transparent bg-rose-600 hover:bg-rose-500 disabled:bg-zinc-900 disabled:text-zinc-650 text-[10px] font-extrabold uppercase tracking-widest text-white transition-all active:scale-[0.97] cursor-pointer"
          >
            {submitting || uploading ? (
              <>
                <Loader2 size={10} className="animate-spin" />
                <span>Posting…</span>
              </>
            ) : (
              <>
                <Send size={10} />
                <span>Reply</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default DesktopReplyBox;
