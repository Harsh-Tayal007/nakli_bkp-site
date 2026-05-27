import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuthStore } from "@/store/useAuthStore";
import { fetchFlairs, createFlair, deleteFlair } from "@/services/forum/flairService";
import { fetchThreadsPaginated, lockThread, pinThread, deleteThread } from "@/services/forum/threadService";
import { fetchPendingReports, resolveReport } from "@/services/forum/reportService";
import { deleteReply } from "@/services/forum/replyService";
import { Plus, Trash2, Pin, Lock, Unlock, Check, AlertTriangle, ShieldCheck, ArrowRight, Loader2, X, ExternalLink, Flag, RefreshCw } from "lucide-react";
import { useToast } from "@/context/ToastContext";
import ConfirmModal from "@/components/forum/ConfirmModal";
import { databases } from "@/lib/appwrite";

/**
 * Premium Obsidian-styled admin moderation console and Reddit-style flairs CRUD dashboard
 * @returns {React.ReactElement}
 */
export function AdminForum() {
  const { user, profile } = useAuthStore();
  const { showSuccess, showError } = useToast();

  const [flairsList, setFlairsList] = useState([]);
  const [loadingFlairs, setLoadingFlairs] = useState(true);

  // New Flair state
  const [newFlairName, setNewFlairName] = useState("");
  const [newFlairColor, setNewFlairColor] = useState("#E11D48");
  const [creatingFlair, setCreatingFlair] = useState(false);

  // Thread Lock/Pin states
  const [threads, setThreads] = useState([]);
  const [loadingThreads, setLoadingThreads] = useState(true);

  // Live reports queue states
  const [reports, setReports] = useState([]);
  const [loadingReports, setLoadingReports] = useState(true);
  const [selectedReport, setSelectedReport] = useState(null);

  // Custom ConfirmModal states
  const [flairDeleteConfirm, setFlairDeleteConfirm] = useState(null);
  const [reportActionConfirm, setReportActionConfirm] = useState(null);

  const handleRefreshAll = async () => {
    try {
      await Promise.all([
        loadAllFlairs(),
        loadAllThreads(),
        loadAllReports()
      ]);
      showSuccess("Dashboard data refreshed!");
    } catch (err) {
      showError("Refresh failed: " + err.message);
    }
  };

  // Load flairs and threads on mount
  useEffect(() => {
    loadAllFlairs();
    loadAllThreads();
    loadAllReports();
  }, []);

  const loadAllFlairs = async () => {
    setLoadingFlairs(true);
    try {
      const data = await fetchFlairs();
      setFlairsList(data);
    } catch (err) {
      showError("Failed to load flairs: " + err.message);
    } finally {
      setLoadingFlairs(false);
    }
  };

  const loadAllThreads = async () => {
    setLoadingThreads(true);
    try {
      const res = await fetchThreadsPaginated({ flairId: "all", limit: 12, offset: 0 });
      setThreads(res.documents);
    } catch (err) {
      showError("Failed to load threads: " + err.message);
    } finally {
      setLoadingThreads(false);
    }
  };

  const loadAllReports = async () => {
    setLoadingReports(true);
    try {
      const data = await fetchPendingReports();
      setReports(data);
    } catch (err) {
      showError("Failed to load reports: " + err.message);
    } finally {
      setLoadingReports(false);
    }
  };

  // Add Flair CRUD action
  const handleAddFlair = async (e) => {
    e.preventDefault();
    if (!newFlairName.trim() || !newFlairColor.trim()) return;

    setCreatingFlair(true);
    try {
      const flair = await createFlair({
        name: newFlairName.trim(),
        color: newFlairColor,
        adminId: user.$id
      });
      showSuccess(`Flair #${flair.name} created successfully!`);
      setNewFlairName("");
      setNewFlairColor("#E11D48");
      loadAllFlairs(); // Refresh flairs list
    } catch (err) {
      showError("Failed to create flair: " + err.message);
    } finally {
      setCreatingFlair(false);
    }
  };

  // Delete Flair CRUD action
  const handleDeleteFlair = (flairId, name) => {
    setFlairDeleteConfirm({ id: flairId, name });
  };

  const executeDeleteFlair = async () => {
    if (!flairDeleteConfirm) return;
    const { id, name } = flairDeleteConfirm;
    setFlairDeleteConfirm(null);
    try {
      await deleteFlair(id);
      showSuccess(`Flair #${name} deleted successfully.`);
      setFlairsList(prev => prev.filter(f => f.$id !== id));
    } catch (err) {
      showError("Failed to delete flair: " + err.message);
    }
  };

  // Toggle Thread Locked Override
  const handleToggleLock = async (threadId, currentStatus) => {
    const nextStatus = !currentStatus;
    try {
      await lockThread(threadId, nextStatus);
      showSuccess(nextStatus ? "Discussion locked." : "Discussion unlocked.");
      setThreads(prev => prev.map(t => t.$id === threadId ? { ...t, isLocked: nextStatus } : t));
    } catch (err) {
      showError("Failed to lock/unlock discussion: " + err.message);
    }
  };

  // Toggle Thread Pinned Override
  const handleTogglePin = async (threadId, currentStatus) => {
    const nextStatus = !currentStatus;
    try {
      await pinThread(threadId, nextStatus);
      showSuccess(nextStatus ? "Discussion pinned to top." : "Discussion unpinned.");
      setThreads(prev => prev.map(t => t.$id === threadId ? { ...t, isPinned: nextStatus } : t));
    } catch (err) {
      showError("Failed to pin/unpin discussion: " + err.message);
    }
  };

  // Dismiss report visual action
  const handleDismissReport = async (reportId) => {
    try {
      await resolveReport(reportId, user.$id);
      showSuccess("Report dismissed successfully.");
      setReports(prev => prev.filter(r => r.$id !== reportId));
    } catch (err) {
      showError("Failed to dismiss report: " + err.message);
    }
  };

  const handleActionReport = (reportId, targetId, targetType) => {
    setReportActionConfirm({ id: reportId, targetId, targetType });
  };

  const executeActionReport = async () => {
    if (!reportActionConfirm) return;
    const { id, targetId, targetType } = reportActionConfirm;
    setReportActionConfirm(null);
    try {
      if (targetType === "reply") {
        await deleteReply(targetId, true); // true for modDeleted
      } else {
        await deleteThread(targetId);
      }
      
      await resolveReport(id, user.$id);
      showSuccess("Report resolved and content soft-deleted successfully.");
      
      setReports(prev => prev.filter(r => r.$id !== id));
      loadAllThreads();
    } catch (err) {
      showError("Failed to resolve report action: " + err.message);
    }
  };

  const isAdminRole = user && (user.labels?.includes("admin") || profile?.role === "super_admin" || profile?.role === "admin");

  if (!isAdminRole) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-3xl border border-rose-500/20 bg-rose-500/5 p-8 text-center space-y-4 shadow-2xl">
          <AlertTriangle className="mx-auto text-rose-500 animate-pulse" size={40} />
          <h2 className="font-heading font-black text-xl text-white uppercase tracking-wider">Access Denied</h2>
          <p className="text-xs font-light text-zinc-400 font-body">
            This workspace console is reserved for portal operators and system administrators only.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-body relative overflow-hidden pb-20 pt-6">
      {/* Background gradients and glows */}
      <div className="absolute top-0 right-1/4 w-[400px] h-[400px] bg-amber-500/3 rounded-full blur-[100px] pointer-events-none select-none" />
      <div className="absolute bottom-10 left-10 w-[500px] h-[500px] bg-rose-500/5 rounded-full blur-[120px] pointer-events-none select-none" />

      {/* Grid container */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 relative z-10">
        
        {/* Banner Section */}
        <div className="relative overflow-hidden rounded-3xl border border-zinc-900 bg-zinc-950/70 p-6 shadow-2xl flex items-center justify-between gap-6">
          <div className="absolute inset-0 bg-radial-gradient from-amber-500/5 via-transparent to-transparent pointer-events-none" />
          
          <div className="space-y-1">
            <span className="text-[10px] font-mono font-bold tracking-widest text-amber-500 uppercase flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-ping" />
              Administrative Controls
            </span>
            <h1 className="font-heading font-black text-3xl tracking-tight text-white uppercase leading-none">
              Moderation Console
            </h1>
          </div>

          <button
            onClick={handleRefreshAll}
            disabled={loadingFlairs || loadingThreads || loadingReports}
            className="flex items-center gap-1.5 h-9 px-4 rounded-xl border border-zinc-800 bg-zinc-900/40 text-xs font-extrabold uppercase tracking-widest text-zinc-300 hover:text-white hover:bg-zinc-800/80 hover:border-zinc-700 transition-all cursor-pointer active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed select-none z-20 shrink-0"
            title="Refresh Dashboard Data"
          >
            <RefreshCw size={13} className={loadingFlairs || loadingThreads || loadingReports ? "animate-spin text-amber-500" : "text-amber-500"} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Dashboard Grid (Two Columns) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* LEFT: Flairs CRUD Pane */}
          <div className="lg:col-span-1 space-y-6">
            
            {/* Create Flair panel */}
            <div className="rounded-2xl border border-zinc-900 bg-zinc-950/60 p-5 space-y-4 shadow-xl">
              <h3 className="font-heading font-extrabold text-sm uppercase tracking-widest text-zinc-300 border-b border-zinc-900 pb-2">
                Create Flair
              </h3>

              <form onSubmit={handleAddFlair} className="space-y-3.5">
                <div>
                  <label className="text-[9px] font-mono font-bold text-zinc-500 uppercase tracking-widest block mb-1">
                    Flair Name
                  </label>
                  <input
                    value={newFlairName}
                    onChange={(e) => setNewFlairName(e.target.value)}
                    placeholder="e.g. Gossip, Hype"
                    maxLength={30}
                    className="w-full h-9 px-3 text-xs rounded-xl border border-zinc-900 bg-zinc-950 text-zinc-200 focus:outline-none focus:border-rose-500/30 transition-colors font-body"
                  />
                </div>

                <div>
                  <label className="text-[9px] font-mono font-bold text-zinc-500 uppercase tracking-widest block mb-1">
                    Badge Color
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={newFlairColor}
                      onChange={(e) => setNewFlairColor(e.target.value)}
                      className="w-9 h-9 rounded-xl border border-zinc-900 bg-zinc-950 overflow-hidden cursor-pointer"
                    />
                    <input
                      value={newFlairColor}
                      onChange={(e) => setNewFlairColor(e.target.value)}
                      placeholder="#HEXCOLOR"
                      className="flex-1 h-9 px-3 text-xs rounded-xl border border-zinc-900 bg-zinc-950 text-zinc-200 focus:outline-none focus:border-rose-500/30 transition-colors font-mono"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={creatingFlair || !newFlairName.trim()}
                  className="w-full flex items-center justify-center gap-1.5 h-9 rounded-xl border border-transparent bg-rose-600 hover:bg-rose-500 text-xs font-extrabold uppercase tracking-widest text-white transition-all active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  {creatingFlair ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <>
                      <Plus size={13} />
                      <span>Save Flair</span>
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* List existing flairs panel */}
            <div className="rounded-2xl border border-zinc-900 bg-zinc-950/60 p-5 space-y-4 shadow-xl">
              <h3 className="font-heading font-extrabold text-sm uppercase tracking-widest text-zinc-300 border-b border-zinc-900 pb-2">
                Flair Ledger
              </h3>

              {loadingFlairs ? (
                <div className="py-4 flex justify-center text-zinc-600">
                  <Loader2 size={20} className="animate-spin" />
                </div>
              ) : flairsList.length === 0 ? (
                <div className="text-center py-4 text-xs text-zinc-600 italic font-body">
                  No post flairs defined
                </div>
              ) : (
                <div className="space-y-2.5 max-h-60 overflow-y-auto no-scrollbar scroll-hide">
                  {flairsList.map(flair => {
                    const c = flair.color || "#71717a";
                    return (
                      <div 
                        key={flair.$id}
                        className="flex items-center justify-between gap-3 p-2 rounded-xl border border-zinc-900 bg-zinc-950/40"
                      >
                        <span 
                          style={{
                            borderColor: `${c}35`,
                            color: c,
                            backgroundColor: `${c}08`
                          }}
                          className="px-2.5 py-0.5 rounded-lg border text-[9px] font-black uppercase tracking-widest"
                        >
                          # {flair.name}
                        </span>
                        
                        <button
                          onClick={() => handleDeleteFlair(flair.$id, flair.name)}
                          className="p-1 rounded-lg text-zinc-600 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                          title="Delete Flair"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Thread locked/pinned status overrides & Moderation reports queue */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Moderation Reports Queue */}
            <div className="rounded-2xl border border-zinc-900 bg-zinc-950/60 p-5 space-y-4 shadow-xl">
              <h3 className="font-heading font-extrabold text-sm uppercase tracking-widest text-zinc-300 border-b border-zinc-900 pb-2 flex items-center justify-between">
                <span>Active Reports Queue</span>
                <span className="px-2 py-0.5 rounded-full bg-red-500/10 border border-red-500/25 text-red-500 font-mono text-[9px] font-bold">
                  {reports.length} pending
                </span>
              </h3>

              {loadingReports ? (
                <div className="py-8 flex justify-center text-rose-500">
                  <Loader2 size={24} className="animate-spin" />
                </div>
              ) : reports.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-zinc-900 p-8 text-center text-zinc-500 text-xs font-body flex items-center justify-center gap-1.5">
                  <ShieldCheck size={14} className="text-zinc-600" />
                  <span>Ledger clear. Zero complaints reported.</span>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {reports.map((rep) => {
                    const formattedDate = new Date(rep.$createdAt).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit"
                    });
                    
                    return (
                      <div 
                        key={rep.$id}
                        className="p-4 rounded-xl border border-zinc-900 bg-zinc-950/40 space-y-3 relative overflow-hidden group"
                      >
                        {/* Left warning stripe */}
                        <div className="absolute top-0 bottom-0 left-0 w-1 bg-amber-500/40" />

                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono text-[8px] font-extrabold uppercase tracking-wide">
                                {rep.targetType}
                              </span>
                              <span className="text-[10px] text-zinc-400 font-body">
                                Posted by <span className="text-zinc-300 font-bold">@{rep.authorName}</span>
                              </span>
                              <span className="text-[9px] font-mono text-zinc-600">· {formattedDate}</span>
                            </div>

                            <div className="flex items-center gap-1.5 text-xs text-rose-400 font-body">
                              <AlertTriangle size={12} />
                              <span>Reported by @{rep.reporterName} for: <strong>{rep.reason}</strong></span>
                            </div>
                          </div>

                          {/* Action buttons */}
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => setSelectedReport(rep)}
                              className="px-3 h-7 rounded-lg border border-zinc-800 bg-zinc-900/40 text-zinc-400 hover:text-rose-400 hover:border-rose-500/20 hover:bg-rose-500/5 transition-all text-[10px] font-mono font-bold uppercase tracking-wider cursor-pointer active:scale-95 select-none"
                              title="Review Report"
                            >
                              Review
                            </button>
                          </div>
                        </div>

                        <p className="text-xs font-light text-zinc-400/90 font-body leading-relaxed pl-3 italic border-l border-zinc-900 bg-zinc-950/20 py-1 rounded-r">
                          "{rep.contentSnippet}"
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Overrides thread list control */}
            <div className="rounded-2xl border border-zinc-900 bg-zinc-950/60 p-5 space-y-4 shadow-xl">
              <h3 className="font-heading font-extrabold text-sm uppercase tracking-widest text-zinc-300 border-b border-zinc-900 pb-2">
                Discussion Overrides Panel
              </h3>

              {loadingThreads ? (
                <div className="py-4 flex justify-center text-zinc-600">
                  <Loader2 size={22} className="animate-spin" />
                </div>
              ) : threads.length === 0 ? (
                <div className="text-center py-4 text-xs text-zinc-600 italic font-body">
                  No discussion threads active
                </div>
              ) : (
                <div className="space-y-3.5 max-h-96 overflow-y-auto no-scrollbar scroll-hide">
                  {threads.map(thread => (
                    <div 
                      key={thread.$id}
                      className="p-3.5 rounded-xl border border-zinc-900 bg-zinc-950/40 flex items-center justify-between gap-4 flex-wrap sm:flex-nowrap"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <Link 
                          to={`/forum/${thread.$id}`}
                          className="font-heading font-extrabold text-xs uppercase tracking-wider text-zinc-200 hover:text-rose-400 transition-colors block truncate"
                        >
                          {thread.title}
                        </Link>
                        <div className="flex items-center gap-2 flex-wrap text-[9px] font-mono text-zinc-600 tracking-wider">
                          <span>Replies: {thread.repliesCount ?? 0}</span>
                          <span>·</span>
                          <span>Views: {thread.viewCount ?? 0}</span>
                        </div>
                      </div>

                      {/* Control switches */}
                      <div className="flex items-center gap-1.5 shrink-0 select-none">
                        {/* Pinned Switch */}
                        <button
                          onClick={() => handleTogglePin(thread.$id, thread.isPinned)}
                          className={`p-1.5 rounded-lg border text-[10px] font-mono font-bold uppercase transition-all cursor-pointer flex items-center gap-1
                            ${thread.isPinned 
                              ? "text-amber-500 border-amber-500/25 bg-amber-500/10 shadow-[0_0_10px_rgba(232,184,75,0.06)]" 
                              : "border-zinc-850 hover:bg-zinc-800 text-zinc-500"}`}
                          title="Toggle float Pinned thread"
                        >
                          <Pin size={11} className={thread.isPinned ? "fill-amber-500" : ""} />
                          <span>Pin</span>
                        </button>

                        {/* Locked Switch */}
                        <button
                          onClick={() => handleToggleLock(thread.$id, thread.isLocked)}
                          className={`p-1.5 rounded-lg border text-[10px] font-mono font-bold uppercase transition-all cursor-pointer flex items-center gap-1
                            ${thread.isLocked 
                              ? "text-rose-500 border-rose-500/25 bg-rose-500/10 shadow-[0_0_10px_rgba(225,29,72,0.06)]" 
                              : "border-zinc-850 hover:bg-zinc-800 text-zinc-500"}`}
                          title="Toggle Thread Lock comments"
                        >
                          {thread.isLocked ? (
                            <>
                              <Lock size={11} />
                              <span>Lock</span>
                            </>
                          ) : (
                            <>
                              <Unlock size={11} />
                              <span>Unlock</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>

        </div>

      </div>

      <ConfirmModal
        isOpen={!!flairDeleteConfirm}
        title="Delete Flair"
        message={`Are you sure you want to permanently delete the flair #${flairDeleteConfirm?.name}?`}
        confirmLabel="Delete"
        onConfirm={executeDeleteFlair}
        onCancel={() => setFlairDeleteConfirm(null)}
      />

      <ConfirmModal
        isOpen={!!reportActionConfirm}
        title="Resolve & Remove"
        message={`Are you sure you want to resolve this report and soft-delete the offending ${reportActionConfirm?.targetType}?`}
        confirmLabel="Soft-Delete"
        onConfirm={executeActionReport}
        onCancel={() => setReportActionConfirm(null)}
      />

      <ResolveModal
        isOpen={!!selectedReport}
        onClose={() => setSelectedReport(null)}
        report={selectedReport}
        onDismiss={handleDismissReport}
        onRemoveContent={async (reportId, targetId, targetType) => {
          handleActionReport(reportId, targetId, targetType);
        }}
        db={databases}
      />
    </div>
  );
}

function ResolveModal({ isOpen, onClose, report, onDismiss, onRemoveContent, db }) {
  const [threadId, setThreadId] = useState(null);
  const [loadingLink, setLoadingLink] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !report) {
      setThreadId(null);
      return;
    }
    if (report.targetType === "thread") {
      setThreadId(report.targetId);
    } else {
      setLoadingLink(true);
      const dbId = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
      const repliesCol = import.meta.env.VITE_APPWRITE_COLLECTION_FORUM_REPLIES || "forum_replies";
      db.getDocument(dbId, repliesCol, report.targetId)
        .then(doc => {
          setThreadId(doc.threadId);
        })
        .catch(err => {
          console.error("Failed to fetch reply's threadId:", err);
        })
        .finally(() => {
          setLoadingLink(false);
        });
    }
  }, [isOpen, report, db]);

  if (!isOpen || !report) return null;

  const handleDismiss = async () => {
    setActionLoading(true);
    try {
      await onDismiss(report.$id);
      onClose();
    } finally {
      setActionLoading(false);
    }
  };

  const handleRemove = async () => {
    setActionLoading(true);
    try {
      await onRemoveContent(report.$id, report.targetId, report.targetType);
      onClose();
    } finally {
      setActionLoading(false);
    }
  };

  const formattedDate = new Date(report.$createdAt).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/85 backdrop-blur-[2px] p-4 animate-in fade-in duration-200">
      <div 
        className="relative border border-zinc-800/80 bg-zinc-950 rounded-2xl shadow-2xl p-5 sm:p-6 max-w-md w-full space-y-4 animate-in fade-in zoom-in-95 duration-200 text-left"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-900/60 pb-3">
          <div className="flex items-center gap-2">
            <Flag size={15} className="text-amber-500" />
            <span className="font-heading font-extrabold uppercase tracking-widest text-zinc-300 text-xs">
              Review Content Report
            </span>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-500 hover:text-white transition p-1.5 rounded-lg hover:bg-zinc-900/60 border border-transparent hover:border-zinc-805 cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {/* Report Details */}
        <div className="space-y-3">
          <div className="rounded-xl bg-zinc-900/40 border border-zinc-900 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-[10px] text-zinc-400 font-mono">
              <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 font-bold uppercase">
                {report.targetType}
              </span>
              <span>·</span>
              <span>Reported by @{report.reporterName}</span>
              <span>·</span>
              <span>{formattedDate}</span>
            </div>

            <p className="text-xs text-rose-400 font-body">
              <strong>Reason:</strong> {report.reason}
            </p>

            {report.contentSnippet && (
              <div className="rounded-lg bg-zinc-950/80 border border-zinc-900/80 p-3 text-xs text-zinc-500 italic font-body max-h-28 overflow-y-auto leading-relaxed">
                "{report.contentSnippet}"
              </div>
            )}

            <div className="text-[10px] text-zinc-400 font-body">
              Content Author: <span className="text-zinc-200 font-semibold">@{report.authorName}</span>
            </div>
          </div>

          {/* View in Forum Redirect Link */}
          <div className="flex items-center justify-between pt-1">
            {loadingLink ? (
              <span className="text-xs text-zinc-500 flex items-center gap-1.5 font-mono">
                <Loader2 size={12} className="animate-spin text-amber-500" />
                Locating discussion thread...
              </span>
            ) : threadId ? (
              <a
                href={report.targetType === "reply" ? `/forum/${threadId}?focus=${report.targetId}` : `/forum/${threadId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-rose-500 hover:text-rose-400 font-bold transition-all"
              >
                <ExternalLink size={12} />
                View in forum
              </a>
            ) : (
              <span className="text-xs text-zinc-500 font-body italic">
                Thread location unavailable
              </span>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 pt-3 border-t border-zinc-900/60">
          <button
            onClick={handleDismiss}
            disabled={actionLoading}
            className="flex-1 h-9 rounded-xl border border-zinc-800 bg-zinc-900/40 text-green-400 hover:text-green-300 hover:bg-zinc-850 hover:border-zinc-700 text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer disabled:opacity-40"
          >
            Approve Content
          </button>
          <button
            onClick={handleRemove}
            disabled={actionLoading}
            className="flex-1 h-9 rounded-xl border border-transparent bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-extrabold uppercase tracking-widest transition-all cursor-pointer disabled:opacity-40 shadow-[0_0_15px_rgba(225,29,72,0.15)]"
          >
            Remove Content
          </button>
        </div>
      </div>
    </div>
  );
}

export default AdminForum;
