import React, { useState } from "react";
import { X } from "lucide-react";
import { createPortal } from "react-dom";

/**
 * Minimal media attachment renderer aligned to Unizuya dark aesthetic
 * @param {object} param0
 * @param {string} [param0.gifUrl]
 * @param {string} [param0.imageUrl]
 * @param {boolean} [param0.deleted]
 * @param {number} [param0.maxWidth]
 * @returns {React.ReactElement}
 */
export function ReplyMedia({ gifUrl = null, imageUrl = null, deleted = false, maxWidth = 320 }) {
  const [lightboxOpen, setLightboxOpen] = useState(false);

  if (deleted || (!gifUrl && !imageUrl)) return null;

  return (
    <>
      <div
        className="mt-2 rounded-lg overflow-hidden group/media cursor-pointer"
        style={{ maxWidth, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}
      >
        {gifUrl && (
          <div className="relative">
            <img
              src={gifUrl}
              alt="GIF"
              className="w-full h-auto block"
              loading="lazy"
            />
            <span
              className="absolute bottom-1.5 left-1.5 px-1 rounded text-[8px] font-mono font-bold tracking-widest uppercase"
              style={{ background: "rgba(0,0,0,0.55)", color: "rgba(255,255,255,0.45)" }}
            >
              GIF
            </span>
          </div>
        )}

        {imageUrl && !gifUrl && (
          <div
            className="relative overflow-hidden"
            onClick={() => setLightboxOpen(true)}
          >
            <img
              src={imageUrl}
              alt="Attachment"
              className="w-full h-auto block transition-transform duration-300 group-hover/media:scale-[1.015]"
              loading="lazy"
            />
            {/* subtle hover overlay */}
            <div className="absolute inset-0 bg-black/0 group-hover/media:bg-black/20 transition-colors duration-200" />
          </div>
        )}
      </div>

      {/* Lightbox */}
      {lightboxOpen && imageUrl && createPortal(
        <div
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-[9999] flex items-center justify-center p-6"
          style={{
            background: "rgba(0,0,0,0.88)",
            backdropFilter: "blur(8px)",
            animation: "lbFadeIn 0.18s ease",
            paddingTop: "calc(24px + env(safe-area-inset-top, 0px))",
          }}
        >
          <style>{`
            @keyframes lbFadeIn {
              from { opacity: 0; }
              to { opacity: 1; }
            }
            @keyframes lbScaleIn {
              from { opacity: 0; transform: scale(0.96); }
              to { opacity: 1; transform: scale(1); }
            }
          `}</style>

          <button
            onClick={() => setLightboxOpen(false)}
            className="absolute right-4 p-1.5 rounded-lg transition-colors cursor-pointer"
            style={{
              top: "calc(16px + env(safe-area-inset-top, 0px))",
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.08)",
              color: "rgba(255,255,255,0.45)",
            }}
            onMouseEnter={e => e.currentTarget.style.color = "rgba(255,255,255,0.85)"}
            onMouseLeave={e => e.currentTarget.style.color = "rgba(255,255,255,0.45)"}
          >
            <X size={16} />
          </button>

          <img
            src={imageUrl}
            alt="Full size"
            className="max-w-full max-h-[85vh] object-contain rounded-lg select-none"
            style={{
              border: "1px solid rgba(255,255,255,0.06)",
              boxShadow: "0 25px 60px rgba(0,0,0,0.6)",
              animation: "lbScaleIn 0.2s cubic-bezier(0.16,1,0.3,1) forwards",
            }}
            onClick={e => e.stopPropagation()}
          />
        </div>,
        document.body
      )}
    </>
  );
}

export default ReplyMedia;