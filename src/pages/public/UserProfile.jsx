import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { useQuery } from "@/hooks/useQuery";
import { cacheKey } from "@/lib/queryCache";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldAlert, Shield, Award, User, Calendar,
  Loader2, ArrowLeft, Flame, Zap, Settings, MessageSquare, ChevronDown, ChevronUp, Link2, SlidersHorizontal, Clock, Trophy
} from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { FollowButton } from "@/components/profile/FollowButton";
import { FollowModal } from "@/components/profile/FollowModal";
import { ProfileSkeleton } from "@/components/profile/ProfileSkeleton";
import { ReplyCard } from "@/components/profile/ReplyCard";
import { ThreadCard } from "@/components/forum/ThreadCard";
import { fetchFlairs } from "@/services/forum/flairService";
import { getFollowers, getFollowing } from "@/services/user/followService";
import { useBookmarks } from "@/hooks/forum/useBookmarks";
import { useToast } from "@/context/ToastContext";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLLECTION_ID = import.meta.env.VITE_APPWRITE_COLLECTION_USERS || "users";

/* ── Role config ─────────────────────────────────────────────── */
function getRoleConfig(role) {
  const map = {
    super_admin: { label: "Super Admin", bg: "rgba(208,2,27,0.1)", border: "rgba(208,2,27,0.35)", color: "#ff4455", accentColor: "#D0021B", icon: <ShieldAlert size={11} /> },
    moderator: { label: "Moderator", bg: "rgba(168,85,247,0.1)", border: "rgba(168,85,247,0.35)", color: "#c084fc", accentColor: "#a855f7", icon: <Shield size={11} /> },
    contributor: { label: "Contributor", bg: "rgba(245,158,11,0.1)", border: "rgba(245,158,11,0.35)", color: "#fbbf24", accentColor: "#f59e0b", icon: <Award size={11} /> },
  };
  return map[role] || { label: "BKP Member", bg: "rgba(100,100,100,0.08)", border: "rgba(100,100,100,0.2)", color: "#888", accentColor: "#555", icon: <User size={11} /> };
}

/* ── Icons ───────────────────────────────────────────────────── */
function InstagramIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="20" x="2" y="2" rx="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><line x1="17.5" x2="17.51" y1="6.5" y2="6.5" /></svg>;
}
function TwitterIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" /></svg>;
}
function DiscordIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 127.14 96.36" fill="currentColor"><path d="M107.7,8.07A105.15,105.15,0,0,0,77.26,0a77.19,77.19,0,0,0-3.3,6.83A96.67,96.67,0,0,0,53.22,6.83,77.19,77.19,0,0,0,49.88,0,105.15,105.15,0,0,0,19.44,8.07C3.66,31.58-1.95,54.65,1,77.53a107.84,107.84,0,0,0,32,16.15,86.39,86.39,0,0,0,6.85-11.11,68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.65-2a75.58,75.58,0,0,0,71,0c.85.68,1.74,1.36,2.65,2a68.28,68.28,0,0,1-10.85,5.18,86.78,86.78,0,0,0,6.85,11.11,107.84,107.84,0,0,0,32-16.15C129.66,48.24,123.63,25.41,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53S36.18,40.36,42.45,40.36,53.83,46,53.83,53,48.72,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.24,60,73.24,53S78.41,40.36,84.69,40.36,96.07,46,96.07,53,91,65.69,84.69,65.69Z" /></svg>;
}
function RedditIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 20 20" fill="currentColor"><path d="M17.16,8.74a2.21,2.21,0,0,0-3.66-1.57,11.89,11.89,0,0,0-5.18-1.63l1.1-3.46,3,1a1.64,1.64,0,1,0,1.63-1.63,1.62,1.62,0,0,0-1.55,1.15l-3.26-1.07a.4.4,0,0,0-.49.25L7.49,6.07A11.9,11.9,0,0,0,2.5,7.17,2.21,2.21,0,0,0,1,10.74c0,.08,0,.16,0,.24a4.91,4.91,0,0,0,2.15,3.9c-.06.27-.1.55-.1.83C3,18.06,6.15,20,10,20s7-1.94,7-4.29c0-.28,0-.56-.1-.83A4.91,4.91,0,0,0,19,11c0-.08,0-.16,0-.24A2.22,2.22,0,0,0,17.16,8.74ZM6.67,11.39A1.33,1.33,0,1,1,8,12.72,1.33,1.33,0,0,1,6.67,11.39Zm7.19,3.78c-1.12,1.12-3.23,1.21-3.86,1.21s-2.74-.09-3.86-1.21a.34.34,0,1,1,.48-.48c.91.91,2.69,1,3.38,1s2.47-.09,3.38-1a.34.34,0,1,1,.48.48Zm-.52-2.45A1.33,1.33,0,1,1,14.67,11.39,1.33,1.33,0,0,1,13.34,12.72Z" /></svg>;
}

/* ── Social Button ───────────────────────────────────────────── */
function SocialButton({ href, icon: Icon, label, activeBg, activeColor, activeBorder }) {
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label}
        className="up-social-btn"
        style={{ background: activeBg, borderColor: activeBorder, color: activeColor }}
        onMouseEnter={e => { e.currentTarget.style.opacity = "0.8"; }}
        onMouseLeave={e => { e.currentTarget.style.opacity = "1"; }}
      >
        <Icon size={17} />
      </a>
    );
  }
  return (
    <div className="up-social-btn up-social-btn-inactive" aria-label={`${label} (not connected)`}>
      <Icon size={17} />
    </div>
  );
}

/* ── CSS Injection ─────────────────────────────────────────── */
const STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;600;700;800;900&family=DM+Sans:wght@400;500;600&display=swap');

  :root {
    --up-red: #D0021B;
    --up-red-dim: rgba(208,2,27,0.1);
    --up-bg: #0c0c0c;
    --up-surface: #151515;
    --up-surface2: #1e1e1e;
    --up-border: #272727;
    --up-text: #f0f0f0;
    --up-muted: #888;
    --up-dim: #444;
    --up-font-display: 'Barlow Condensed', sans-serif;
    --up-font-body: 'DM Sans', sans-serif;
  }
  .up-wrap { font-family: var(--up-font-body); background: var(--up-bg); min-height: 100vh; box-sizing: border-box; }
  .up-wrap * { box-sizing: border-box; }

  /* Premium Unified Container Card */
  .profile-header-card {
    background: var(--up-surface);
    border: 1px solid var(--up-border);
    border-radius: 20px;
    overflow: hidden;
    position: relative;
    box-shadow: 0 12px 36px rgba(0, 0, 0, 0.6);
  }

  .profile-cover-banner {
    position: relative;
    width: 100%;
    height: 110px;
    background: linear-gradient(135deg, #1c1c1c 0%, #0c0c0c 100%);
    overflow: hidden;
  }
  @media (min-width: 768px) {
    .profile-cover-banner {
      height: 160px;
    }
  }

  .profile-cover-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  /* Avatar ring and overlap exactly half on header */
  .profile-avatar-wrap {
    margin-top: -42px;
    position: relative;
    z-index: 10;
  }
  @media (min-width: 768px) {
    .profile-avatar-wrap {
      margin-top: -50px;
    }
  }

  .up-avatar-ring {
    border-radius: 50%;
    padding: 3px;
    display: inline-flex;
    background: #151515;
    border: 3.5px solid var(--up-border);
    box-shadow: 0 4px 18px rgba(0,0,0,0.6);
  }
  .up-avatar-img {
    width: 72px; height: 72px;
    border-radius: 50%;
    object-fit: cover;
    display: block;
  }
  @media (min-width: 768px) {
    .up-avatar-img {
      width: 88px; height: 88px;
    }
  }
  .up-avatar-placeholder {
    width: 72px; height: 72px;
    border-radius: 50%;
    background: var(--up-surface2);
    display: flex; align-items: center; justify-content: center;
  }
  @media (min-width: 768px) {
    .up-avatar-placeholder {
      width: 88px; height: 88px;
    }
  }

  /* Responsive Grid with Generous Spacing */
  .profile-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 28px;
    width: 100%;
    margin-top: 24px;
  }
  @media (min-width: 992px) {
    .profile-grid {
      grid-template-columns: 3fr 1.25fr;
    }
  }

  /* Segmented Pill Tabs switcher */
  .profile-tab-header {
    display: inline-flex;
    background: #0f0f0f;
    border: 1px solid #1f1f1f;
    padding: 5px;
    border-radius: 14px;
    gap: 4px;
    margin-bottom: 20px;
    width: fit-content;
    max-width: 100%;
    overflow-x: auto;
    scrollbar-width: none;
    box-shadow: 0 4px 18px rgba(0,0,0,0.4);
  }
  .profile-tab-header::-webkit-scrollbar {
    display: none;
  }
  .profile-tab-btn {
    font-family: var(--up-font-display);
    font-weight: 700;
    font-size: 13px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--up-muted);
    padding: 8px 18px;
    border: none;
    background: transparent;
    cursor: pointer;
    border-radius: 10px;
    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
    white-space: nowrap;
  }
  .profile-tab-btn:hover {
    color: var(--up-text);
    background: rgba(255, 255, 255, 0.03);
  }
  .profile-tab-btn.active {
    color: #fff;
    background: var(--up-red);
    box-shadow: 0 4px 12px rgba(208, 2, 27, 0.35);
  }

  /* Sidebar styling - Premium & Sticky */
  .profile-sidebar-card {
    background: var(--up-surface);
    border: 1px solid var(--up-border);
    border-radius: 16px;
    padding: 24px;
    display: flex;
    flex-direction: column;
    gap: 20px;
    height: fit-content;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
  }
  @media (min-width: 992px) {
    .profile-sidebar-card {
      position: sticky;
      top: 24px;
    }
  }

  /* Stat details */
  .profile-sidebar-stat-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 1px solid rgba(255,255,255,0.03);
    padding-bottom: 12px;
  }

  /* Role badge */
  .up-role-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 12px;
    border-radius: 30px;
    border: 1px solid;
    font-family: var(--up-font-body);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.02em;
  }

  .up-stat-button {
    background: transparent;
    border: none;
    cursor: pointer;
    font-family: var(--up-font-body);
    text-align: left;
    padding: 0;
    color: inherit;
    transition: color 0.15s;
  }
  .up-stat-button:hover { color: #fff; }

  .up-concert-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 12px;
    background: rgba(208,2,27,0.07);
    border: 1px solid rgba(208,2,27,0.18);
    border-radius: 6px;
    font-family: var(--up-font-body);
    font-size: 11px;
    font-weight: 600;
    color: rgba(208,2,27,0.9);
    transition: border-color 0.15s, background 0.15s;
    cursor: default;
    max-width: 100%;
  }
  .up-concert-badge:hover {
    border-color: rgba(208,2,27,0.4);
    background: rgba(208,2,27,0.12);
  }
  .up-concert-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--up-red); flex-shrink: 0; }

  .up-social-btn {
    width: 40px; height: 40px;
    border-radius: 8px;
    border: 1px solid;
    display: flex; align-items: center; justify-content: center;
    text-decoration: none;
    transition: background 0.15s, color 0.15s, border-color 0.15s, transform 0.1s;
  }
  .up-social-btn:hover { transform: translateY(-2px); }
  .up-social-btn-inactive { background: var(--up-surface2); border-color: var(--up-border); color: var(--up-dim); cursor: not-allowed; }

  .up-back-btn {
    display: inline-flex; align-items: center; gap: 6px;
    font-family: var(--up-font-body);
    font-size: 12px; font-weight: 600;
    color: var(--up-muted);
    background: none; border: none; cursor: pointer;
    padding: 6px 8px;
    border-radius: 6px;
    text-decoration: none;
    transition: color 0.15s, background 0.15s;
  }
  .up-back-btn:hover { color: var(--up-text); background: var(--up-surface2); }

  .up-error-icon {
    width: 56px; height: 56px;
    border-radius: 12px;
    background: rgba(208,2,27,0.08);
    border: 1px solid rgba(208,2,27,0.2);
    display: flex; align-items: center; justify-content: center;
  }

  @keyframes up-spin { to { transform: rotate(360deg); } }
  .up-spin { animation: up-spin 0.9s linear infinite; }
`;

function injectStyles() {
  if (document.getElementById("up-styles")) return;
  const el = document.createElement("style");
  el.id = "up-styles";
  el.textContent = STYLES;
  document.head.appendChild(el);
}

export function UserProfile() {
  injectStyles();
  const { username } = useParams();
  const { user: currentUser } = useAuthStore();
  const { showSuccess, showError } = useToast();

  const [activeTab, setActiveTab] = useState("posts");
  const [isAboutExpanded, setIsAboutExpanded] = useState(false);

  // Sorting / Filter options on profile
  const [postsFilter, setPostsFilter] = useState("new");
  const [showPostsFilterMenu, setShowPostsFilterMenu] = useState(false);

  const [commentsFilter, setCommentsFilter] = useState("new");
  const [showCommentsFilterMenu, setShowCommentsFilterMenu] = useState(false);

  // Pagination states
  const [threads, setThreads] = useState([]);
  const [threadsOffset, setThreadsOffset] = useState(0);
  const [hasMoreThreads, setHasMoreThreads] = useState(true);
  const [loadingThreads, setLoadingThreads] = useState(false);

  const [comments, setComments] = useState([]);
  const [commentsOffset, setCommentsOffset] = useState(0);
  const [hasMoreComments, setHasMoreComments] = useState(true);
  const [loadingComments, setLoadingComments] = useState(false);

  // Follow list modal states
  const [showFollowersModal, setShowFollowersModal] = useState(false);
  const [showFollowingModal, setShowFollowingModal] = useState(false);
  const [followersList, setFollowersList] = useState([]);
  const [followingList, setFollowingList] = useState([]);
  const [loadingFollows, setLoadingFollows] = useState(false);

  // 1. Fetch Profile document by username
  const { data: profile, loading: profileLoading, error: profileError, setData: setProfileData } = useQuery(
    cacheKey("profile", username),
    async () => {
      const res = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [
        Query.equal("username", username.toLowerCase())
      ]);
      if (!res.documents.length) throw new Error("User not found");
      return res.documents[0];
    },
    { ttl: 3 * 60 * 1000, enabled: !!username, deps: [username] }
  );

  // 2. Fetch Badges
  const { data: badges } = useQuery(
    cacheKey("user_badges", profile?.user_id),
    async () => {
      if (!profile?.user_id) return [];
      const res = await databases.listDocuments(DATABASE_ID, "concert_proofs", [
        Query.equal("user_id", profile.user_id),
        Query.equal("status", "approved"),
        Query.limit(50),
      ]);
      return res.documents;
    },
    { ttl: 5 * 60 * 1000, enabled: !!profile?.user_id, deps: [profile?.user_id] }
  );

  // 3. Fetch Flairs list (cached)
  const { data: flairDocs } = useQuery(
    cacheKey("forum::flairs"),
    fetchFlairs,
    { ttl: 15 * 60 * 1000 }
  );

  // Map flairs for instant lookups in cards
  const flairsMap = {};
  if (flairDocs) {
    flairDocs.forEach(f => {
      flairsMap[f.$id] = f;
    });
  }

  // 4. Fetch Bookmarks hook (own profile only)
  const isOwnProfile = currentUser?.$id === profile?.user_id;
  const { bookmarks, loading: bookmarksLoading, toggle: handleBookmarkToggle } = useBookmarks(isOwnProfile ? currentUser?.$id : null);

  // 5. Fetch Pinned Post Separately (if user has set cover pinned post ID)
  const { data: pinnedThread, setData: setPinnedThread } = useQuery(
    cacheKey("pinned-thread", profile?.pinned_thread_id),
    async () => {
      if (!profile?.pinned_thread_id) return null;
      try {
        return await databases.getDocument(DATABASE_ID, "forum_threads", profile.pinned_thread_id);
      } catch (err) {
        console.warn("Failed to fetch pinned thread:", err);
        return null;
      }
    },
    { ttl: 5 * 60 * 1000, enabled: !!profile?.pinned_thread_id, deps: [profile?.pinned_thread_id] }
  );

  // Profile Pinning Action
  const handleProfilePinToggle = async (threadId) => {
    if (!profile || !isOwnProfile) return;
    const isCurrentlyPinned = profile.pinned_thread_id === threadId;
    const newPinnedId = isCurrentlyPinned ? "" : threadId;
    try {
      await databases.updateDocument(DATABASE_ID, COLLECTION_ID, profile.$id, {
        pinned_thread_id: newPinnedId
      });
      
      // Update local profile state
      const updatedProfile = { ...profile, pinned_thread_id: newPinnedId };
      setProfileData(updatedProfile);

      // Update local pinned query state
      if (isCurrentlyPinned) {
        setPinnedThread(null);
      } else {
        const found = threads.find(t => t.$id === threadId) || 
                      bookmarks.find(t => t.$id === threadId);
        setPinnedThread(found || null);
      }
      
      showSuccess(isCurrentlyPinned ? "Post unpinned from profile." : "Post pinned to profile!");
    } catch (err) {
      console.error(err);
      showError("Failed to update pinned post.");
    }
  };

  // Reset feeds when profile page loads
  useEffect(() => {
    setThreads([]);
    setThreadsOffset(0);
    setHasMoreThreads(true);
    setComments([]);
    setCommentsOffset(0);
    setHasMoreComments(true);
    setActiveTab("posts");
  }, [username, profile?.user_id]);

  // Fetch threads with dynamic sorting filters
  const fetchUserThreads = async (reset = false) => {
    if (!profile?.user_id || loadingThreads) return;
    setLoadingThreads(true);
    try {
      const nextOffset = reset ? 0 : threadsOffset;
      const queries = [
        Query.equal("authorId", profile.user_id),
        Query.equal("deleted", false),
        Query.limit(10),
        Query.offset(nextOffset)
      ];

      // Dynamic sorting options
      if (postsFilter === "new") {
        queries.push(Query.orderDesc("$createdAt"));
      } else if (postsFilter === "hot") {
        queries.push(Query.orderDesc("lastActivityAt"));
      } else if (postsFilter === "top") {
        queries.push(Query.orderDesc("upvotes"));
      }

      const res = await databases.listDocuments(DATABASE_ID, "forum_threads", queries);
      if (reset) {
        setThreads(res.documents);
        setThreadsOffset(res.documents.length);
      } else {
        setThreads(p => [...p, ...res.documents]);
        setThreadsOffset(p => p + res.documents.length);
      }
      setHasMoreThreads(res.documents.length === 10);
    } catch (err) {
      console.error("[UserProfile] Error fetching threads:", err);
    } finally {
      setLoadingThreads(false);
    }
  };

  // Fetch comments with dynamic sorting filters
  const fetchUserComments = async (reset = false) => {
    if (!profile?.user_id || loadingComments) return;
    setLoadingComments(true);
    try {
      const nextOffset = reset ? 0 : commentsOffset;
      const queries = [
        Query.equal("authorId", profile.user_id),
        Query.equal("deleted", false),
        Query.limit(10),
        Query.offset(nextOffset)
      ];

      // Dynamic sorting options
      if (commentsFilter === "new") {
        queries.push(Query.orderDesc("$createdAt"));
      } else if (commentsFilter === "hot") {
        queries.push(Query.orderDesc("$createdAt"));
      } else if (commentsFilter === "top") {
        queries.push(Query.orderDesc("upvotes"));
      }

      const res = await databases.listDocuments(DATABASE_ID, "forum_replies", queries);
      if (reset) {
        setComments(res.documents);
        setCommentsOffset(res.documents.length);
      } else {
        setComments(p => [...p, ...res.documents]);
        setCommentsOffset(p => p + res.documents.length);
      }
      setHasMoreComments(res.documents.length === 10);
    } catch (err) {
      console.error("[UserProfile] Error fetching comments:", err);
    } finally {
      setLoadingComments(false);
    }
  };

  // Fetch feeds when sorting option changes
  useEffect(() => {
    if (profile?.user_id) {
      fetchUserThreads(true);
    }
  }, [postsFilter, profile?.user_id]);

  useEffect(() => {
    if (profile?.user_id) {
      fetchUserComments(true);
    }
  }, [commentsFilter, profile?.user_id]);

  // Initial trigger fetch
  useEffect(() => {
    if (!profile?.user_id) return;
    if (activeTab === "posts" && threads.length === 0) {
      fetchUserThreads(true);
    } else if (activeTab === "comments" && comments.length === 0) {
      fetchUserComments(true);
    }
  }, [activeTab, profile?.user_id]);

  // Modal open handlers
  const handleOpenFollowers = async () => {
    setShowFollowersModal(true);
    if (!profile?.user_id) return;
    setLoadingFollows(true);
    try {
      const ids = await getFollowers(profile.user_id);
      setFollowersList(ids);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingFollows(false);
    }
  };

  const handleOpenFollowing = async () => {
    setShowFollowingModal(true);
    if (!profile?.user_id) return;
    setLoadingFollows(true);
    try {
      const ids = await getFollowing(profile.user_id);
      setFollowingList(ids);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingFollows(false);
    }
  };

  if (profileLoading) {
    return <ProfileSkeleton />;
  }

  if (profileError || !profile) {
    return (
      <div className="up-wrap" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "70vh", padding: "24px", textAlign: "center" }}>
        <div className="up-error-icon" style={{ margin: "0 auto 20px" }}>
          <ShieldAlert size={24} color="#D0021B" />
        </div>
        <div style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 900, fontSize: 32, letterSpacing: "0.06em", textTransform: "uppercase", color: "#f0f0f0", marginBottom: 8 }}>
          User Not Found
        </div>
        <p style={{ fontFamily: "'DM Sans',sans-serif", fontSize: 13, color: "#888", marginBottom: 24, lineHeight: 1.6, maxWidth: 320 }}>
          The user <strong style={{ color: "#f0f0f0" }}>@{username}</strong> doesn't exist or hasn't set up their profile yet.
        </p>
        <Link to="/" className="up-back-btn">
          <ArrowLeft size={13} /> Back to Home
        </Link>
      </div>
    );
  }

  const roleConfig = getRoleConfig(profile.role);
  const formattedJoin = profile.join_date
    ? new Date(profile.join_date).toLocaleDateString(undefined, { year: "numeric", month: "long" })
    : null;
  const hasSocials = profile.instagram_link || profile.twitter_link || profile.discord_link || profile.reddit_link;

  // Filter out the pinned thread from the regular thread stream to prevent double display
  const filteredThreads = threads.filter(t => t.$id !== profile.pinned_thread_id);

  // Sidebar stats / social / badge content shared between mobile collapsible and desktop sidebar
  const renderAboutContent = () => (
    <>
      {/* Karma / Streak / XP */}
      <div className="flex flex-col gap-3">
        <div className="profile-sidebar-stat-row">
          <span className="text-xs text-[#888] font-semibold uppercase tracking-wider">Karma</span>
          <span className="font-display font-black text-xl text-[#f0f0f0] flex items-center gap-1">
            <Zap size={14} className="text-[#D0021B] fill-[#D0021B]" />
            {(profile.karma ?? 0).toLocaleString()}
          </span>
        </div>
        <div className="profile-sidebar-stat-row">
          <span className="text-xs text-[#888] font-semibold uppercase tracking-wider">Streak</span>
          <span className="font-display font-black text-xl text-[#ff7b00] flex items-center gap-1">
            <Flame size={14} className="text-[#ff7b00] fill-[#ff7b00]" />
            {profile.streak_days ?? 0} days
          </span>
        </div>
        <div className="profile-sidebar-stat-row">
          <span className="text-xs text-[#888] font-semibold uppercase tracking-wider">Total XP</span>
          <span className="font-display font-black text-xl text-[#fbbf24] flex items-center gap-1">
            <Award size={14} className="text-[#fbbf24]" />
            {(profile.xp ?? 0).toLocaleString()}
          </span>
        </div>
        {formattedJoin && (
          <div className="profile-sidebar-stat-row border-none pb-0">
            <span className="text-xs text-[#888] font-semibold uppercase tracking-wider">Cake Day</span>
            <span className="text-xs text-[#f0f0f0] flex items-center gap-1 font-semibold">
              <Calendar size={12} className="text-[#888]" />
              {formattedJoin}
            </span>
          </div>
        )}
      </div>

      {/* Social links */}
      <div className="border-t border-[#272727] pt-4">
        <div className="text-[10px] font-display font-black text-[#888] uppercase tracking-widest text-center mb-3">
          Social Channels
        </div>
        <div className="flex justify-center gap-3">
          <SocialButton href={profile.instagram_link} icon={InstagramIcon} label="Instagram" activeBg="rgba(225,48,108,0.08)" activeColor="#e1306c" activeBorder="rgba(225,48,108,0.22)" />
          <SocialButton href={profile.twitter_link} icon={TwitterIcon} label="Twitter" activeBg="rgba(29,161,242,0.08)" activeColor="#1da1f2" activeBorder="rgba(29,161,242,0.22)" />
          <SocialButton href={profile.discord_link} icon={DiscordIcon} label="Discord" activeBg="rgba(88,101,242,0.08)" activeColor="#5865f2" activeBorder="rgba(88,101,242,0.22)" />
          <SocialButton href={profile.reddit_link} icon={RedditIcon} label="Reddit" activeBg="rgba(255,69,0,0.08)" activeColor="#ff4500" activeBorder="rgba(255,69,0,0.22)" />
        </div>
        {!hasSocials && (
          <p style={{ textAlign: "center", fontSize: 11, color: "#444", marginTop: 10, fontFamily: "'DM Sans',sans-serif" }}>No socials connected.</p>
        )}
      </div>

      {/* Badges */}
      {badges?.length > 0 && (
        <div className="border-t border-[#272727] pt-4">
          <div className="text-[10px] font-display font-black text-[#888] uppercase tracking-widest mb-3">
            Concert Memories ({badges.length})
          </div>
          <div className="flex flex-col gap-2 max-h-[160px] overflow-y-auto pr-1 select-text">
            {badges.map(badge => (
              <div key={badge.$id} className="up-concert-badge" title={`Verified concert: ${badge.show_name}`}>
                <div className="up-concert-dot" />
                <span className="truncate text-xs font-medium">{badge.show_name}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );

  return (
    <div className="up-wrap px-4 md:px-8 py-6 relative select-none font-sans">
      {/* Ambient Red glow backdrop */}
      <div style={{ position: "fixed", top: 0, left: "50%", transform: "translateX(-50%)", width: "min(600px, 100vw)", height: "300px", background: `radial-gradient(ellipse, ${roleConfig.accentColor}12 0%, transparent 70%)`, pointerEvents: "none", zIndex: 0 }} />

      {/* Back button */}
      <div className="w-full max-w-6xl mx-auto mb-4 relative z-10">
        <Link to="/" className="up-back-btn">
          <ArrowLeft size={13} /> Back
        </Link>
      </div>

      {/* Profile Card Container */}
      <div className="w-full max-w-6xl mx-auto relative z-10">
        
        {/* Unified Premium Card */}
        <div className="profile-header-card">
          {/* Cover Photo Banner */}
          <div className="profile-cover-banner">
            {profile.cover_url ? (
              <img src={profile.cover_url} alt="" className="profile-cover-img" />
            ) : (
              <div className="w-full h-full bg-gradient-to-r from-[#151515] to-[#1e1e1e]" />
            )}
          </div>

          {/* Profile Identity Details and Bio Container */}
          <div className="p-5 md:p-6 flex flex-col gap-6">
            
            {/* Top row elements (Avatar, Titles, Button) */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              
              <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5 text-center sm:text-left">
                {/* Avatar overlapping cover photo by exactly half */}
                <div className="profile-avatar-wrap">
                  <div className="up-avatar-ring">
                    {profile.avatar_url ? (
                      <img src={profile.avatar_url} alt="" className="up-avatar-img" />
                    ) : (
                      <div className="up-avatar-placeholder">
                        <User size={36} color="var(--up-dim)" />
                      </div>
                    )}
                  </div>
                </div>

                {/* Username + handle + roles */}
                <div className="space-y-2">
                  <h1 className="font-display font-bold text-lg md:text-xl uppercase tracking-wider text-white leading-none">
                    @{profile.username}
                  </h1>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
                    <span className="up-role-badge" style={{ background: roleConfig.bg, borderColor: roleConfig.border, color: roleConfig.color }}>
                      {roleConfig.icon} {roleConfig.label}
                    </span>
                    
                    {/* Followers/Following statistics clickable */}
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 text-xs text-[#888] font-semibold font-mono tracking-wider uppercase">
                      <button onClick={handleOpenFollowers} className="up-stat-button hover:text-white transition-colors">
                        <strong className="text-white text-sm">{(profile.follower_count ?? 0)}</strong> followers
                      </button>
                      <span className="text-zinc-700 font-normal select-none">•</span>
                      <button onClick={handleOpenFollowing} className="up-stat-button hover:text-white transition-colors">
                        <strong className="text-white text-sm">{(profile.following_count ?? 0)}</strong> following
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action button: Edit profile OR follow button */}
              <div className="flex justify-center sm:justify-start shrink-0">
                {isOwnProfile ? (
                  <Link
                    to="/dashboard/settings"
                    className="inline-flex items-center justify-center gap-2 bg-zinc-900 border border-zinc-800 hover:border-rose-500/40 hover:bg-rose-500/5 text-white font-bold rounded-xl text-xs uppercase tracking-wider transition-all duration-200 active:scale-95 shadow-md"
                    style={{ padding: "10px 20px" }}
                  >
                    <Settings size={14} className="text-[#D0021B] flex-shrink-0" />
                    <span className="leading-none">Edit Profile</span>
                  </Link>
                ) : (
                  <FollowButton targetUserId={profile.user_id} size="md" />
                )}
              </div>

            </div>

            {/* Description block (clean, no quote borders/italics) */}
            {profile.bio && (
              <div className="border-t border-[#272727] pt-4">
                <p className="text-xs md:text-sm text-zinc-400 font-sans leading-relaxed">
                  {profile.bio.replace(/^["']|["']$/g, '')}
                </p>
              </div>
            )}

            {/* Collapsible About Section inside card for Mobile Only */}
            <div className="md:hidden border-t border-[#272727] pt-5">
              <button
                onClick={() => setIsAboutExpanded(!isAboutExpanded)}
                className="w-full flex items-center justify-between text-xs font-bold text-[#888] uppercase tracking-wider bg-transparent border-none py-1 cursor-pointer"
              >
                <span>Profile Stats & Memories</span>
                {isAboutExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
              <AnimatePresence>
                {isAboutExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.25, ease: "easeOut" }}
                    className="flex flex-col gap-6 mt-5 overflow-hidden"
                  >
                    {renderAboutContent()}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

          </div>
        </div>

        {/* Main Grid View */}
        <div className="profile-grid">
          
          {/* Main Feed Column (Left) */}
          <div className="flex flex-col gap-4 min-w-0 w-full">
            
            {/* Header controls layout: tab switcher + filters */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-2">
              
              {/* Tab selector */}
              <div className="profile-tab-header mb-0">
                <button
                  onClick={() => setActiveTab("posts")}
                  className={`profile-tab-btn ${activeTab === "posts" ? "active" : ""}`}
                >
                  Posts
                </button>
                <button
                  onClick={() => setActiveTab("comments")}
                  className={`profile-tab-btn ${activeTab === "comments" ? "active" : ""}`}
                >
                  Comments
                </button>
                {isOwnProfile && (
                  <button
                    onClick={() => setActiveTab("saved")}
                    className={`profile-tab-btn ${activeTab === "saved" ? "active" : ""}`}
                  >
                    Saved
                  </button>
                )}
              </div>

              {/* Dynamic Filters dropdown based on active tab */}
              {activeTab === "posts" && (
                <div className="relative shrink-0 select-none">
                  <button
                    onClick={() => setShowPostsFilterMenu(!showPostsFilterMenu)}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-zinc-900 border border-zinc-800 hover:border-rose-500/30 text-zinc-300 hover:text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer active:scale-95 shadow-md"
                  >
                    <SlidersHorizontal size={12} className="text-[#D0021B]" />
                    <span>SORT BY: {postsFilter}</span>
                    <ChevronDown size={12} className="text-zinc-500 transition-transform duration-200" style={showPostsFilterMenu ? { transform: "rotate(180deg)" } : {}} />
                  </button>
                  
                  {showPostsFilterMenu && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setShowPostsFilterMenu(false)} />
                      <div className="absolute right-0 mt-1.5 w-36 bg-zinc-950 border border-zinc-800 rounded-xl py-1.5 shadow-2xl z-50 flex flex-col font-sans text-xs">
                        <div className="px-3.5 py-1 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                          Sort by
                        </div>
                        <button
                          onClick={() => { setPostsFilter("hot"); setShowPostsFilterMenu(false); }}
                          className={`w-full text-left px-3.5 py-2 hover:bg-rose-500/10 hover:text-rose-400 flex items-center gap-2 transition-colors cursor-pointer ${postsFilter === "hot" ? "text-rose-500 font-bold bg-rose-500/5" : "text-zinc-400"}`}
                        >
                          <Flame size={12} /> Hot
                        </button>
                        <button
                          onClick={() => { setPostsFilter("new"); setShowPostsFilterMenu(false); }}
                          className={`w-full text-left px-3.5 py-2 hover:bg-rose-500/10 hover:text-rose-400 flex items-center gap-2 transition-colors cursor-pointer ${postsFilter === "new" ? "text-rose-500 font-bold bg-rose-500/5" : "text-zinc-400"}`}
                        >
                          <Clock size={12} /> New
                        </button>
                        <button
                          onClick={() => { setPostsFilter("top"); setShowPostsFilterMenu(false); }}
                          className={`w-full text-left px-3.5 py-2 hover:bg-rose-500/10 hover:text-rose-400 flex items-center gap-2 transition-colors cursor-pointer ${postsFilter === "top" ? "text-rose-500 font-bold bg-rose-500/5" : "text-zinc-400"}`}
                        >
                          <Trophy size={12} /> Top
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {activeTab === "comments" && (
                <div className="relative shrink-0 select-none">
                  <button
                    onClick={() => setShowCommentsFilterMenu(!showCommentsFilterMenu)}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-zinc-900 border border-zinc-800 hover:border-rose-500/30 text-zinc-300 hover:text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer active:scale-95 shadow-md"
                  >
                    <SlidersHorizontal size={12} className="text-[#D0021B]" />
                    <span>SORT BY: {commentsFilter}</span>
                    <ChevronDown size={12} className="text-zinc-500 transition-transform duration-200" style={showCommentsFilterMenu ? { transform: "rotate(180deg)" } : {}} />
                  </button>
                  
                  {showCommentsFilterMenu && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setShowCommentsFilterMenu(false)} />
                      <div className="absolute right-0 mt-1.5 w-36 bg-zinc-950 border border-zinc-800 rounded-xl py-1.5 shadow-2xl z-50 flex flex-col font-sans text-xs">
                        <div className="px-3.5 py-1 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                          Sort by
                        </div>
                        <button
                          onClick={() => { setCommentsFilter("hot"); setShowCommentsFilterMenu(false); }}
                          className={`w-full text-left px-3.5 py-2 hover:bg-rose-500/10 hover:text-rose-400 flex items-center gap-2 transition-colors cursor-pointer ${commentsFilter === "hot" ? "text-rose-500 font-bold bg-rose-500/5" : "text-zinc-400"}`}
                        >
                          <Flame size={12} /> Hot
                        </button>
                        <button
                          onClick={() => { setCommentsFilter("new"); setShowCommentsFilterMenu(false); }}
                          className={`w-full text-left px-3.5 py-2 hover:bg-rose-500/10 hover:text-rose-400 flex items-center gap-2 transition-colors cursor-pointer ${commentsFilter === "new" ? "text-rose-500 font-bold bg-rose-500/5" : "text-zinc-400"}`}
                        >
                          <Clock size={12} /> New
                        </button>
                        <button
                          onClick={() => { setCommentsFilter("top"); setShowCommentsFilterMenu(false); }}
                          className={`w-full text-left px-3.5 py-2 hover:bg-rose-500/10 hover:text-rose-400 flex items-center gap-2 transition-colors cursor-pointer ${commentsFilter === "top" ? "text-rose-500 font-bold bg-rose-500/5" : "text-zinc-400"}`}
                        >
                          <Trophy size={12} /> Top
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

            </div>

            {/* Feeds list wrapper */}
            <div className="space-y-4">
              
              {/* Posts Tab */}
              {activeTab === "posts" && (
                <>
                  {/* Top: render user profile pinned post */}
                  {pinnedThread && (
                    <ThreadCard
                      key={pinnedThread.$id}
                      thread={pinnedThread}
                      authorProfile={profile}
                      flair={flairsMap[pinnedThread.flairId]}
                      currentUserId={currentUser?.$id}
                      isProfileView={true}
                      isProfilePinned={true}
                      isOwnProfile={isOwnProfile}
                      onProfilePinToggle={handleProfilePinToggle}
                    />
                  )}

                  {/* Regular threads stream */}
                  {filteredThreads.length === 0 && !pinnedThread && !loadingThreads ? (
                    <div className="py-16 text-center border border-[#272727] bg-[#151515] rounded-2xl shadow-inner">
                      <p className="text-sm text-[#888]">No discussions started yet.</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {filteredThreads.map(thread => (
                        <ThreadCard
                          key={thread.$id}
                          thread={thread}
                          authorProfile={profile}
                          flair={flairsMap[thread.flairId]}
                          currentUserId={currentUser?.$id}
                          isProfileView={true}
                          isProfilePinned={false}
                          isOwnProfile={isOwnProfile}
                          onProfilePinToggle={handleProfilePinToggle}
                        />
                      ))}
                    </div>
                  )}

                  {/* Load more button posts */}
                  {hasMoreThreads && filteredThreads.length > 0 && (
                    <button
                      onClick={() => fetchUserThreads(false)}
                      disabled={loadingThreads}
                      className="w-full flex items-center justify-center gap-2 py-3 border border-zinc-800 bg-zinc-950/60 hover:bg-zinc-950/80 active:scale-[0.99] text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-200"
                    >
                      {loadingThreads ? (
                        <>
                          <Loader2 size={13} className="animate-spin" />
                          Loading...
                        </>
                      ) : (
                        "Load More Discussions"
                      )}
                    </button>
                  )}
                </>
              )}

              {/* Comments Tab */}
              {activeTab === "comments" && (
                <>
                  {comments.length === 0 && !loadingComments ? (
                    <div className="py-16 text-center border border-[#272727] bg-[#151515] rounded-2xl shadow-inner">
                      <p className="text-sm text-[#888]">No comments posted yet.</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {comments.map(reply => (
                        <ReplyCard 
                          key={reply.$id} 
                          reply={reply} 
                          authorProfile={profile} 
                        />
                      ))}
                    </div>
                  )}

                  {/* Load more button comments */}
                  {hasMoreComments && comments.length > 0 && (
                    <button
                      onClick={() => fetchUserComments(false)}
                      disabled={loadingComments}
                      className="w-full flex items-center justify-center gap-2 py-3 border border-zinc-800 bg-zinc-950/60 hover:bg-zinc-950/80 active:scale-[0.99] text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-200"
                    >
                      {loadingComments ? (
                        <>
                          <Loader2 size={13} className="animate-spin" />
                          Loading...
                        </>
                      ) : (
                        "Load More Comments"
                      )}
                    </button>
                  )}
                </>
              )}

              {/* Saved Tab (Own profile only) */}
              {activeTab === "saved" && isOwnProfile && (
                <>
                  {bookmarksLoading ? (
                    <div className="py-16 flex justify-center">
                      <Loader2 size={20} className="animate-spin text-[#D0021B]" />
                    </div>
                  ) : bookmarks.length === 0 ? (
                    <div className="py-16 text-center border border-[#272727] bg-[#151515] rounded-2xl shadow-inner">
                      <p className="text-sm text-[#888]">No bookmarked discussions yet.</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {bookmarks.map(thread => (
                        <ThreadCard
                          key={thread.$id}
                          thread={thread}
                          authorProfile={profile}
                          flair={flairsMap[thread.flairId]}
                          currentUserId={currentUser?.$id}
                          isProfileView={true}
                          isProfilePinned={profile.pinned_thread_id === thread.$id}
                          isOwnProfile={isOwnProfile}
                          onProfilePinToggle={handleProfilePinToggle}
                          onBookmarkToggle={handleBookmarkToggle}
                        />
                      ))}
                    </div>
                  )}
                </>
              )}

            </div>
          </div>

          {/* Desktop Right Sidebar Column */}
          <div className="hidden md:flex flex-col gap-4 min-w-0">
            <div className="profile-sidebar-card">
              <div className="font-display font-bold text-sm text-[#f0f0f0] uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-[#272727]">
                <User size={14} className="text-[#D0021B]" /> About @{profile.username}
              </div>
              {renderAboutContent()}
            </div>
          </div>

        </div>
      </div>

      {/* Lazy List Modal: Followers */}
      <FollowModal
        isOpen={showFollowersModal}
        onClose={() => setShowFollowersModal(false)}
        title={`${profile.follower_count ?? 0} Followers`}
        userIds={followersList}
        isLoading={loadingFollows}
      />

      {/* Lazy List Modal: Following */}
      <FollowModal
        isOpen={showFollowingModal}
        onClose={() => setShowFollowingModal(false)}
        title={`Following ${profile.following_count ?? 0} members`}
        userIds={followingList}
        isLoading={loadingFollows}
      />
    </div>
  );
}