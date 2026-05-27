import React from "react";
import { ShieldAlert } from "lucide-react";

/**
 * Beautiful, glowing banner displaying user account ban details
 * @param {object} param0
 * @param {object} param0.ban
 * @returns {React.ReactElement|null}
 */
export function BannedBanner({ ban }) {
  if (!ban) return null;

  const expiry =
    ban.banType === "temporary" && ban.expiresAt
      ? new Date(ban.expiresAt).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : null;

  return (
    <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 flex gap-3 items-start">
      <ShieldAlert size={18} className="text-red-400 mt-0.5 shrink-0" />
      <div className="text-sm">
        <p className="font-semibold text-red-400 uppercase tracking-wider font-heading">
          {ban.banType === "permanent" ? "Permanently Banned" : "Temporarily Suspended"}
        </p>
        <p className="text-zinc-400 mt-1 font-body">
          <span className="font-bold text-zinc-300">Reason:</span> {ban.reason}
        </p>
        {expiry && (
          <p className="text-zinc-500 mt-1 text-xs font-mono">
            Access Restored On: {expiry}
          </p>
        )}
        <p className="text-zinc-500 mt-2 text-xs font-body leading-relaxed">
          If you believe this is a mistake, please reach out to the moderation team.
        </p>
      </div>
    </div>
  );
}

export default BannedBanner;
