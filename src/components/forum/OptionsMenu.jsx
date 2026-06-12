import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Edit2, Trash2, Pin, PinOff, AlertTriangle, ChevronsDownUp, Copy, Link, Flag, Shield } from "lucide-react";
import { useToast } from "@/context/ToastContext";
import { getSiteUrl } from "@/utils/url";

/**
 * Minimal options dropdown for replies — Unizuya dark charcoal aesthetic
 * @param {object} param0
 * @param {object}   param0.reply
 * @param {string}   param0.authorName
 * @param {boolean}  param0.isOwn
 * @param {boolean}  param0.canPin
 * @param {boolean}  param0.canAdminDelete
 * @param {function} param0.onPin
 * @param {object}   param0.anchorRef      - ref of the ⋯ button
 * @param {function} param0.onCollapse
 * @param {function} param0.onDelete
 * @param {function} param0.onEdit
 * @param {function} param0.onClose
 * @param {function} param0.onReport
 * @param {string}   param0.threadId
 * @returns {React.ReactElement}
 */
export function OptionsMenu({
  reply,
  authorName,
  isOwn,
  canPin,
  canAdminDelete,
  onPin,
  anchorRef,
  onCollapse,
  onDelete,
  onEdit,
  onClose,
  onReport,
  threadId,
}) {
  const menuRef = useRef(null);
  const { showSuccess } = useToast();
  const isPinned = reply?.isPinned === true;
  const isDeleted = reply?.deleted === true;

  // 15-minute edit window
  const canEdit = (() => {
    if (!isOwn || isDeleted) return false;
    const created = new Date(reply?.$createdAt).getTime();
    return Date.now() - created <= 15 * 60 * 1000;
  })();

  const canDelete = !isDeleted && (isOwn || canAdminDelete);

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target) &&
        anchorRef?.current &&
        !anchorRef.current.contains(e.target)
      ) {
        onClose?.();
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose, anchorRef]);

  // Viewport-relative boundary checking & positioning
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!anchorRef?.current) return;

    const updatePos = () => {
      const anchorEl = anchorRef.current;
      const menuEl = menuRef.current;
      if (!anchorEl || !menuEl) return;

      const r = anchorEl.getBoundingClientRect();
      const menuW = menuEl.offsetWidth || 148;
      const menuH = menuEl.offsetHeight || 180;
      const padding = 8;

      // Align right edge of menu with right edge of anchor by default
      let left = r.right - menuW;
      left = Math.max(padding, Math.min(left, window.innerWidth - menuW - padding));

      // Try placing below anchor first
      let top = r.bottom + 4;
      if (top + menuH > window.innerHeight - padding) {
        // If it overflows bottom, try placing above anchor
        const topAbove = r.top - menuH - 4;
        if (topAbove >= padding) {
          top = topAbove;
        } else {
          // If both overflow, place it wherever it fits best within screen limits
          top = Math.max(padding, Math.min(top, window.innerHeight - menuH - padding));
        }
      }

      setPos({ top, left });
      setReady(true);
    };

    updatePos();

    const observer = new MutationObserver(updatePos);
    if (menuRef.current) {
      observer.observe(menuRef.current, { attributes: true, childList: true, subtree: true });
    }

    window.addEventListener("scroll", updatePos, true);
    window.addEventListener("resize", updatePos);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", updatePos, true);
      window.removeEventListener("resize", updatePos);
    };
  }, [anchorRef]);

  const handleCopyText = () => {
    const plainText = reply?.content ? reply.content.replace(/<[^>]+>/g, "") : "";
    navigator.clipboard.writeText(plainText);
    showSuccess("Comment text copied to clipboard!");
    onClose?.();
  };

  const handleShareComment = () => {
    const link = `${getSiteUrl()}/forum/${threadId}?focus=${reply?.$id}`;
    window.dispatchEvent(new CustomEvent("trigger-share-modal", {
      detail: { url: link, title: `Comment by @${authorName || reply?.username || "Anonymous"}`, type: "forum-reply" }
    }));
    onClose?.();
  };

  const item = (icon, label, onClick, colorType = "default") => {
    let defaultColor = "rgba(255,255,255,0.45)";
    let hoverColor = "rgba(255,255,255,0.8)";
    let hoverBg = "rgba(255,255,255,0.04)";

    if (colorType === "danger" || colorType === "red") {
      defaultColor = "rgba(239,68,68,0.75)";
      hoverColor = "rgba(239,68,68,1)";
      hoverBg = "rgba(239,68,68,0.06)";
    } else if (colorType === "orange") {
      defaultColor = "rgba(249,115,22,0.75)";
      hoverColor = "rgba(249,115,22,1)";
      hoverBg = "rgba(249,115,22,0.06)";
    }

    return (
      <button
        onClick={onClick}
        className="flex items-center gap-2.5 w-full px-3 py-2 text-xs transition-colors cursor-pointer text-left"
        style={{
          color: defaultColor,
          background: "transparent",
        }}
        onMouseEnter={e => {
          e.currentTarget.style.background = hoverBg;
          e.currentTarget.style.color = hoverColor;
        }}
        onMouseLeave={e => {
          e.currentTarget.style.background = "transparent";
          e.currentTarget.style.color = defaultColor;
        }}
      >
        {icon}
        <span>{label}</span>
      </button>
    );
  };

  const sep = () => (
    <div style={{ height: 1, background: "rgba(255,255,255,0.05)", margin: "2px 0" }} />
  );

  return createPortal(
    <div
      ref={menuRef}
      className="fixed z-[10002] py-1 rounded-xl overflow-hidden select-none"
      style={{
        left: pos.left,
        top: pos.top,
        minWidth: 148,
        background: "#111113",
        border: "1px solid rgba(255,255,255,0.07)",
        boxShadow: "0 12px 32px rgba(0,0,0,0.6)",
        opacity: ready ? 1 : 0,
        visibility: ready ? "visible" : "hidden",
        pointerEvents: ready ? "auto" : "none",
        transform: ready ? "scale(1)" : "scale(0.96) translateY(-4px)",
        transition: "opacity 100ms ease, transform 100ms ease, visibility 100ms ease",
      }}
    >
      {!isDeleted && item(<Copy size={12} />, "Copy text", handleCopyText)}
      {!isDeleted && item(<Link size={12} />, "Share comment", handleShareComment)}
      {onCollapse && item(<ChevronsDownUp size={12} />, "Collapse thread", () => { onCollapse?.(); onClose?.(); })}

      {/* Separator only if we have visible items below */}
      {!isDeleted && (canEdit || canPin || (!isOwn && onReport) || canDelete) && sep()}

      {canEdit && item(<Edit2 size={12} />, "Edit comment", () => { onEdit?.(); onClose?.(); })}
      {canPin && item(
        isPinned ? <PinOff size={12} /> : <Pin size={12} />,
        isPinned ? "Unpin comment" : "Pin to top",
        () => { onPin?.(); onClose?.(); }
      )}
      {!isOwn && onReport && (
        (canAdminDelete) ? (
          item(<Flag size={12} />, "Report", () => { onReport?.(); onClose?.(); }, "red")
        ) : (
          item(<AlertTriangle size={12} />, "Report comment", () => { onReport?.(); onClose?.(); })
        )
      )}

      {canDelete && (
        (canAdminDelete && !isOwn) ? (
          item(
            <Shield size={12} />,
            "Remove (mod)",
            () => {
              onDelete?.();
              onClose?.();
            },
            "orange"
          )
        ) : (
          item(
            <Trash2 size={12} />,
            "Delete comment",
            () => {
              onDelete?.();
              onClose?.();
            },
            "danger"
          )
        )
      )}
    </div>,
    document.body
  );
}

export default OptionsMenu;