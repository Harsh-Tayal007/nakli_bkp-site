import React, { useState, useRef, useCallback, useContext } from "react"
import { ArrowBigUp, ArrowBigDown, Pin, MoreVertical, Shield, Star, Pencil as PencilIcon } from "lucide-react"
import { useAuthStore } from "@/store/useAuthStore"
import { useNavigate, useParams, Link, useSearchParams } from "react-router-dom"

import { fmt, fmtVotes, initials } from "@/utils/replyUtils"
import GlowCtx from "@/context/GlowContext"

import { useReplyActions } from "@/hooks/forum/useReplyActions"

import DesktopReplyBox from "./DesktopReplyBox"
import MobileReplyModal from "./MobileReplyModal"
import { OptionsMenu } from "./OptionsMenu"
import { useVote } from "@/hooks/forum/useVote"

import { useRepliesContext } from "./RepliesProvider"
import { ReplyMedia } from "./ReplyMedia"
import { ReplyContent } from "./ReplyContent"
import TiptapEditor from "./TiptapEditor"
import ReportModal from "./ReportModal"
import ConfirmModal from "./ConfirmModal"

// =============================================================================
// LAYOUT CONSTANTS
// =============================================================================
const AV = 24
const AV_H = AV / 2
const GAP = 10
const GUTTER = AV + GAP
const MAX_DEPTH_DESKTOP = 5
const MAX_DEPTH_MOBILE = 3

// =============================================================================
// FLAIR
// =============================================================================
const FLAIR = {
  admin: { label: "Admin", Icon: Shield, cls: "text-red-400    bg-red-500/8    border-red-500/15" },
  moderator: { label: "Mod", Icon: Star, cls: "text-purple-400 bg-purple-500/8 border-purple-500/15" },
  editor: { label: "Ed", Icon: PencilIcon, cls: "text-blue-400   bg-blue-500/8   border-blue-500/15" },
}

function RoleFlair({ role }) {
  const f = FLAIR[role]
  if (!f) return null
  return (
    <span className={`inline-flex items-center gap-0.5 text-[9px] font-semibold px-1 py-px rounded border ${f.cls}`}>
      <f.Icon size={7} />
      {f.label}
    </span>
  )
}

// =============================================================================
// AVATAR
// =============================================================================
function ReplyAvatar({ authorName, avatarUrl, username, size = AV }) {
  const base = `rounded-full shrink-0 z-10 select-none flex items-center justify-center font-bold`

  const inner = avatarUrl ? (
    <img
      src={avatarUrl}
      alt={authorName}
      className={`${base} object-cover`}
      style={{ width: size, height: size }}
      onError={e => { e.currentTarget.style.display = "none" }}
    />
  ) : (
    <div
      className={`${base}`}
      style={{
        width: size, height: size,
        fontSize: 9,
        background: "rgba(255,255,255,0.07)",
        color: "rgba(255,255,255,0.4)",
      }}
    >
      {initials(authorName)}
    </div>
  )

  if (username) {
    return (
      <Link
        to={`/profile/${username}`}
        onClick={e => e.stopPropagation()}
        className="hover:opacity-70 transition-opacity shrink-0"
      >
        {inner}
      </Link>
    )
  }
  return inner
}

// =============================================================================
// CHILD ROW
// Owns the L-shaped connector lines for one child branch.
// GlowCtx.Provider passes handleChildGlow down so the child Reply can call
// notifyParent(true/false) when it (or any of its descendants) is hovered.
// onGlowChange: prop from the *parent* Reply's childGlowCb — continues the
//               bubble upward so the full ancestry chain lights up.
// =============================================================================
function ChildRow({ childId, isLast, depth, threadAuthor, onGlowChange, parentGlow }) {
  const [glowing, setGlowing] = useState(false)

  const notifyThisRow = useCallback((on) => {
    setGlowing(on)
    onGlowChange?.(on) // bubble up as plain boolean
  }, [onGlowChange])

  const segmentColor = (glowing || parentGlow)
    ? "rgba(255,255,255,0.38)"
    : "rgba(255,255,255,0.05)"

  const segmentShadow = (glowing || parentGlow)
    ? "0 0 8px rgba(255,255,255,0.12)"
    : "none"

  const lowerSegmentColor = parentGlow
    ? "rgba(255,255,255,0.38)"
    : "rgba(255,255,255,0.05)"

  const lowerSegmentShadow = parentGlow
    ? "0 0 8px rgba(255,255,255,0.12)"
    : "none"

  const borderLeftColor = glowing
    ? "rgba(255,255,255,0.38)"
    : "rgba(255,255,255,0.05)"

  const borderBottomColor = glowing
    ? "rgba(255,255,255,0.38)"
    : "rgba(255,255,255,0.05)"

  return (
    <GlowCtx.Provider value={notifyThisRow}>
      <div className="flex">
        <div
          className="relative shrink-0 self-stretch"
          style={{ width: GUTTER }}
        >
          {/* Upper segment: top to elbow (12px) */}
          {!isLast && !glowing && (
            <div
              style={{
                position: "absolute",
                left: AV_H - 0.5,
                top: 0,
                height: AV_H,
                width: 1,
                background: segmentColor,
                boxShadow: segmentShadow,
                transition: "background .14s ease, box-shadow .14s ease",
              }}
            />
          )}

          {/* Lower segment: elbow (12px) to bottom */}
          {!isLast && (
            <div
              style={{
                position: "absolute",
                left: AV_H - 0.5,
                top: AV_H,
                bottom: 0,
                width: 1,
                background: lowerSegmentColor,
                boxShadow: lowerSegmentShadow,
                transition: "background .14s ease, box-shadow .14s ease",
              }}
            />
          )}

          {/* elbow */}
          <div
            style={{
              position: "absolute",
              left: AV_H - 0.5,
              top: 0,
              width: GUTTER - AV_H + GAP,
              height: AV_H,
              borderLeft: `1px solid ${borderLeftColor}`,
              borderBottom: `1px solid ${borderBottomColor}`,
              borderBottomLeftRadius: 12,
              boxShadow: glowing
                ? "0 0 6px rgba(255,255,255,.10)"
                : "none",
              transition:
                "border-color .14s ease, box-shadow .14s ease",
              pointerEvents: "none",
            }}
          />
        </div>

        <div className="flex-1 min-w-0">
          <Reply
            replyId={childId}
            depth={depth + 1}
            threadAuthor={threadAuthor}
          />
        </div>
      </div>
    </GlowCtx.Provider>
  )
}

// =============================================================================
// isMobile hook
// =============================================================================
function useIsMobile() {
  const [isMobile, setIsMobile] = useState(false)
  React.useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768)
    check()
    window.addEventListener("resize", check)
    return () => window.removeEventListener("resize", check)
  }, [])
  return isMobile
}

// =============================================================================
// REPLY
// =============================================================================
const Reply = ({
  replyId,
  depth = 0,
  threadAuthor,
  disableChildren = false,
  disableDepthLimit = false,
}) => {
  const { replies, profilesMap, votesMap, setData } = useRepliesContext()
  const { user, profile } = useAuthStore()
  const isMobile = useIsMobile()
  const { threadId } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const focusParam = searchParams.get("focus")

  // notifyParent: provided by the enclosing ChildRow's GlowCtx.Provider.
  // When THIS reply is hovered, calling it makes the parent connector glow.
  const notifyParent = useContext(GlowCtx)

  const [showReplyBox, setShowReplyBox] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  // glow = true when THIS reply OR any descendant is hovered.
  // Drives: vertical collapse-bar colour + bubbles up to parent ChildRow.
  const [glow, setGlow] = useState(false)
  const [glowingChildIndex, setGlowingChildIndex] = useState(null)
  const [showOptions, setShowOptions] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editText, setEditText] = useState(() => replies?.byId?.[replyId]?.content ?? "")
  const [reportTarget, setReportTarget] = useState(null)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)

  const dotsRef = useRef(null)

  const reply = replies?.byId?.[replyId]

  const handleVoteChange = useCallback((id, voted, voteDocId) => {
    if (!setData) return
    setData(prev => {
      if (!prev) return prev
      const oldVote = prev.votesMap?.[id]?.vote ?? null
      let delta = 0
      if (oldVote === "up" && voted === null) delta = -1
      else if (oldVote === "down" && voted === null) delta = 1
      else if (oldVote === null && voted === "up") delta = 1
      else if (oldVote === null && voted === "down") delta = -1
      else if (oldVote === "up" && voted === "down") delta = -2
      else if (oldVote === "down" && voted === "up") delta = 2

      const nextVotes = { ...prev.votesMap }
      if (voted) {
        nextVotes[id] = { vote: voted, voteDocId: voteDocId || "vote-doc-id" }
      } else {
        delete nextVotes[id]
      }

      const nextDocs = prev.documents.map(doc =>
        doc.$id === id ? { ...doc, upvotes: (doc.upvotes ?? 0) + delta } : doc
      )

      return { ...prev, documents: nextDocs, votesMap: nextVotes }
    })
  }, [setData])

  const { vote, score, handleVote } = useVote(
    reply?.upvotes ?? 0,
    replyId,
    votesMap?.[replyId]?.vote ?? null,
    votesMap?.[replyId]?.voteDocId ?? null,
    handleVoteChange,
    user?.$id,
  )

  const { modifyReply, removeReply, pinComment, unpinComment } = useReplyActions(threadId)

  const children = replies.children[replyId] ?? []

  const isDeleted = reply?.deleted === true
  const hasChildren = children.length > 0
  const isPinned = !isDeleted && reply?.isPinned === true
  const isOwn = user?.$id === reply?.authorId
  const isOP = !isDeleted && reply?.authorId === threadAuthor
  const isStaff = ["admin", "super_admin", "moderator"].includes(profile?.role)
  const canPin = (isStaff || isOP) && depth === 0
  const canAdminDelete = !isOwn && isStaff

  const isHighlighted = (reply?.$id && focusParam === reply.$id) || (typeof window !== "undefined" && window.location.hash === `#reply-${reply?.$id}`)

  const authorInfo = !isDeleted ? (profilesMap?.[reply?.authorId] ?? null) : null
  const authorRole = authorInfo?.role ?? null
  const authorAvatar = authorInfo?.avatar_url ?? null
  const authorUsername = authorInfo?.username ?? null
  const authorDisplayName = isDeleted ? "[deleted]" : (authorUsername ?? reply?.authorName)
  const showFlair = authorRole && authorRole !== "user"

  const maxDepth = isMobile ? MAX_DEPTH_MOBILE : MAX_DEPTH_DESKTOP
  const isTooDeep = !disableDepthLimit && depth >= maxDepth
  const shouldShowChildren = hasChildren && !collapsed

  const gifMaxWidth = isMobile
    ? Math.max(140, 200 - depth * 30)
    : Math.max(200, 300 - depth * 36)

  // ── Glow callbacks ─────────────────────────────────────────────────────────

  // Fired when this reply's own row is entered/left.
  // Notifies the parent ChildRow so its L-connector lights up.
  const onEnter = useCallback(() => {
    if (isMobile) return
    setGlow(true)
    if (depth > 0) {
      notifyParent?.(true)
    }
  }, [isMobile, depth, notifyParent])

  const onLeave = useCallback(() => {
    if (isMobile) return
    setGlow(false)
    if (depth > 0) {
      notifyParent?.(false)
    }
  }, [isMobile, depth, notifyParent])

  // Called by a child ChildRow when a descendant reply is hovered.
  // Propagates glow state upward through the ancestry chain.
  const childGlowCb = useCallback((index, on) => {
    setGlowingChildIndex(on ? index : null)
    setGlow(on)
    if (depth > 0) {
      notifyParent?.(on)
    }
  }, [depth, notifyParent])

  // ── callbacks ──────────────────────────────────────────────────────────────

  const handleReport = useCallback(() => {
    setShowOptions(false)
    setReportTarget({
      targetType: "reply",
      targetId: reply.$id,
      targetAuthorId: reply.authorId,
      targetAuthorUsername: authorDisplayName,
      contentPreview: reply.content?.replace(/<[^>]+>/g, " ").slice(0, 200),
      threadId,
    })
  }, [reply, authorDisplayName, threadId])

  const handleDelete = useCallback(async () => {
    const id = reply.$id ?? reply.id
    setDeleteConfirmOpen(false)
    try {
      const res = await removeReply(id, canAdminDelete)
      if (setData && res) {
        setData(prev => {
          if (!prev) return prev
          if (res.hardDeleted) {
            const idsToRemove = res.hardDeletedIds || [id];
            const nextDocs = prev.documents.filter(d => !idsToRemove.includes(d.$id));
            return { ...prev, documents: nextDocs };
          } else {
            const nextDocs = prev.documents.map(d =>
              d.$id === id
                ? { ...d, deleted: true, modDeleted: canAdminDelete, content: canAdminDelete ? "[deleted by MODS]" : "[deleted]", imageUrl: null, gifUrl: null, imagePublicId: null }
                : d
            )
            return { ...prev, documents: nextDocs }
          }
        })
      }
    } catch {
      // Catch so UI doesn't show soft-delete placeholder on write failure
    }
    setShowOptions(false)
  }, [reply, removeReply, canAdminDelete, setData])

  const handleEditSave = useCallback(async () => {
    if (!editText.trim()) return
    const id = reply.$id ?? reply.id
    try {
      await modifyReply(id, editText, user.$id)
      if (setData) {
        setData(prev => {
          if (!prev) return prev
          const nextDocs = prev.documents.map(d =>
            d.$id === id ? { ...d, content: editText } : d
          )
          return { ...prev, documents: nextDocs }
        })
      }
      setEditing(false)
    } catch {
      // Quietly catch so the editor stays open on failure
    }
  }, [editText, reply, modifyReply, user?.$id, setData])

  const handlePin = useCallback(async () => {
    const id = reply.$id ?? reply.id
    const currentPinned = Object.values(replies.byId).find(r => r.isPinned === true)
    const currentPinnedId = currentPinned?.$id ?? null

    if (isPinned) {
      try {
        await unpinComment(id)
        if (setData) {
          setData(prev => {
            if (!prev) return prev
            const nextDocs = prev.documents.map(d => d.$id === id ? { ...d, isPinned: false } : d)
            return { ...prev, documents: nextDocs }
          })
        }
      } catch {
        // Catch failure silently, toast handles user alert
      }
    } else {
      const scrollY = window.scrollY
      try {
        await pinComment(id, currentPinnedId)
        if (setData) {
          setData(prev => {
            if (!prev) return prev
            const nextDocs = prev.documents.map(d => {
              if (d.$id === id) return { ...d, isPinned: true }
              if (d.$id === currentPinnedId) return { ...d, isPinned: false }
              return d
            })
            return { ...prev, documents: nextDocs }
          })
        }
        window.scrollTo({ top: scrollY, behavior: "instant" })
        setTimeout(() => {
          document.getElementById("replies-section")?.scrollIntoView({ behavior: "smooth", block: "start" })
        }, 100)
      } catch {
        // Catch failure silently, toast handles user alert
      }
    }
    setShowOptions(false)
  }, [reply, isPinned, pinComment, unpinComment, replies.byId, setData])

  if (!reply) return null

  // ── render ─────────────────────────────────────────────────────────────────

  return (
    <>
      {/* Mobile reply modal */}
      <MobileReplyModal
        isOpen={showReplyBox && isMobile}
        onClose={() => setShowReplyBox(false)}
        threadAuthor={threadAuthor}
        parentReplyId={reply.$id ?? reply.id}
        replyingTo={{ authorName: authorDisplayName, content: reply.content }}
        onSuccess={() => setShowReplyBox(false)}
      />

      <div
        id={`reply-${reply.$id}`}
        className="flex flex-col"
        style={{
          borderRadius: isHighlighted ? 12 : 0,
          background: isHighlighted ? "rgba(255,255,255,0.025)" : "transparent",
          border: isHighlighted ? "1px solid rgba(244,63,94,0.25)" : "1px solid transparent",
          padding: isHighlighted ? "10px 12px" : "0px",
          margin: isHighlighted ? "6px 0" : "0px",
          boxShadow: isHighlighted ? "0 4px 20px rgba(0,0,0,0.15)" : "none",
          transition: "background 0.3s ease, border-color 0.3s ease, padding 0.3s ease, margin 0.3s ease",
        }}
      >
        <div className="flex" style={{ gap: GAP }} onMouseEnter={onEnter} onMouseLeave={onLeave}>

          {/* ── AVATAR + VERTICAL LINE ──────────────────────────────────── */}
          <div className="relative shrink-0 flex flex-col items-center" style={{ width: AV }}>
            <ReplyAvatar
              authorName={authorDisplayName}
              avatarUrl={authorAvatar}
              username={authorUsername}
              size={AV}
            />

            {shouldShowChildren && (
              <div
                className="flex-1 flex justify-center pt-1 w-full"
                style={{ width: AV }}
              >
                <div
                  style={{
                    width: 1,
                    height: "100%",
                    borderRadius: 999,
                    background: glowingChildIndex !== null
                      ? "rgba(255,255,255,0.38)"
                      : "rgba(255,255,255,0.05)",

                    boxShadow: glowingChildIndex !== null
                      ? "0 0 8px rgba(255,255,255,0.12)"
                      : "none",

                    transition:
                      "background .14s ease, box-shadow .14s ease",
                  }}
                />
              </div>
            )}
          </div>

          {/* ── BODY ────────────────────────────────────────────────────── */}
          <div className="flex-1 min-w-0 pb-2">

            {/* Meta row */}
            <div className="flex items-center flex-wrap gap-1.5 mb-0.5">
              {authorUsername ? (
                <Link
                  to={`/profile/${authorUsername}`}
                  onClick={e => e.stopPropagation()}
                  className="text-sm font-semibold leading-snug transition-colors"
                  style={{ color: "rgba(255,255,255,0.82)" }}
                  onMouseEnter={e => e.currentTarget.style.color = "rgba(255,255,255,1)"}
                  onMouseLeave={e => e.currentTarget.style.color = "rgba(255,255,255,0.82)"}
                >
                  {authorDisplayName}
                </Link>
              ) : (
                <span className="text-sm font-semibold leading-snug" style={{ color: "rgba(255,255,255,0.82)" }}>
                  {authorDisplayName}
                </span>
              )}

              {showFlair && <RoleFlair role={authorRole} />}

              {isOP && (
                <span
                  className="text-[9px] font-semibold px-1 py-px rounded"
                  style={{ background: "rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.4)" }}
                >
                  OP
                </span>
              )}

              {isPinned && (
                <span
                  className="text-[9px] font-semibold px-1 py-px rounded flex items-center gap-0.5"
                  style={{ background: "rgba(234,179,8,0.08)", color: "rgba(234,179,8,0.7)" }}
                >
                  <Pin size={7} /> Pinned
                </span>
              )}

              <span className="text-[11px]" style={{ color: "rgba(255,255,255,0.22)" }}>
                · {fmt(reply.$createdAt)}
              </span>
            </div>

            {/* Collapsed state */}
            {collapsed ? (
              <button
                className="text-xs py-0.5 transition-colors"
                style={{ color: "rgba(255,255,255,0.22)" }}
                onMouseEnter={e => e.currentTarget.style.color = "rgba(255,255,255,0.5)"}
                onMouseLeave={e => e.currentTarget.style.color = "rgba(255,255,255,0.22)"}
                onClick={() => setCollapsed(false)}
              >
                {isDeleted
                  ? "deleted · tap to expand"
                  : `${children.length} ${children.length === 1 ? "reply" : "replies"} hidden · tap to expand`}
              </button>
            ) : (
              <>
                {/* Edit mode */}
                {editing ? (
                  <div className="mt-1 mb-1 space-y-1.5">
                    <div
                      className="rounded-lg overflow-hidden"
                      style={{ border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.02)" }}
                    >
                      <TiptapEditor
                        content={editText}
                        onChange={setEditText}
                        onSubmit={handleEditSave}
                        placeholder="Edit your reply…"
                        autoFocus
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={handleEditSave}
                        className="rounded-full px-3 py-1 text-[11px] font-semibold transition-colors"
                        style={{ background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.75)" }}
                        onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.12)"}
                        onMouseLeave={e => e.currentTarget.style.background = "rgba(255,255,255,0.08)"}
                      >
                        Save
                      </button>
                      <button
                        onClick={() => { setEditing(false); setEditText(reply.content) }}
                        className="rounded-full px-3 py-1 text-[11px] font-semibold transition-colors"
                        style={{ color: "rgba(255,255,255,0.3)" }}
                        onMouseEnter={e => e.currentTarget.style.color = "rgba(255,255,255,0.6)"}
                        onMouseLeave={e => e.currentTarget.style.color = "rgba(255,255,255,0.3)"}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Content — no space-y, no bottom margin before action bar */
                  <div>
                    {reply.deleted ? (
                      <p className="text-sm italic" style={{ color: "rgba(255,255,255,0.22)" }}>
                        {reply.modDeleted ? "[deleted by mods]" : "[deleted]"}
                      </p>
                    ) : (
                      <>
                        {reply.content && <ReplyContent html={reply.content} />}
                        <ReplyMedia
                          gifUrl={reply.gifUrl}
                          imageUrl={reply.imageUrl}
                          deleted={reply.deleted}
                          maxWidth={gifMaxWidth}
                        />
                      </>
                    )}
                  </div>
                )}

                {/* ── ACTION BAR ─────────────────────────────────────────── */}
                {!isDeleted && (
                  <div className="flex items-center -ml-1 mt-0.5 gap-0">
                    {/* Upvote */}
                    <button
                      disabled={isDeleted}
                      onClick={() => { if (!isDeleted) handleVote("up") }}
                      className="p-1 rounded-md transition-all duration-100 active:scale-90"
                      style={{
                        color: isDeleted ? "rgba(255,255,255,0.12)" : vote === "up" ? "#f43f5e" : "rgba(255,255,255,0.28)",
                        cursor: isDeleted ? "not-allowed" : "pointer",
                      }}
                      onMouseEnter={e => { if (!isDeleted && vote !== "up") e.currentTarget.style.color = "#f43f5e" }}
                      onMouseLeave={e => { if (!isDeleted && vote !== "up") e.currentTarget.style.color = "rgba(255,255,255,0.28)" }}
                    >
                      <ArrowBigUp size={16} style={{ fill: vote === "up" ? "currentColor" : "none" }} />
                    </button>

                    {/* Score */}
                    <span
                      className="text-xs font-semibold min-w-[18px] text-center tabular-nums select-none"
                      style={{
                        color: vote === "up" ? "#f43f5e" : vote === "down" ? "#60a5fa" : "rgba(255,255,255,0.28)",
                      }}
                    >
                      {fmtVotes(score)}
                    </span>

                    {/* Downvote */}
                    <button
                      disabled={isDeleted}
                      onClick={() => { if (!isDeleted) handleVote("down") }}
                      className="p-1 rounded-md transition-all duration-100 active:scale-90"
                      style={{
                        color: isDeleted ? "rgba(255,255,255,0.12)" : vote === "down" ? "#60a5fa" : "rgba(255,255,255,0.28)",
                        cursor: isDeleted ? "not-allowed" : "pointer",
                      }}
                      onMouseEnter={e => { if (!isDeleted && vote !== "down") e.currentTarget.style.color = "#60a5fa" }}
                      onMouseLeave={e => { if (!isDeleted && vote !== "down") e.currentTarget.style.color = "rgba(255,255,255,0.28)" }}
                    >
                      <ArrowBigDown size={16} style={{ fill: vote === "down" ? "currentColor" : "none" }} />
                    </button>

                    {/* Reply */}
                    <button
                      disabled={isDeleted}
                      onClick={() => { if (!isDeleted) setShowReplyBox(v => !v) }}
                      className="text-[11px] font-semibold px-2 py-1 rounded-md ml-0.5"
                      style={{
                        color: isDeleted ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.28)",
                        cursor: isDeleted ? "not-allowed" : "pointer",
                      }}
                      onMouseEnter={e => { if (!isDeleted) { e.currentTarget.style.color = "rgba(255,255,255,0.65)"; e.currentTarget.style.background = "rgba(255,255,255,0.05)" } }}
                      onMouseLeave={e => { e.currentTarget.style.color = isDeleted ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.28)"; e.currentTarget.style.background = "transparent" }}
                    >
                      Reply
                    </button>

                    {/* More options ⋯ — single OptionsMenu, anchored here only */}
                    <div className="relative ml-0.5">
                      <button
                        ref={dotsRef}
                        disabled={isDeleted}
                        onClick={() => { if (!isDeleted) setShowOptions(v => !v) }}
                        className="p-1 rounded-md transition-colors"
                        style={{
                          color: isDeleted ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.25)",
                          cursor: isDeleted ? "not-allowed" : "pointer",
                        }}
                        onMouseEnter={e => { if (!isDeleted) { e.currentTarget.style.color = "rgba(255,255,255,0.6)"; e.currentTarget.style.background = "rgba(255,255,255,0.05)" } }}
                        onMouseLeave={e => { e.currentTarget.style.color = isDeleted ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.25)"; e.currentTarget.style.background = "transparent" }}
                      >
                        <MoreVertical size={13} />
                      </button>

                      {showOptions && (
                        <OptionsMenu
                          reply={reply}
                          authorName={authorDisplayName}
                          isOwn={isOwn}
                          canPin={canPin}
                          canAdminDelete={canAdminDelete}
                          onPin={handlePin}
                          anchorRef={dotsRef}
                          onCollapse={() => setCollapsed(true)}
                          onDelete={() => { setDeleteConfirmOpen(true); setShowOptions(false); }}
                          onEdit={() => { setEditing(true); setEditText(reply.content); setShowOptions(false) }}
                          onClose={() => setShowOptions(false)}
                          onReport={handleReport}
                          threadId={threadId}
                        />
                      )}
                    </div>
                  </div>
                )}

                {/* Inline reply box (desktop) */}
                {showReplyBox && !isMobile && !isDeleted && (
                  <div className="mt-2">
                    <DesktopReplyBox
                      parentReplyId={reply.$id ?? reply.id}
                      threadAuthor={threadAuthor}
                      onCancel={() => setShowReplyBox(false)}
                      onSuccess={() => setShowReplyBox(false)}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* ── CHILDREN — each ChildRow owns a GlowCtx.Provider so its child
            Reply can notify it on hover, and it bubbles up via onGlowChange. */}
        {!disableChildren && shouldShowChildren && !isTooDeep && (
          <div className="flex flex-col">
            {children.map((childId, i) => (
              <ChildRow
                key={childId}
                childId={childId}
                isLast={i === children.length - 1}
                depth={depth}
                threadAuthor={threadAuthor}
                onGlowChange={(on) => childGlowCb(i, on)}
                parentGlow={glowingChildIndex !== null && i < glowingChildIndex}
              />
            ))}
          </div>
        )}

        {/* ── CONTINUE THREAD ───────────────────────────────────────────── */}
        {isTooDeep && shouldShowChildren && (
          <div style={{ paddingLeft: GUTTER }}>
            <button
              className="text-xs font-semibold mt-0.5 mb-1"
              style={{ color: "rgba(255,255,255,0.3)" }}
              onMouseEnter={e => e.currentTarget.style.color = "rgba(255,255,255,0.65)"}
              onMouseLeave={e => e.currentTarget.style.color = "rgba(255,255,255,0.3)"}
              onClick={() => navigate(`/forum/${threadId}?focus=${reply.$id}`)}
            >
              Continue this thread →
            </button>
          </div>
        )}
      </div>

      <ReportModal
        isOpen={!!reportTarget}
        onClose={() => setReportTarget(null)}
        target={reportTarget}
      />

      <ConfirmModal
        isOpen={deleteConfirmOpen}
        title={canAdminDelete && !isOwn ? "Moderator Soft-Delete" : "Delete Comment"}
        message={
          canAdminDelete && !isOwn
            ? `Moderator Action: Are you sure you want to permanently soft-delete @${authorDisplayName}'s comment?`
            : "Are you sure you want to delete this comment? This will soft-delete your comment and hide its contents."
        }
        confirmLabel={canAdminDelete && !isOwn ? "Mod Delete" : "Delete Comment"}
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirmOpen(false)}
      />
    </>
  )
}

export default React.memo(Reply)