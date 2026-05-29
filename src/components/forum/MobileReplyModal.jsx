import { ImageIcon, Loader2 } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import useKeyboardOffset from "@/hooks/useKeyboardOffset"
import TiptapEditor from "./TiptapEditor"
import GifPicker from "./GifPicker"
import { useAuthStore } from "@/store/useAuthStore"
import { useRepliesContext } from "./RepliesProvider"
import { useReplyActions } from "@/hooks/forum/useReplyActions"
import { useToast } from "@/context/ToastContext"

const TOOLBAR_H = 52
const PRIMARY = "#3b82f6"

const COLORS = {
  bg: "#0d0d0f",
  border: "rgba(255,255,255,0.07)",
  muted: "rgba(255,255,255,0.38)",
}

/**
 * Full-screen mobile reply composer — Reddit-style.
 * Fixed header (Cancel | Reply | Post), scrollable editor,
 * keyboard-aware fixed bottom toolbar.
 *
 * @param {boolean}  props.isOpen
 * @param {function} props.onClose
 * @param {string}  [props.threadAuthor]   – OP userId
 * @param {string}  [props.parentReplyId]  – parent reply $id
 * @param {object}  [props.replyingTo]     – { authorName, content }
 * @param {function}[props.onSuccess]      – called after successful post
 */
function MobileReplyModal({ isOpen, onClose, threadAuthor, parentReplyId, replyingTo, onSuccess }) {
  const { user, profile } = useAuthStore()
  const { setData } = useRepliesContext()
  const { showError } = useToast()

  const threadId = window.location.pathname.split("/").pop()
  const { submitting, submitReply } = useReplyActions(threadId, null)

  const kbOffset = useKeyboardOffset()

  const [html, setHtml] = useState("")
  const [previewGif, setPreviewGif] = useState(null)
  const [imageFile, setImageFile] = useState(null)
  const [previewImage, setPreviewImage] = useState(null)
  const [gifOpen, setGifOpen] = useState(false)
  const [uploading, setUploading] = useState(false)

  const fileRef = useRef(null)

  const isEmpty = !html.trim() || html === "<p></p>"
  const canPost = !isEmpty || !!previewGif || !!previewImage

  // Lock body scroll while open
  useEffect(() => {
    if (!isOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => { document.body.style.overflow = prev }
  }, [isOpen])

  // Reset on open
  useEffect(() => {
    if (isOpen) {
      setHtml("")
      setPreviewGif(null)
      setImageFile(null)
      setPreviewImage(null)
      setGifOpen(false)
    }
  }, [isOpen])

  if (!isOpen) return null

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      showError("Image is too large. Maximum size allowed is 5MB.")
      return
    }
    const allowed = ["image/jpeg", "image/png", "image/gif", "image/webp"]
    if (!allowed.includes(file.type)) {
      showError("Only JPG, PNG, GIF, and WEBP formats are supported.")
      return
    }
    setImageFile(file)
    setPreviewImage(URL.createObjectURL(file))
    setPreviewGif(null)
    if (fileRef.current) fileRef.current.value = ""
  }

  const clearMedia = () => {
    if (previewImage?.startsWith("blob:")) URL.revokeObjectURL(previewImage)
    setImageFile(null)
    setPreviewImage(null)
    setPreviewGif(null)
  }

  const handlePost = async () => {
    if (!canPost || !user) return

    let uploadedUrl = null
    let uploadedPublicId = null

    try {
      if (imageFile) {
        setUploading(true)
        const workerUrl = import.meta.env.VITE_WORKER_UPLOAD_URL
        if (!workerUrl) throw new Error("Worker upload URL not configured.")
        const fd = new FormData()
        fd.append("file", imageFile)
        const res = await fetch(workerUrl, { method: "POST", body: fd })
        if (!res.ok) throw new Error(`Upload failed: ${res.status}`)
        const data = await res.json()
        if (!data.secure_url) throw new Error("Cloudinary upload failed.")
        uploadedUrl = data.secure_url
        const parts = data.secure_url.split("/")
        const idx = parts.indexOf("upload")
        uploadedPublicId = idx === -1 ? null : parts.slice(idx + 2).join("/").replace(/\.[^/.]+$/, "")
      }

      const doc = await submitReply({
        content: html,
        gifUrl: previewGif || null,
        imageUrl: uploadedUrl,
        imagePublicId: uploadedPublicId,
        authorId: user.$id,
        parentReplyId: parentReplyId ?? null,
      })

      if (doc && setData) {
        setData(prev => {
          if (!prev) return prev
          const nextDocs = [...(prev.documents || []), doc]
          const nextProfiles = { ...prev.profilesMap }
          if (user && !nextProfiles[user.$id]) {
            nextProfiles[user.$id] = {
              user_id: user.$id,
              username: profile?.username || user.name || "user",
              avatar_url: profile?.avatar_url || "",
              role: profile?.role || "member",
            }
          }
          const nextVotes = { ...prev.votesMap }
          nextVotes[doc.$id] = { vote: "up", voteDocId: "default-vote-id" }
          return { ...prev, documents: nextDocs, profilesMap: nextProfiles, votesMap: nextVotes }
        })
      }

      onSuccess?.()
      onClose()
    } catch (err) {
      console.error("[MobileReplyModal] Post failed:", err)
    } finally {
      setUploading(false)
    }
  }

  return createPortal(
    <div style={{
      position: "fixed", inset: 0, zIndex: 9999,
      display: "flex", flexDirection: "column",
      backgroundColor: COLORS.bg, color: "rgba(255,255,255,0.88)",
      paddingTop: "env(safe-area-inset-top, 0px)",
    }}>

      {/* ── HEADER ─────────────────────────────────────────────────────────── */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "0 16px", height: 52, flexShrink: 0,
        borderBottom: `1px solid ${COLORS.border}`,
      }}>
        <button
          onClick={onClose}
          style={{
            fontSize: 14, fontWeight: 500, color: COLORS.muted,
            background: "none", border: "none", cursor: "pointer", padding: "4px 2px",
          }}
        >
          Cancel
        </button>

        <span style={{ fontSize: 14, fontWeight: 700, color: "rgba(255,255,255,0.88)" }}>
          Reply
        </span>

        <button
          onClick={handlePost}
          disabled={!canPost || submitting || uploading}
          style={{
            fontSize: 14, fontWeight: 700,
            color: (canPost && !submitting && !uploading) ? PRIMARY : COLORS.muted,
            background: "none", border: "none",
            cursor: (canPost && !submitting && !uploading) ? "pointer" : "default",
            padding: "4px 2px",
            opacity: (canPost && !submitting && !uploading) ? 1 : 0.4,
            display: "flex", alignItems: "center", gap: 4,
          }}
        >
          {submitting || uploading
            ? <Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} />
            : "Post"
          }
        </button>
      </div>

      {/* ── CONTEXT QUOTE ──────────────────────────────────────────────────── */}
      {replyingTo && (
        <div style={{
          padding: "8px 16px", flexShrink: 0,
          borderBottom: `1px solid ${COLORS.border}`,
        }}>
          <p style={{ fontSize: 11, fontWeight: 600, color: COLORS.muted, marginBottom: 2 }}>
            {replyingTo.authorName}
          </p>
          <p style={{
            fontSize: 12, color: COLORS.muted, opacity: 0.65,
            display: "-webkit-box", WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical", overflow: "hidden",
          }}>
            {replyingTo.content?.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim() || ""}
          </p>
        </div>
      )}

      {/* ── EDITOR — scrollable ─────────────────────────────────────────────── */}
      <div style={{
        flex: 1, display: "flex", flexDirection: "column",
        minHeight: 0, overflowY: "auto",
        paddingBottom: (gifOpen ? 124 : TOOLBAR_H) + kbOffset + 8,
      }}>
        <TiptapEditor
          content={html}
          onChange={setHtml}
          onSubmit={handlePost}
          placeholder="Your reply…"
          autoFocus
          collapsibleToolbar
        />

        {/* Media preview */}
        {(previewGif || previewImage) && (
          <div style={{ padding: "0 16px 8px", flexShrink: 0 }}>
            <div style={{ position: "relative", display: "inline-flex" }}>
              <img
                src={previewGif || previewImage}
                alt="preview"
                style={{
                  maxHeight: 80, maxWidth: 140, borderRadius: 12,
                  border: `1px solid ${COLORS.border}`, objectFit: "cover", display: "block",
                }}
              />
              <button
                onClick={clearMedia}
                style={{
                  position: "absolute", top: -6, right: -6,
                  width: 20, height: 20, borderRadius: "50%",
                  background: COLORS.bg, border: `1px solid ${COLORS.border}`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 9, cursor: "pointer", color: COLORS.muted,
                }}
              >✕</button>
              {previewGif && (
                <span style={{
                  position: "absolute", bottom: 4, left: 4,
                  background: "rgba(0,0,0,0.6)", color: "rgba(255,255,255,0.7)",
                  fontSize: 8, fontWeight: 700, padding: "1px 4px", borderRadius: 4,
                }}>GIF</span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ── BOTTOM TOOLBAR — keyboard-aware ────────────────────────────────── */}
      {gifOpen ? (
        <div style={{
          position: "fixed", left: 0, right: 0,
          bottom: kbOffset, zIndex: 10000,
          transition: "bottom 0.12s ease-out",
        }}>
          <GifPicker
            horizontal={true}
            onSelect={(url) => {
              clearMedia()
              setPreviewGif(url)
              setGifOpen(false)
            }}
            onClose={() => setGifOpen(false)}
          />
        </div>
      ) : (
        <div style={{
          position: "fixed", left: 0, right: 0,
          bottom: kbOffset, height: TOOLBAR_H,
          display: "flex", alignItems: "center", gap: 4, padding: "0 12px",
          borderTop: `1px solid ${COLORS.border}`,
          backgroundColor: COLORS.bg, zIndex: 10000,
          transition: "bottom 0.12s ease-out",
        }}>
          <button
            onClick={() => { setPreviewGif(null); fileRef.current?.click() }}
            style={{
              padding: 8, borderRadius: "50%", background: "none", border: "none",
              cursor: "pointer", color: COLORS.muted,
            }}
          >
            <ImageIcon size={18} />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            style={{ display: "none" }}
            onChange={handleImageSelect}
            autoComplete="off"
            data-form-type="other"
          />

          <button
            onClick={() => setGifOpen(v => !v)}
            style={{
              padding: "4px 8px", borderRadius: 8, fontSize: 12, fontWeight: 700,
              background: "none", cursor: "pointer",
              border: `1.5px solid ${gifOpen ? PRIMARY : COLORS.border}`,
              color: gifOpen ? PRIMARY : COLORS.muted,
            }}
          >
            GIF
          </button>
        </div>
      )}

      {/* Spinner keyframe */}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>,
    document.body
  )
}

export default MobileReplyModal