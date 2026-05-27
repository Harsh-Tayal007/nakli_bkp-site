import React, { useState } from "react";
import { X, Flag, Loader2 } from "lucide-react";
import { createReport } from "@/services/forum/reportService";
import { useAuthStore } from "@/store/useAuthStore";

const REPORT_REASONS = [
  "Spam / Advertising",
  "Harassment / Hate Speech",
  "Nudity / NSFW Content",
  "Spoilers / Off-Topic",
  "Copyright Violation"
];

/**
 * Obsidian-themed complaint submission modal for threads and comments
 * @param {object} param0
 * @param {boolean} param0.isOpen
 * @param {function} param0.onClose
 * @param {object} param0.target
 * @returns {React.ReactElement}
 */
export function ReportModal({ isOpen, onClose, target }) {
  /*
   * target = {
   *   targetType: 'reply' | 'thread',
   *   targetId,
   *   targetAuthorId,
   *   targetAuthorUsername,
   *   contentPreview,
   *   threadId,
   * }
   */
  const { user, profile } = useAuthStore();
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  if (!user) {
    return (
      <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/80 backdrop-blur-sm px-4">
        <div className="w-full max-w-md rounded-2xl bg-[#111113] border border-zinc-800 shadow-2xl p-6 relative text-center space-y-4 animate-in fade-in zoom-in-95 duration-200">
          <div className="flex justify-center text-rose-500">
            <Flag size={32} className="animate-bounce" />
          </div>
          <h3 className="font-heading font-extrabold text-xs uppercase tracking-widest text-white">
            Authentication Required
          </h3>
          <p className="text-xs text-zinc-500 font-body">
            You must be logged in to file a moderation complaint.
          </p>
          <div className="flex justify-center pt-2">
            <button
              onClick={handleClose}
              className="px-4 py-1.5 rounded-xl bg-zinc-900 border border-zinc-850 hover:border-zinc-700 text-zinc-300 hover:text-white text-xs font-semibold transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async () => {
    if (!reason) {
      setError("Please select a reason.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await createReport({
        reporterId: user.$id,
        targetId: target.targetId,
        targetType: target.targetType,
        reason: reason + (details.trim() ? `: ${details.trim()}` : ""),
        contentSnippet: target.contentPreview ?? "",
        authorName: target.targetAuthorUsername ?? "unknown",
        reporterName: profile?.username || user?.name || "anonymous",
      });
      setDone(true);
    } catch (e) {
      if (e.message === "ALREADY_REPORTED") {
        setError("You have already filed a pending report on this item.");
      } else {
        setError(e.message || "Failed to submit report.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setReason("");
    setDetails("");
    setDone(false);
    setError("");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/80 backdrop-blur-sm px-4">
      <div className="w-full max-w-md rounded-2xl bg-[#111113] border border-zinc-800 shadow-2xl p-6 relative">
        {/* Header */}
        <div className="flex items-center justify-between mb-5 border-b border-zinc-900 pb-3">
          <div className="flex items-center gap-2">
            <Flag size={15} className="text-rose-500" />
            <span className="font-heading font-extrabold uppercase tracking-widest text-zinc-300 text-xs">
              Report Content
            </span>
          </div>
          <button
            onClick={handleClose}
            className="text-zinc-500 hover:text-white transition p-1.5 rounded-lg hover:bg-zinc-900/60 border border-transparent hover:border-zinc-800 cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {done ? (
          <div className="text-center py-6 space-y-3">
            <div className="w-12 h-12 rounded-full bg-green-500/10 border border-green-500/20 flex items-center justify-center mx-auto mb-3">
              <Flag size={18} className="text-green-500" />
            </div>
            <p className="text-green-400 font-bold uppercase tracking-wider text-xs">
              Report Submitted
            </p>
            <p className="text-zinc-500 text-xs font-body">
              Our moderation team will review it shortly.
            </p>
            <button
              onClick={handleClose}
              className="mt-4 px-4 py-1.5 rounded-xl bg-zinc-900 border border-zinc-850 hover:border-zinc-700 text-zinc-300 hover:text-white text-xs font-semibold transition cursor-pointer"
            >
              Close
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Reason Chips */}
            <div>
              <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-zinc-500 mb-2.5">
                Select a reason
              </p>
              <div className="flex flex-wrap gap-2">
                {REPORT_REASONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setReason(r)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer
                      ${reason === r
                        ? "bg-rose-500/10 border-rose-500/30 text-rose-400 font-bold"
                        : "border-zinc-850 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300 bg-zinc-950/45"
                      }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Details */}
            <div>
              <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-zinc-500 mb-1.5">
                Additional details (optional)
              </p>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Any extra context for moderators..."
                maxLength={300}
                rows={3}
                className="w-full rounded-xl bg-zinc-950/60 border border-zinc-850 px-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-rose-500/30 transition resize-none font-body"
              />
            </div>

            {/* Content Preview */}
            {target?.contentPreview && (
              <div className="rounded-xl bg-zinc-950/20 border border-zinc-900 px-3.5 py-2.5">
                <p className="text-[9px] font-mono uppercase tracking-widest text-zinc-600 mb-1">
                  Reported Content Preview
                </p>
                <p className="text-xs text-zinc-500 line-clamp-2 italic font-body">
                  "{target.contentPreview}"
                </p>
              </div>
            )}

            {error && <p className="text-rose-500 text-xs font-body">{error}</p>}

            {/* Footer Buttons */}
            <div className="flex gap-2 pt-1 border-t border-zinc-900/60">
              <button
                type="button"
                onClick={handleClose}
                className="flex-1 py-2 rounded-xl border border-zinc-850 text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/40 text-xs font-bold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={loading || !reason}
                className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 disabled:hover:bg-rose-600 text-white text-xs font-extrabold uppercase tracking-widest transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {loading && <Loader2 size={13} className="animate-spin" />}
                <span>Submit Report</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default ReportModal;
