import React, { useState } from "react";
import { useFlairs } from "@/hooks/forum/useFlairs";
import { createThread } from "@/services/forum/threadService";
import { useToast } from "@/context/ToastContext";
import { motion, AnimatePresence } from "framer-motion";
import { X, MessageSquare, Loader2, Tag, AlertCircle } from "lucide-react";

/**
 * Premium glassmorphic compose thread modal popup
 * @param {object} param0
 * @param {boolean} param0.open
 * @param {function} param0.onClose
 * @param {string} param0.currentUserId
 * @param {function} [param0.onSuccess]
 * @returns {React.ReactElement}
 */
export function CreateThreadModal({ open, onClose, currentUserId, onSuccess = null }) {
  const { flairs, loading: loadingFlairs } = useFlairs();
  const { showSuccess, showError } = useToast();

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selectedFlairId, setSelectedFlairId] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!currentUserId) {
      showError("Please sign in first.");
      return;
    }
    if (!title.trim()) {
      showError("Discussion title is required.");
      return;
    }
    if (title.trim().length > 200) {
      showError("Title cannot exceed 200 characters.");
      return;
    }
    if (content.length > 10000) {
      showError("Content cannot exceed 10,000 characters.");
      return;
    }

    setSaving(true);
    try {
      await createThread({
        title: title.trim(),
        content: content.trim() || null,
        flairId: selectedFlairId || null,
        authorId: currentUserId,
      });

      showSuccess("Discussion thread created successfully! 🔥");
      setTitle("");
      setContent("");
      setSelectedFlairId("");
      
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      showError(err.message || "Failed to create discussion.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="modal-overlay"
          style={{ zIndex: 9990 }}
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.94, opacity: 0 }}
            className="modal-box"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-rose-500/15 border border-rose-500/25 flex items-center justify-center">
                  <MessageSquare className="h-4 w-4 text-rose-400" />
                </div>
                <span className="modal-title">New Discussion</span>
              </div>
              <button 
                onClick={onClose} 
                className="text-zinc-600 hover:text-zinc-300 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Title */}
              <div>
                <label className="gal-label">Title *</label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value.slice(0, 200))}
                  placeholder="What do you want to talk about? (max 200 chars)"
                  required
                  className="gal-input"
                />
                <div className="flex justify-between items-center text-[10px] text-zinc-600 mt-1 font-mono">
                  <span>required</span>
                  <span>{title.length}/200</span>
                </div>
              </div>

              {/* Flair Select Dropdown */}
              <div>
                <label className="gal-label flex items-center gap-1.5">
                  <Tag size={12} /> Post Flair (optional)
                </label>
                
                {loadingFlairs ? (
                  <div className="h-10 rounded-lg bg-zinc-900 animate-pulse border border-zinc-800" />
                ) : (
                  <select
                    value={selectedFlairId}
                    onChange={(e) => setSelectedFlairId(e.target.value)}
                    className="gal-input cursor-pointer"
                    style={{ appearance: "auto" }}
                  >
                    <option value="" className="bg-zinc-950 text-zinc-500">None</option>
                    {flairs.map((flair) => (
                      <option 
                        key={flair.$id} 
                        value={flair.$id} 
                        className="bg-zinc-950 text-zinc-200"
                        style={{ color: flair.color }}
                      >
                        # {flair.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Content Description */}
              <div>
                <label className="gal-label">Content / Body (optional)</label>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value.slice(0, 10000))}
                  placeholder="Share details, context, album links, or concert info..."
                  className="gal-textarea min-h-[140px] scroll-hide"
                />
                <div className="flex justify-between items-center text-[10px] text-zinc-600 mt-1 font-mono">
                  <span>optional</span>
                  <span>{content.length}/10000</span>
                </div>
              </div>

              {/* Submit */}
              <button 
                type="submit" 
                disabled={saving} 
                className="gal-submit-btn cursor-pointer"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  "Create Thread"
                )}
              </button>

              <div className="flex items-center gap-2 text-[10px] text-zinc-600 font-body justify-center pt-1.5">
                <AlertCircle className="h-3.5 w-3.5 text-rose-500/80 shrink-0" />
                Discussion is shared instantly under member-only access.
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default CreateThreadModal;
