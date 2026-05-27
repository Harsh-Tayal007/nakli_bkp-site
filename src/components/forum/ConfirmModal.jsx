import React from "react";
import { createPortal } from "react-dom";
import { AlertTriangle } from "lucide-react";

export function ConfirmModal({
  isOpen,
  title = "Are you sure?",
  message = "This action cannot be undone.",
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
}) {
  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-[2px] p-4 animate-in fade-in duration-200">
      <div 
        className="relative border border-zinc-800/80 bg-zinc-950 rounded-2xl shadow-2xl p-5 sm:p-6 max-w-xs sm:max-w-sm w-full text-center space-y-4 animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Warning Icon Banner */}
        <div className="flex justify-center">
          <div className="w-12 h-12 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-500">
            <AlertTriangle size={20} />
          </div>
        </div>

        {/* Text */}
        <div className="space-y-1.5">
          <h3 className="font-heading font-extrabold text-base tracking-tight text-white uppercase">
            {title}
          </h3>
          <p className="text-[11px] sm:text-xs text-zinc-400 font-body leading-relaxed">
            {message}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 pt-1.5">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 h-9 rounded-full border border-zinc-800 bg-zinc-900/40 text-zinc-400 hover:text-white hover:bg-zinc-850 hover:border-zinc-700 text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer active:scale-[0.97]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 h-9 rounded-full border border-transparent bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-extrabold uppercase tracking-widest transition-all cursor-pointer active:scale-[0.97] shadow-[0_0_15px_rgba(225,29,72,0.15)]"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default ConfirmModal;
