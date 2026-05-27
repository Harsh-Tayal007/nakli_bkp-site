import { databases, ID } from "@/lib/appwrite";
import { Query, Permission, Role } from "appwrite";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const REPORTS_COL = "forum_reports";

/**
 * File a complaint or report on a thread or reply
 * @param {object} param0
 * @param {string} param0.reporterId
 * @param {string} param0.targetId
 * @param {string} param0.targetType - "thread" or "reply"
 * @param {string} param0.reason
 * @param {string} [param0.contentSnippet]
 * @param {string} [param0.authorName]
 * @param {string} [param0.reporterName]
 * @returns {Promise<object>}
 */
export async function createReport({
  reporterId,
  targetId,
  targetType,
  reason,
  contentSnippet = "",
  authorName = "",
  reporterName = ""
}) {
  if (!reporterId) throw new Error("Authentication required.");
  if (!targetId || !targetType) throw new Error("Target reference is required.");
  if (!reason?.trim()) throw new Error("Report reason is required.");

  // Duplicate check guard: check if this reporter already filed a pending report against this target
  const existing = await databases.listDocuments(DATABASE_ID, REPORTS_COL, [
    Query.equal("targetId", targetId),
    Query.equal("reporterId", reporterId),
    Query.equal("resolved", false)
  ]);
  if (existing.total > 0) {
    throw new Error("ALREADY_REPORTED");
  }

  return await databases.createDocument(
    DATABASE_ID,
    REPORTS_COL,
    ID.unique(),
    {
      reporterId,
      targetId,
      targetType,
      reason: reason.trim(),
      resolved: false,
      resolvedBy: null,
      resolvedAt: null,
      contentSnippet: contentSnippet ? contentSnippet.slice(0, 1000) : "",
      authorName: authorName || "unknown",
      reporterName: reporterName || "anonymous"
    },
    [
      Permission.read(Role.any()), // Allow administrators and users to read for auditing
      Permission.update(Role.user(reporterId)),
      Permission.delete(Role.user(reporterId))
    ]
  );
}

/**
 * Fetch all pending reports (Admin only)
 * @returns {Promise<Array>}
 */
export async function fetchPendingReports() {
  const res = await databases.listDocuments(DATABASE_ID, REPORTS_COL, [
    Query.equal("resolved", false),
    Query.limit(100),
    Query.orderDesc("$createdAt")
  ]);
  return res.documents;
}

/**
 * Dismiss or resolve a report (Admin only)
 * @param {string} reportId
 * @param {string} adminId
 * @param {boolean} [shouldDeleteContent] - if content was removed
 * @returns {Promise<object>}
 */
export async function resolveReport(reportId, adminId) {
  if (!reportId || !adminId) throw new Error("Report ID and Admin ID are required.");

  return await databases.updateDocument(DATABASE_ID, REPORTS_COL, reportId, {
    resolved: true,
    resolvedBy: adminId,
    resolvedAt: new Date().toISOString()
  });
}

/**
 * Hard delete a report document (Admin dismiss action)
 * @param {string} reportId
 * @returns {Promise<string>}
 */
export async function deleteReportDoc(reportId) {
  if (!reportId) throw new Error("Report ID is required.");
  await databases.deleteDocument(DATABASE_ID, REPORTS_COL, reportId);
  return reportId;
}
