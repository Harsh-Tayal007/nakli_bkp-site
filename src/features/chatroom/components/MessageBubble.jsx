import React, { useState, useEffect, useRef, useCallback, memo } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { motion, AnimatePresence, useMotionValue, useTransform, animate } from "framer-motion";
import { CornerUpLeft, Smile, MoreHorizontal, ZoomIn } from "lucide-react";
import { EmojiBar } from "./EmojiBar";
import { EmojiPicker } from "./EmojiPicker";
import { MessageContextMenu } from "./MessageContextMenu";
import { SeenAvatars } from "./SeenAvatars";
import { stripHtml, isEmojiOnlyText, getImagesFromMessage } from "../helpers";
import { renderMessageText } from "../utils/renderMessageText";
import { getQuickEmojis, trackEmojiUsage } from "../utils/emojiUtils";
import { MessageEmbeds } from "./MessageEmbeds";
import { extractFirstUrl } from "../hooks/useLinkMetadata";

export const MessageBubble = memo(function MessageBubble({
  msg,
  isMe,
  isAdmin,
  userId,
  isHighlighted,
  isThisDragged,
  dragViewMode = "both",
  onEnterDrag,
  onExitDrag,
  onReply,
  onEdit,
  onDeleteConfirm,
  onScrollToQuote,
  onImageClick,
  seenByList,
  seenByListKey,
  onStartHold,
  onCancelHold,
  reactions,
  reactionsKey,
  onToggleReaction,
  onSeeReactions,
  isGrouped,
  isLastInGroup,
  onLockDrag,
  dragLockRef,
  programmaticScrollRef,
  messagesEndRef,
  scrollContainerRef,
}) {
  const startX = useRef(0);
  const startY = useRef(0);
  const axisLockedRef = useRef(null);
  const bubbleRef = useRef(null);

  // Swipe gesture motion values
  const dragX = useMotionValue(0);
  const arrowOpacity = useTransform(dragX, isMe ? [0, -30] : [0, 30], [0, 1]);
  const arrowScale = useTransform(dragX, isMe ? [0, -20, -30] : [0, 20, 30], [0.6, 0.8, 1.1]);

  // "bar" = quick emoji strip | "picker" = full searchable picker (mutually exclusive)
  const [reactionView, setReactionView] = useState("bar");
  const [searchQuery, setSearchQuery] = useState("");
  // "up" = reaction bar above bubble + menu above bubble | "down" = below
  const [menuDir, setMenuDir] = useState("up");
  const [menuAlign, setMenuAlign] = useState(isMe ? "right" : "left");
  const [showLocalTime, setShowLocalTime] = useState(false);
  const [isPressing, setIsPressing] = useState(false);

  const pressingTimerRef = useRef(null);
  const lastDraggedTimeRef = useRef(0);

  const [emojiBarHeight, setEmojiBarHeight] = useState(52);
  // Portal anchor: viewport-relative coords captured when drag activates
  const [popupAnchor, setPopupAnchor] = useState(null);
  const observerRef = useRef(null);

  const emojiBarRef = useCallback((node) => {
    if (observerRef.current) {
      observerRef.current.disconnect();
      observerRef.current = null;
    }
    if (node) {
      const observer = new ResizeObserver((entries) => {
        for (let entry of entries) {
          setEmojiBarHeight(entry.target.offsetHeight + 6);
        }
      });
      observer.observe(node);
      observerRef.current = observer;
    }
  }, []);

  const time = new Date(msg.created_at).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
  const hasReply = !!msg.reply_to_id;
  const imgMatches = getImagesFromMessage(msg.message);
  const imgSrc = imgMatches.length > 0 ? imgMatches[0] : null;
  const aspectW = (() => {
    if (!imgSrc) return null;
    try {
      const urlObj = new URL(imgSrc);
      return urlObj.searchParams.get("w");
    } catch {
      return null;
    }
  })();
  const aspectH = (() => {
    if (!imgSrc) return null;
    try {
      const urlObj = new URL(imgSrc);
      return urlObj.searchParams.get("h");
    } catch {
      return null;
    }
  })();
  const isImgOnly = imgMatches.length > 0 && (msg.message.startsWith("[MEDIA]") || stripHtml(msg.message).length === 0);
  const isEdited = msg.edited === true || msg.is_edited === true;
  const rawText = imgMatches.length === 0 ? stripHtml(msg.message) : "";
  const isEmojiOnly = imgMatches.length === 0 && isEmojiOnlyText(rawText);

  // True when the entire message text is just a URL with no other content
  const isUrlOnly =
    !imgSrc &&
    !!extractFirstUrl(rawText) &&
    rawText.trim().replace(/(https?:\/\/|www\.)[^\s]+/gi, "").trim().length === 0;

  // Track isThisDragged changes to record exact timestamps
  useEffect(() => {
    lastDraggedTimeRef.current = Date.now();
  }, [isThisDragged]);

  // When drag activates: measure direction and capture portal anchor; when it ends: reset
  useEffect(() => {
    if (isThisDragged && bubbleRef.current) {
      const rect = bubbleRef.current.getBoundingClientRect();
      const inputBarHeight = 80;
      const activeWidth = reactionView === "picker" ? 256 : 176;
      const menuHeight = reactionView === "picker" ? 228 + 12 : 176 + 52 + 12;
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;

      let dir = rect.bottom > viewportHeight * 0.55 ? "up" : "down";

      // Vertical boundary check: flip direction if it prevents overflow
      if (dir === "down") {
        if (rect.bottom + menuHeight > viewportHeight - inputBarHeight) {
          if (rect.top - menuHeight >= 0) dir = "up";
        }
      } else {
        if (rect.top - menuHeight < 0) {
          if (rect.bottom + menuHeight <= viewportHeight - inputBarHeight) dir = "down";
        }
      }
      setMenuDir(dir);

      // Horizontal clipping guard:
      let align = isMe ? "right" : "left";
      const margin = 12;
      if (align === "left") {
        if (rect.left + activeWidth > window.innerWidth - margin) {
          if (rect.right - activeWidth >= margin) align = "right";
        }
      } else {
        if (rect.right - activeWidth < margin) {
          if (rect.left + activeWidth <= window.innerWidth - margin) align = "left";
        }
      }
      setMenuAlign(align);

      // Capture viewport-relative anchor for portal positioning
      setPopupAnchor({
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left,
        right: rect.right,
        bubbleWidth: rect.width,
        dir,
        align,
      });

      const initialTop = rect.top;

      // Scroll parent container just enough so menu/bar fits
      const scrollTimer = setTimeout(() => {
        if (!bubbleRef.current) return;
        const freshRect = bubbleRef.current.getBoundingClientRect();

        // B5: check if bubble has shifted vertically by more than 1px
        if (Math.abs(freshRect.top - initialTop) > 1) return;

        const container = bubbleRef.current.closest(".chat-messages");
        if (!container) return;

        if (dir === "down") {
          const bottomBoundary = viewportHeight - inputBarHeight;
          const estimatedBottom = freshRect.bottom + menuHeight;
          if (estimatedBottom > bottomBoundary) {
            if (programmaticScrollRef) programmaticScrollRef.current = true;
            container.scrollTop += (estimatedBottom - bottomBoundary + 16);
            requestAnimationFrame(() => {
              if (programmaticScrollRef) programmaticScrollRef.current = false;
            });
          }
        } else {
          const estimatedTop = freshRect.top - menuHeight;
          if (estimatedTop < 16) {
            if (programmaticScrollRef) programmaticScrollRef.current = true;
            container.scrollTop -= (16 - estimatedTop);
            requestAnimationFrame(() => {
              if (programmaticScrollRef) programmaticScrollRef.current = false;
            });
          }
        }
      }, 50);

      return () => clearTimeout(scrollTimer);
    }
    if (!isThisDragged) {
      setReactionView("bar");
      setSearchQuery("");
      setPopupAnchor(null);
    }
  }, [isThisDragged, reactionView, isMe, programmaticScrollRef]);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (pressingTimerRef.current) clearTimeout(pressingTimerRef.current);
    };
  }, []);

  /* ── Touch / Mouse handlers ── */
  const handleTouchStart = (e) => {
    const t = e.touches[0];
    startX.current = t.clientX;
    startY.current = t.clientY;
    axisLockedRef.current = null;
    onStartHold(msg.$id);
    if (pressingTimerRef.current) clearTimeout(pressingTimerRef.current);
    pressingTimerRef.current = setTimeout(() => {
      setIsPressing(true);
    }, 150);
  };

  const handleTouchMove = (e) => {
    const t = e.touches[0];
    const dx = t.clientX - startX.current;
    const dy = t.clientY - startY.current;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (!axisLockedRef.current) {
      if (absX > 5 || absY > 5) {
        axisLockedRef.current = absX > absY ? "x" : "y";
      }
    }

    if ((axisLockedRef.current === "x" && absX > 14) || (axisLockedRef.current === "y" && absY > 8)) {
      onCancelHold();
      if (pressingTimerRef.current) {
        clearTimeout(pressingTimerRef.current);
        pressingTimerRef.current = null;
      }
      setIsPressing(false);
    }
  };

  const handleTouchEnd = () => {
    onCancelHold();
    if (pressingTimerRef.current) {
      clearTimeout(pressingTimerRef.current);
      pressingTimerRef.current = null;
    }
    setIsPressing(false);
    axisLockedRef.current = null;
  };

  const handleMouseDown = (e) => {
    if (e.button !== 0) return;
    startX.current = e.clientX;
    startY.current = e.clientY;
    onStartHold(msg.$id);
    if (pressingTimerRef.current) clearTimeout(pressingTimerRef.current);
    pressingTimerRef.current = setTimeout(() => {
      setIsPressing(true);
    }, 150);
  };

  const handleMouseMove = (e) => {
    if (Math.abs(e.clientX - startX.current) > 8 || Math.abs(e.clientY - startY.current) > 8) {
      onCancelHold();
      if (pressingTimerRef.current) {
        clearTimeout(pressingTimerRef.current);
        pressingTimerRef.current = null;
      }
      setIsPressing(false);
    }
  };

  const handleMouseUp = () => {
    onCancelHold();
    if (pressingTimerRef.current) {
      clearTimeout(pressingTimerRef.current);
      pressingTimerRef.current = null;
    }
    setIsPressing(false);
  };

  const handleClick = (e) => {
    e.stopPropagation();

    // 1. Swipe gesture snap-back active check
    if (Math.abs(dragX.get()) > 2) {
      return;
    }

    // 2. Drag/hold exited click guard
    if (Date.now() - lastDraggedTimeRef.current < 600 || dragLockRef?.current) {
      return;
    }

    const isDragActive = document.querySelector(".chat-messages")?.classList.contains("drag-active");
    if (isDragActive || isThisDragged) {
      onExitDrag();
    } else {
      setShowLocalTime((prev) => !prev);
    }
  };

  const lifted = isThisDragged;
  const quickEmojis = getQuickEmojis();

  return (
    <div
      id={`msg-${msg.$id}`}
      style={{ transition: "opacity 0.22s, transform 0.22s" }}
      className={`group flex gap-2 max-w-full pb-3
        ${isMe ? "ml-auto flex-row-reverse" : "mr-auto"}
        ${lifted ? "z-50 relative lifted-msg" : ""}
        ${isHighlighted ? "scale-[1.01]" : ""}
      `}
    >
      {/* Avatar (Other people only - matching Instagram layout) */}
      {!isMe && (
        <div className="w-7 h-7 shrink-0 select-none mb-0.5 flex items-center justify-center">
          {!isGrouped ? (
            <Link
              to={`/profile/${msg.username}`}
              className="w-full h-full rounded-full overflow-hidden border border-white/[0.08] bg-white/5 flex items-center justify-center font-bold text-[10px] hover:border-primary/50 transition-colors"
            >
              {msg.avatar_url ? (
                <img
                  src={msg.avatar_url}
                  alt=""
                  className="w-full h-full object-cover select-none pointer-events-none"
                  draggable={false}
                  style={{ WebkitUserDrag: "none", WebkitTouchCallout: "none", userSelect: "none" }}
                />
              ) : (
                <span className="text-primary">{msg.username?.charAt(0).toUpperCase()}</span>
              )}
            </Link>
          ) : (
            <div className="w-7 h-7" />
          )}
        </div>
      )}

      <div className="space-y-0.5 max-w-[78%] md:max-w-[68%]">
        {/* Name (others only, no time) */}
        {!isMe && !isGrouped && (
          <div className="flex items-center gap-1.5 text-[9px] text-white/30 px-1 justify-start">
            <Link
              to={`/profile/${msg.username}`}
              className="font-semibold text-white/50 hover:text-primary transition-colors truncate max-w-[100px]"
              onClick={(e) => e.stopPropagation()}
            >
              @{msg.username}
            </Link>
          </div>
        )}

        <div className={`flex items-center gap-1.5 max-w-full ${isMe ? "flex-row-reverse" : "flex-row"}`}>
          {/* ── Bubble wrapper ── */}
          <div className="relative max-w-full" ref={bubbleRef}>
            {/* ══ PORTAL POPUPS — rendered inside .chatroom-root so they stack correctly on mobile WebViews ══ */}
            {isThisDragged &&
              popupAnchor &&
              createPortal(
                <div
                  style={{
                    position: "fixed",
                    inset: 0,
                    zIndex: 99999,
                    pointerEvents: "auto",
                    transform: "translate3d(0, 0, 0)",
                    WebkitTransform: "translate3d(0, 0, 0)",
                  }}
                  onPointerDown={(e) => {
                    if (e.target === e.currentTarget) {
                      e.stopPropagation();
                      if (!dragLockRef?.current) onExitDrag();
                    }
                  }}
                  onTouchStart={(e) => {
                    if (e.target === e.currentTarget) {
                      e.stopPropagation();
                      if (!dragLockRef?.current) onExitDrag();
                    }
                  }}
                  onClick={(e) => {
                    if (e.target === e.currentTarget) {
                      e.stopPropagation();
                      if (!dragLockRef?.current) onExitDrag();
                    }
                  }}
                >
                  {/* ── LAYER 1: Reaction bar OR full picker ── */}
                  <AnimatePresence mode="wait">
                    {reactionView === "bar" ? (
                      <EmojiBar
                        key="bar"
                        emojiBarRef={emojiBarRef}
                        quickEmojis={quickEmojis}
                        reactions={reactions}
                        userId={userId}
                        popupAnchor={popupAnchor}
                        onToggleReaction={onToggleReaction}
                        onExitDrag={onExitDrag}
                        onLockDrag={onLockDrag}
                        onOpenPicker={() => setReactionView("picker")}
                        dragViewMode={dragViewMode}
                        msgId={msg.$id}
                      />
                    ) : (
                      <EmojiPicker
                        key="picker"
                        popupAnchor={popupAnchor}
                        reactions={reactions}
                        userId={userId}
                        searchQuery={searchQuery}
                        setSearchQuery={setSearchQuery}
                        onToggleReaction={onToggleReaction}
                        onExitDrag={onExitDrag}
                        onLockDrag={onLockDrag}
                        onBack={() => setReactionView("bar")}
                        dragViewMode={dragViewMode}
                        msgId={msg.$id}
                      />
                    )}
                  </AnimatePresence>

                  {/* ── LAYER 2: Context menu ── */}
                  <AnimatePresence>
                    <MessageContextMenu
                      popupAnchor={popupAnchor}
                      emojiBarHeight={emojiBarHeight}
                      dragViewMode={dragViewMode}
                      reactionView={reactionView}
                      isMe={isMe}
                      isAdmin={isAdmin}
                      imgSrc={imgSrc}
                      reactions={reactions}
                      onReply={onReply}
                      onEdit={onEdit}
                      onCopy={() => {}}
                      onSeeReactions={onSeeReactions}
                      onDelete={onDeleteConfirm}
                      onExitDrag={onExitDrag}
                      onLockDrag={onLockDrag}
                      msg={msg}
                    />
                  </AnimatePresence>
                </div>,
                document.querySelector(".chatroom-root") || document.body
              )}

            {/* ══ LAYER 3: Draggable Container ══ */}
            <motion.div
              drag="x"
              dragDirectionLock
              dragConstraints={isMe ? { left: -45, right: 0 } : { left: 0, right: 45 }}
              dragElastic={0.15}
              style={{ x: dragX, touchAction: "pan-y" }}
              onDragEnd={(event, info) => {
                const threshold = isMe ? -30 : 30;
                const triggered = isMe ? info.offset.x < threshold : info.offset.x > threshold;

                if (triggered) {
                  onReply({ id: msg.$id, username: msg.username, text: msg.message });
                  if (navigator.vibrate) {
                    navigator.vibrate(10);
                  }
                }
                // Explicitly animate dragX back to 0 smoothly with standard spring snaps
                animate(dragX, 0, { type: "spring", stiffness: 600, damping: 30 });
              }}
              className="relative max-w-full"
            >
              {/* Swipe Reply Arrow */}
              <motion.div
                style={{
                  opacity: arrowOpacity,
                  scale: arrowScale,
                }}
                className={`absolute top-1/2 -translate-y-1/2 pointer-events-none z-10
                  flex items-center justify-center w-5.5 h-5.5 rounded-full
                  bg-white/5 border border-white/10 text-primary
                  ${isMe ? "-right-7" : "-left-7"}`}
              >
                {isMe ? (
                  <CornerUpLeft className="w-3 h-3 scale-x-[-1]" />
                ) : (
                  <CornerUpLeft className="w-3 h-3" />
                )}
              </motion.div>

              {/* Bubble body */}
              <motion.div
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                onTouchCancel={handleTouchEnd}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                onClick={handleClick}
                animate={{
                  scale: lifted ? 1.04 : isPressing ? 1.04 : 1,
                  y: lifted ? -4 : isPressing ? -2 : 0,
                }}
                transition={{ type: "spring", stiffness: 450, damping: 28 }}
                style={{
                  touchAction: "pan-y",
                  boxShadow: lifted
                    ? isMe
                      ? "0 8px 32px rgba(220,38,38,0.25)"
                      : "0 8px 32px rgba(0,0,0,0.4)"
                    : "none",
                }}
                className={`relative cursor-pointer text-sm max-w-full
                flex flex-col gap-1 select-none touch-pan-y
                ${
                  isImgOnly
                    ? "p-0.5 bg-transparent border-0 rounded-2xl overflow-hidden"
                    : isEmojiOnly
                    ? "p-1 bg-transparent border-0"
                    : isMe
                    ? isUrlOnly
                      ? "p-0 bg-transparent border-0 rounded-2xl rounded-br-sm overflow-hidden"
                      : `px-3 pt-2 pb-3 bg-primary border border-primary/30 text-primary-foreground rounded-2xl rounded-br-sm overflow-hidden`
                    : isUrlOnly
                    ? "p-0 bg-transparent border-0 rounded-2xl rounded-bl-sm overflow-hidden"
                    : `px-3 pt-2 pb-3 bg-white/[0.07] border border-white/[0.06] text-white rounded-2xl rounded-bl-sm overflow-hidden`
                }
                ${isHighlighted ? "ring-2 ring-primary/60 ring-offset-1 ring-offset-black rounded-2xl" : ""}
              `}
              >
                {/* Reply preview */}
                {hasReply && (() => {
                   // Detect if the quoted message was media-only
                   const replyImgMatches = msg.reply_to_msg
                     ? [...(msg.reply_to_msg.matchAll?.(/https?:\/\/\S+\.(?:jpg|jpeg|png|gif|webp|avif)[^\s"]*/gi) || [])]
                         .map(m => m[0])
                     : [];
                   // Also check if reply_to_msg is empty (media-only message stores blank text)
                   const replyIsMedia = replyImgMatches.length > 0 || !msg.reply_to_msg?.trim();

                   // Try to extract image src from the parent message content if reply_to_msg is blank
                   // We store reply_to_msg as stripHtml(text) so images come through as empty string
                   // Use reply_to_img if available, otherwise fall back to first img in reply_to_msg
                   const replyThumbSrc = msg.reply_to_img || replyImgMatches[0] || null;

                   return (
                     <div
                       onClick={(e) => {
                         e.stopPropagation();
                         onScrollToQuote(msg.reply_to_id);
                       }}
                       className={`border-l-2 rounded-r-md text-[10px] cursor-pointer transition-colors overflow-hidden
                       ${
                         isMe
                           ? "border-white/40 bg-black/15 hover:bg-black/25 text-white/70"
                           : "border-primary/50 bg-primary/[0.08] hover:bg-primary/[0.14] text-white/50"
                       }`}
                     >
                       {replyThumbSrc ? (
                         // Media reply — show thumbnail + username
                         <div className="flex items-center gap-2 pl-2 py-1 pr-1">
                           <div className="flex-1 min-w-0">
                             <p className={`font-bold text-[9px] mb-0.5 ${isMe ? "text-white/80" : "text-primary"}`}>
                               @{msg.reply_to_user}
                             </p>
                             <p className="text-[9px] text-white/40 italic">Photo</p>
                           </div>
                           <div className="w-10 h-10 rounded-lg overflow-hidden bg-white/5 shrink-0">
                             <img
                               src={replyThumbSrc}
                               alt=""
                               className="w-full h-full object-cover"
                               loading="lazy"
                             />
                           </div>
                         </div>
                       ) : (
                         // Text reply — existing layout
                         <div className="pl-2 py-1 space-y-0.5">
                           <p className={`font-bold text-[9px] ${isMe ? "text-white/80" : "text-primary"}`}>
                             @{msg.reply_to_user}
                           </p>
                           <p className="truncate max-w-[180px] italic">
                             {msg.reply_to_msg || "Message"}
                           </p>
                         </div>
                       )}
                     </div>
                   );
                 })()}

                {/* Images */}
                {imgSrc &&
                  (imgMatches.length > 1 ? (
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!isThisDragged) {
                          onImageClick({
                            src: imgMatches[0],
                            images: imgMatches,
                            senderName: msg.username,
                            senderAvatar: msg.avatar_url,
                            sentTime: msg.created_at,
                          });
                        }
                      }}
                      className="relative w-[180px] h-[240px] sm:w-[200px] sm:h-[260px] select-none group/stack my-1"
                    >
                      {imgMatches.slice(0, 3).reverse().map((img, revIdx) => {
                        const idx = imgMatches.slice(0, 3).length - 1 - revIdx;
                        let rotation = "0deg";
                        let transformX = "0px";
                        let transformY = "0px";
                        let scale = "1";

                        if (idx === 1) {
                          rotation = "-6deg";
                          transformX = "-15px";
                          transformY = "2px";
                          scale = "0.96";
                        } else if (idx === 2) {
                          rotation = "6deg";
                          transformX = "15px";
                          transformY = "2px";
                          scale = "0.96";
                        }

                        return (
                          <div
                            key={img}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!isThisDragged) {
                                onImageClick({
                                  src: img,
                                  images: imgMatches,
                                  senderName: msg.username,
                                  senderAvatar: msg.avatar_url,
                                  sentTime: msg.created_at,
                                });
                              }
                            }}
                            style={{
                              zIndex: 10 - idx,
                              transform: `translate3d(${transformX}, ${transformY}, 0) scale(${scale}) rotate(${rotation})`,
                              transition: "transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)",
                            }}
                            className={`absolute inset-0 w-full h-full rounded-2xl overflow-hidden border border-white/10 shadow-[0_4px_16px_rgba(0,0,0,0.4)] bg-zinc-950 origin-bottom
                              ${idx === 0 ? "group-hover/stack:-translate-y-1 group-hover/stack:rotate-1" : ""}
                              ${
                                idx === 1
                                  ? "group-hover/stack:translate-x-[-25px] group-hover/stack:translate-y-[-2px] group-hover/stack:-rotate-[10deg] group-hover/stack:scale-[0.98]"
                                  : ""
                              }
                              ${
                                idx === 2
                                  ? "group-hover/stack:translate-x-[25px] group-hover/stack:translate-y-[-2px] group-hover/stack:rotate-[10deg] group-hover/stack:scale-[0.98]"
                                  : ""
                              }
                            `}
                          >
                            <img
                              src={img}
                              alt={`Shared ${idx + 1}`}
                              className="w-full h-full object-cover select-none pointer-events-none"
                              loading="lazy"
                              draggable={false}
                            />
                            {idx === 0 && (
                              <div className="absolute inset-0 bg-black/0 group-hover/stack:bg-black/20 transition-all flex items-center justify-center">
                                <ZoomIn className="h-6 w-6 text-white opacity-0 group-hover/stack:opacity-100 transition-opacity drop-shadow-lg" />
                              </div>
                            )}
                          </div>
                        );
                      })}

                      <div className="absolute top-2.5 right-2.5 z-25 bg-black/70 backdrop-blur-md border border-white/10 text-white font-bold text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-full flex items-center gap-1 select-none shadow-md">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-3 w-3 text-white/80"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="2.5"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                          />
                        </svg>
                        <span>{imgMatches.length} Photos</span>
                      </div>

                      {/* Sending overlay on stack */}
                      {msg.sending && (
                        <div className="absolute inset-0 z-30 rounded-2xl bg-black/30 flex items-end justify-end p-2.5 pointer-events-none">
                          <div className="w-6 h-6 rounded-full bg-black/60 backdrop-blur-sm flex items-center justify-center">
                            <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
                              <circle
                                cx="12" cy="12" r="9"
                                stroke="white"
                                strokeWidth="2.5"
                                strokeOpacity="0.25"
                              />
                              <path
                                d="M12 3 A9 9 0 0 1 21 12"
                                stroke="white"
                                strokeWidth="2.5"
                                strokeLinecap="round"
                                fill="none"
                              />
                            </svg>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!isThisDragged && !msg.sending) {
                          onImageClick({
                            src: imgSrc,
                            senderName: msg.username,
                            senderAvatar: msg.avatar_url,
                            sentTime: msg.created_at,
                          });
                        }
                      }}
                      className="relative group/img block rounded-xl overflow-hidden"
                    >
                      <div style={{
                        aspectRatio: (aspectW && aspectH) ? `${aspectW}/${aspectH}` : "4 / 3",
                        maxHeight: 280,
                        maxWidth: 220,
                        width: 220,
                        background: "rgba(255,255,255,0.05)",
                        borderRadius: 12,
                        overflow: "hidden"
                      }}>
                        <img
                          src={imgSrc}
                          alt="Shared"
                          className="w-full h-full object-cover block select-none pointer-events-none transition-opacity duration-300"
                          style={{
                            opacity: msg.sending ? 0.6 : 1,
                            WebkitUserDrag: "none",
                            WebkitTouchCallout: "none",
                            userSelect: "none"
                          }}
                          loading="lazy"
                          draggable={false}
                          onLoad={() => {
                            const container = scrollContainerRef?.current;
                            if (container) {
                              const { scrollTop, scrollHeight, clientHeight } = container;
                              const isNearBottom = scrollHeight - scrollTop - clientHeight < 150;
                              if (isNearBottom) {
                                requestAnimationFrame(() => {
                                  messagesEndRef?.current?.scrollIntoView({ behavior: "instant", block: "end" });
                                });
                              }
                            }
                          }}
                        />
                      </div>

                      {/* Sending overlay — spinner in bottom-right corner like Instagram */}
                      {msg.sending && (
                        <div className="absolute inset-0 rounded-xl flex items-end justify-end p-2 pointer-events-none">
                          <div className="w-6 h-6 rounded-full bg-black/60 backdrop-blur-sm flex items-center justify-center">
                            <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
                              <circle
                                cx="12" cy="12" r="9"
                                stroke="white"
                                strokeWidth="2.5"
                                strokeOpacity="0.25"
                              />
                              <path
                                d="M12 3 A9 9 0 0 1 21 12"
                                stroke="white"
                                strokeWidth="2.5"
                                strokeLinecap="round"
                                fill="none"
                              />
                            </svg>
                          </div>
                        </div>
                      )}

                      {/* Hover zoom — only when not sending */}
                      {!msg.sending && (
                        <div className="absolute inset-0 bg-black/0 group-hover/img:bg-black/30 transition-all rounded-xl hidden md:flex items-center justify-center">
                          <ZoomIn className="h-6 w-6 text-white opacity-0 group-hover/img:opacity-100 transition-opacity drop-shadow-lg" />
                        </div>
                      )}
                    </button>
                  ))}

                {/* Text content */}
                {!isImgOnly && !imgSrc && (
                  isEmojiOnly ? (
                    (() => {
                      const emojiCount = (
                        rawText.trim().match(/\p{Emoji_Presentation}|\p{Extended_Pictographic}/gu) || []
                      ).length;
                      let fontSize = "2.2rem";
                      if (emojiCount === 1) fontSize = "3.5rem";
                      else if (emojiCount === 2) fontSize = "2.8rem";
                      return (
                        <p
                          className="leading-none whitespace-pre-wrap"
                          style={{ fontSize, lineHeight: 1.15 }}
                        >
                          {rawText}
                        </p>
                      );
                    })()
                  ) : isUrlOnly ? null : (
                    <p className="text-xs leading-relaxed whitespace-pre-wrap break-words">
                      {renderMessageText(msg.message)}
                    </p>
                  )
                )}
                {imgSrc && !isImgOnly && (
                  <p className="text-xs leading-relaxed whitespace-pre-wrap break-words mt-1">
                    {renderMessageText(stripHtml(msg.message.replace(/<p><img[^>]*><\/p>/g, "")).trim())}
                  </p>
                )}

                {!imgSrc && <MessageEmbeds text={msg.message} />}
              </motion.div>

              {/* Reactions overlay badge */}
              {reactions.length > 0 && (
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    onSeeReactions(msg.$id);
                  }}
                  className={`absolute z-20 -bottom-2.5
                  flex items-center gap-1
                  bg-[#1e1e20] border border-white/[0.10] hover:border-white/25
                  px-1.5 py-0.5 rounded-full shadow-lg
                  cursor-pointer hover:scale-105 active:scale-95 transition-all
                  text-xs select-none text-white/90
                  ${isMe ? "left-3" : "right-3"}`}
                >
                  <span className="drop-shadow-sm select-none text-sm leading-none">
                    {reactions[0]?.emoji}
                  </span>
                  {reactions.length > 1 && (
                    <span className="text-[10px] font-semibold text-white/55 pl-0.5 select-none">
                      +{reactions.length - 1}
                    </span>
                  )}
                </div>
              )}
            </motion.div>
          </div>

          {/* Desktop action strips on hover */}
          <div
            className={`hidden md:flex opacity-0 group-hover:opacity-100 items-center gap-0.5
            transition-all duration-150 shrink-0 self-center
            ${isMe ? "flex-row-reverse" : "flex-row"}`}
          >
            <button
              onClick={(e) => {
                e.stopPropagation();
                onReply({ id: msg.$id, username: msg.username, text: msg.message });
              }}
              className="p-1.5 rounded-lg text-white/30 hover:text-white hover:bg-white/[0.08] transition-all"
            >
              <CornerUpLeft className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEnterDrag(msg.$id, "reactions");
              }}
              className="p-1.5 rounded-lg text-white/30 hover:text-white hover:bg-white/[0.08] transition-all"
              title="React to message"
            >
              <Smile className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEnterDrag(msg.$id, "options");
              }}
              className="p-1.5 rounded-lg text-white/30 hover:text-white hover:bg-white/[0.08] transition-all"
              title="Message options"
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Tapped Timestamp display */}
        <AnimatePresence>
          {showLocalTime && (
            <motion.div
              initial={{ opacity: 0, height: 0, marginTop: 0 }}
              animate={{ opacity: 1, height: "auto", marginTop: 3 }}
              exit={{ opacity: 0, height: 0, marginTop: 0 }}
              style={{ overflow: "hidden" }}
              className={`text-[8.5px] font-bold text-white/25 px-1 select-none ${
                isMe ? "text-right" : "text-left"
              }`}
            >
              {time}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Edited label */}
        {isEdited && (
          <div
            className={`text-[10px] text-white/40 font-medium italic mt-1 px-1 select-none ${
              isMe ? "text-right" : "text-left"
            }`}
          >
            (edited)
          </div>
        )}

        {/* Seen avatars list */}
        {isMe && seenByList?.length > 0 && (
          <div className="relative pr-1">
            <SeenAvatars seenBy={seenByList} currentUserId={userId} />
          </div>
        )}


      </div>
    </div>
  );
});

// Custom comparator for custom React.memo wrapper
export const compareMessageBubble = (prev, next) => {
  // Primitives
  if (prev.isMe !== next.isMe) return false;
  if (prev.isAdmin !== next.isAdmin) return false;
  if (prev.userId !== next.userId) return false;
  if (prev.isHighlighted !== next.isHighlighted) return false;
  if (prev.isThisDragged !== next.isThisDragged) return false;
  if (prev.dragViewMode !== next.dragViewMode) return false;
  if (prev.isGrouped !== next.isGrouped) return false;
  if (prev.isLastInGroup !== next.isLastInGroup) return false;

  // Msg details
  if (prev.msg.$id !== next.msg.$id) return false;
  if (prev.msg.$updatedAt !== next.msg.$updatedAt) return false;
  if (prev.msg.message !== next.msg.message) return false;
  if (prev.msg.edited !== next.msg.edited) return false;
  if (prev.msg.is_edited !== next.msg.is_edited) return false;
  if (prev.msg.sending !== next.msg.sending) return false;
  if (prev.msg.reply_to_img !== next.msg.reply_to_img) return false;

  // Key-based comparisons
  if (prev.reactionsKey !== next.reactionsKey) return false;
  if (prev.seenByListKey !== next.seenByListKey) return false;

  return true;
};

export const MessageBubbleMemo = memo(MessageBubble, compareMessageBubble);
