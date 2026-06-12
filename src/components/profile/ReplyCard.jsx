import { useQuery } from "@/hooks/useQuery";
import { cacheKey } from "@/lib/queryCache";
import { fetchThreadById } from "@/services/forum/threadService";
import { Link, useNavigate } from "react-router-dom";
import { MessageSquare, ArrowUp, ArrowDown, Share2, MoreHorizontal } from "lucide-react";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useAuthStore } from "@/store/useAuthStore";
import { useVote } from "@/hooks/forum/useVote";
import { useToast } from "@/context/ToastContext";
import { getSiteUrl } from "@/utils/url";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const VOTES_COL = import.meta.env.VITE_APPWRITE_COLLECTION_FORUM_VOTES || "forum_votes";

export function ReplyCard({ reply, authorProfile }) {
  const { user: currentUser } = useAuthStore();
  const { showSuccess } = useToast();
  const navigate = useNavigate();

  // Fetch discussion thread
  const { data: thread, loading: threadLoading } = useQuery(
    cacheKey("thread", reply.threadId),
    () => fetchThreadById(reply.threadId),
    { ttl: 10 * 60 * 1000 }
  );

  // Fetch parent reply if this is a nested comment
  const { data: parentReply } = useQuery(
    cacheKey("reply", reply.parentReplyId),
    async () => {
      if (!reply.parentReplyId) return null;
      return databases.getDocument(DATABASE_ID, "forum_replies", reply.parentReplyId);
    },
    { ttl: 15 * 60 * 1000, enabled: !!reply.parentReplyId, deps: [reply.parentReplyId] }
  );

  // Fetch parent author profile to get their username
  const parentAuthorId = parentReply?.authorId;
  const { data: parentProfile } = useQuery(
    cacheKey("user-profile", parentAuthorId),
    async () => {
      if (!parentAuthorId) return null;
      const res = await databases.listDocuments(DATABASE_ID, "users", [
        Query.equal("user_id", parentAuthorId),
        Query.limit(1)
      ]);
      return res.documents[0] ?? null;
    },
    { ttl: 15 * 60 * 1000, enabled: !!parentAuthorId, deps: [parentAuthorId] }
  );

  // Fetch current user's actual database vote status for this specific comment to prevent duplicate user voting
  const { data: userVoteDoc } = useQuery(
    cacheKey("reply-vote", reply.$id, currentUser?.$id),
    async () => {
      if (!currentUser?.$id || !reply.$id) return null;
      const res = await databases.listDocuments(DATABASE_ID, VOTES_COL, [
        Query.equal("userId", currentUser.$id),
        Query.equal("replyId", reply.$id),
        Query.limit(1)
      ]);
      return res.documents[0] ?? null;
    },
    { ttl: 5 * 60 * 1000, enabled: !!currentUser?.$id && !!reply.$id, deps: [reply.$id, currentUser?.$id] }
  );

  // Interactive Vote Hook synchronized directly with user's real DB vote state
  const { score, upvoted, downvoted, handleVote } = useVote(
    reply.upvotes ?? 0,
    reply.$id,
    userVoteDoc?.vote ?? null,
    userVoteDoc?.$id ?? null,
    null, // onVoteChange
    currentUser?.$id,
    reply.authorId
  );

  const relativeTime = (dateStr) => {
    try {
      const diff = Date.now() - new Date(dateStr).getTime();
      const mins = Math.floor(diff / 60000);
      if (mins < 1) return "just now";
      if (mins < 60) return `${mins}m ago`;
      const hrs = Math.floor(mins / 60);
      if (hrs < 24) return `${hrs}h ago`;
      const days = Math.floor(hrs / 24);
      if (days < 30) return `${days}d ago`;
      return new Date(dateStr).toLocaleDateString(undefined, { month: "short", day: "numeric" });
    } catch {
      return "";
    }
  };

  // Decode HTML entities and clean markdown syntax to get 100% clean plain-text
  const cleanContent = (text) => {
    if (!text) return "";
    
    // 1. Strip HTML tags
    let clean = text.replace(/<\/?[^>]+(>|$)/g, "");
    
    // 2. Decode common HTML entities
    const entities = {
      "&nbsp;": " ",
      "&lt;": "<",
      "&gt;": ">",
      "&amp;": "&",
      "&quot;": '"',
      "&apos;": "'",
      "&#39;": "'",
      "&ldquo;": '"',
      "&rdquo;": '"'
    };
    Object.keys(entities).forEach(entity => {
      clean = clean.replaceAll(entity, entities[entity]);
    });
    
    // 3. Strip basic markdown patterns
    clean = clean
      .replace(/\*\*([^*]+)\*\*/g, "$1") 
      .replace(/\*([^*]+)\*/g, "$1")     
      .replace(/__([^_]+)__/g, "$1")     
      .replace(/_([^_]+)_/g, "$1")       
      .replace(/~~([^~]+)~~/g, "$1")     
      .replace(/`([^`]+)`/g, "$1")       
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1"); 
      
    return clean.trim();
  };

  const username = authorProfile?.username || "unknown";
  const parentUsername = parentProfile?.username || "unknown";
  const isOP = thread && thread.authorId === reply.authorId;
  const focusLink = `/forum/${reply.threadId}?focus=${reply.$id}`;
  const fullFocusLink = `${getSiteUrl()}${focusLink}`;

  const handleShareComment = (e) => {
    e.preventDefault();
    e.stopPropagation();
    window.dispatchEvent(new CustomEvent("trigger-share-modal", {
      detail: { url: fullFocusLink, title: thread?.title || "Forum Comment", type: "forum-reply" }
    }));
  };

  // Click handler to redirect on whole card selection
  const handleCardClick = (e) => {
    // Avoid double routing or intercepting native options button/links
    if (e.target.closest("button") || e.target.closest(".no-card-click")) {
      return;
    }
    navigate(focusLink);
  };

  return (
    <div 
      onClick={handleCardClick}
      className={`
        relative overflow-hidden transition-all duration-200 group/card cursor-pointer w-full
        px-4 py-3 border-b border-zinc-900/70 hover:bg-zinc-900/[0.08]
        sm:bg-zinc-950/60 sm:hover:bg-zinc-950/80 sm:border sm:border-zinc-800/80
        sm:hover:border-rose-500/20 sm:rounded-2xl sm:p-4 sm:shadow-lg sm:border-b-transparent
      `}
    >
      {/* Background radial glow on card hover */}
      <div className="hidden sm:block absolute inset-0 bg-radial-gradient from-rose-500/3 via-transparent to-transparent opacity-0 group-hover/card:opacity-100 transition-opacity duration-300 pointer-events-none" />

      {/* Sleek Thread Header Row (Reddit Style, no community logos) */}
      <div className="flex items-center gap-1.5 min-w-0 w-full select-none mb-1">
        {threadLoading ? (
          <span className="h-4 w-40 bg-zinc-900 animate-pulse rounded inline-block"></span>
        ) : (
          <span className="font-sans font-bold text-[10px] uppercase tracking-[.06em] text-zinc-500 truncate flex-1 min-w-0">
            {thread?.title || "Discussion Thread"}
          </span>
        )}
      </div>

      {/* Subheader commenter details */}
      <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-zinc-500 font-sans tracking-wide">
        <span className="font-bold text-zinc-200">{username}</span>
        {isOP && (
          <span className="bg-blue-500/10 border border-blue-500/25 text-blue-400 font-extrabold text-[8px] px-1 py-0.2 rounded font-mono uppercase tracking-widest leading-none select-none">
            OP
          </span>
        )}
        
        {reply.parentReplyId ? (
          <>
            <span className="text-zinc-600 font-medium">replied to</span>
            <span className="font-bold text-zinc-400">{parentUsername}</span>
          </>
        ) : (
          <span className="text-zinc-600 font-medium">commented</span>
        )}

        <span className="text-zinc-700 select-none">•</span>
        <span>{relativeTime(reply.$createdAt)}</span>
      </div>

      {/* Plain text Body content (HTML/Markdown stripped) */}
      <div className="text-xs md:text-sm text-zinc-300 leading-relaxed break-words font-sans pt-1 max-w-full">
        {cleanContent(reply.content) || (reply.gifUrl ? "[GIF]" : reply.imageUrl ? "[Image]" : "[No content]")}
      </div>

      {/* Reddit Options Footer */}
      <div className="flex flex-col gap-2 pt-2 border-t border-zinc-900/60 mt-1 select-none">
        <div className="flex items-center justify-between gap-4 flex-wrap text-zinc-500 text-[11px] font-semibold">
          
          {/* Options: Votes, Reply, Share, More */}
          <div className="flex items-center gap-2 flex-nowrap w-full">
            {/* Interactive Votes */}
            <div className="flex items-center bg-zinc-900/60 border border-zinc-800 rounded-xl px-1 shrink-0">
              <button
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleVote("up"); }}
                className={`p-1 rounded-lg transition-all active:scale-75 cursor-pointer
                  ${upvoted 
                    ? "text-[#D0021B] bg-rose-500/10" 
                    : "text-zinc-500 hover:text-rose-400 hover:bg-rose-500/5"}`}
                title="Upvote"
              >
                <ArrowUp size={11} className={upvoted ? "stroke-[3px]" : ""} />
              </button>
              <span className={`px-1 font-bold font-mono text-[10px] text-center min-w-[12px]
                ${upvoted ? "text-[#D0021B]" : downvoted ? "text-blue-500" : "text-zinc-400"}`}>
                {score}
              </span>
              <button
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleVote("down"); }}
                className={`p-1 rounded-lg transition-all active:scale-75 cursor-pointer
                  ${downvoted 
                    ? "text-blue-500 bg-blue-500/10" 
                    : "text-zinc-500 hover:text-blue-400 hover:bg-blue-500/5"}`}
                title="Downvote"
              >
                <ArrowDown size={11} className={downvoted ? "stroke-[3px]" : ""} />
              </button>
            </div>

            {/* Reply Button (opens in new tab) */}
            <a
              href={fullFocusLink}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-1.5 hover:text-rose-500 transition-colors py-1 cursor-pointer font-bold uppercase tracking-wider text-[10px] no-card-click shrink-0"
            >
              <MessageSquare size={11} className="text-zinc-500" />
              <span className="hidden sm:inline">Reply</span>
            </a>

            {/* Share Button */}
            <button
              onClick={handleShareComment}
              className="flex items-center gap-1.5 hover:text-rose-500 transition-colors py-1 cursor-pointer font-bold uppercase tracking-wider text-[10px] bg-transparent border-none shrink-0"
            >
              <Share2 size={11} className="text-zinc-500" />
              <span className="hidden sm:inline">Share</span>
            </button>

            {/* Options visual menu - desktop only */}
            <button className="hidden sm:flex p-1 rounded-lg hover:text-zinc-200 transition-colors cursor-pointer bg-transparent border-none shrink-0 ml-auto">
              <MoreHorizontal size={13} />
            </button>
          </div>

        </div>
      </div>

    </div>
  );
}
