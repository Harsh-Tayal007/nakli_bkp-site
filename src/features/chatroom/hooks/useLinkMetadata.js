import { useState, useEffect } from "react";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { stripHtml } from "../helpers";
import { useEmbedLoading } from "../context/EmbedLoadingContext";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const ART_COLL = "artworks";
const THREADS_COLL = import.meta.env.VITE_APPWRITE_COLLECTION_FORUM_THREADS || "forum_threads";
const REPLIES_COLL = import.meta.env.VITE_APPWRITE_COLLECTION_FORUM_REPLIES || "forum_replies";
const USERS_COLL = import.meta.env.VITE_APPWRITE_COLLECTION_USERS || "users";

const CACHE_KEY = "hb_link_meta_cache";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours cache TTL

const metadataCache = (() => {
  try {
    const stored = localStorage.getItem(CACHE_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch {
    return {};
  }
})();

function saveCacheToStorage() {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(metadataCache));
  } catch (e) {
    console.warn("[useLinkMetadata] Failed to save cache to localStorage:", e);
  }
}

const pendingRequests = {}; // { url: Promise }

/**
 * Extracts the first URL from a text message.
 */
export function extractFirstUrl(text) {
  if (!text) return null;
  // Regex matching http/https or www. urls
  const regex = /(https?:\/\/[^\s<>"]+|www\.[^\s<>"]+)/gi;
  const match = text.match(regex);
  if (match && match[0]) {
    let url = match[0];
    if (url.toLowerCase().startsWith("www.")) {
      url = "https://" + url;
    }
    return url;
  }
  return null;
}

/**
 * Client-side URL type detection based on hostname / pathname.
 */
export function detectUrlType(urlStr) {
  if (!urlStr) return { type: null, value: null };
  try {
    let pathname = "";
    let search = "";
    let hostname = "";
    let hash = "";

    if (urlStr.startsWith("/") || urlStr.startsWith(".")) {
      let cleanUrl = urlStr;
      const hashIndex = cleanUrl.indexOf("#");
      if (hashIndex !== -1) {
        hash = cleanUrl.substring(hashIndex);
        cleanUrl = cleanUrl.substring(0, hashIndex);
      }
      const queryIndex = cleanUrl.indexOf("?");
      if (queryIndex !== -1) {
        search = cleanUrl.substring(queryIndex);
        pathname = cleanUrl.substring(0, queryIndex);
      } else {
        pathname = cleanUrl;
      }
    } else {
      const url = new URL(urlStr);
      pathname = url.pathname;
      search = url.search;
      hostname = url.hostname.toLowerCase();
      hash = url.hash;
    }

    // Check if it is an internal Artwork link (/gallery?search=...)
    if (pathname === "/gallery" || pathname.endsWith("/gallery")) {
      const params = new URLSearchParams(search);
      const searchParam = params.get("search");
      if (searchParam) {
        return { type: "artwork", value: searchParam };
      }
    }

    // Check if it is an internal Forum thread/reply link (/forum/threadId)
    const forumMatch = pathname.match(/\/forum\/([a-zA-Z0-9_-]+)/);
    if (forumMatch && forumMatch[1]) {
      const threadId = forumMatch[1];
      const params = new URLSearchParams(search);
      let replyId = params.get("focus");
      if (!replyId && hash) {
        const hashMatch = hash.match(/#?reply-([a-zA-Z0-9_-]+)/);
        if (hashMatch) {
          replyId = hashMatch[1];
        }
      }
      if (replyId) {
        return { type: "forum-reply", value: { threadId, replyId } };
      }
      return { type: "forum", value: threadId };
    }

    // Branded 3rd party handlers
    if (hostname.includes("spotify.com")) {
      return { type: "spotify", value: urlStr };
    }
    if (hostname.includes("youtube.com") || hostname.includes("youtu.be")) {
      return { type: "youtube", value: urlStr };
    }
    if (hostname.includes("instagram.com")) {
      return { type: "instagram", value: urlStr };
    }
    if (hostname.includes("twitter.com") || hostname === "x.com" || hostname.includes("x.com")) {
      return { type: "twitter", value: urlStr };
    }
    if (hostname.includes("reddit.com")) {
      return { type: "reddit", value: urlStr };
    }

    return { type: "generic", value: urlStr };
  } catch (e) {
    return { type: "generic", value: urlStr };
  }
}

/**
 * Helper to fetch and cache metadata based on detected URL type.
 */
async function fetchMetadata(url, type, value) {
  const cached = metadataCache[url];
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.data;
  }

  if (pendingRequests[url]) {
    return pendingRequests[url];
  }

  const promise = (async () => {
    try {
      if (type === "artwork") {
        const res = await databases.listDocuments(DATABASE_ID, ART_COLL, [
          Query.equal("title", value),
          Query.equal("status", "approved"),
          Query.limit(1)
        ]);
        if (res.documents.length > 0) {
          const art = res.documents[0];
          return {
            id: art.$id,
            title: art.title,
            description: art.description || "",
            image: art.image_url,
            artist_credit: art.artist_credit || "",
            artist_credit_link: art.artist_credit_link || "",
            username: art.username,
            avatar_url: art.avatar_url || ""
          };
        } else {
          throw new Error("Artwork not found or pending review.");
        }
      }

      if (type === "forum-reply") {
        const reply = await databases.getDocument(DATABASE_ID, REPLIES_COLL, value.replyId);
        if (reply.deleted) {
          throw new Error("Reply has been deleted.");
        }
        let threadTitle = "Forum Post";
        try {
          const thread = await databases.getDocument(DATABASE_ID, THREADS_COLL, value.threadId);
          threadTitle = thread.title;
        } catch (threadErr) {
          console.warn("[useLinkMetadata] Failed fetching parent thread:", threadErr);
        }
        let author = null;
        if (reply.authorId) {
          try {
            author = await databases.getDocument(DATABASE_ID, USERS_COLL, reply.authorId);
          } catch (err) {
            console.warn("[useLinkMetadata] Failed fetching reply author profile:", err);
          }
        }
        return {
          id: reply.$id,
          threadId: value.threadId,
          threadTitle,
          content: reply.content ? stripHtml(reply.content) : "",
          gifUrl: reply.gifUrl || null,
          imageUrl: reply.imageUrl || null,
          upvotes: reply.upvotes || 0,
          authorName: author?.username || "unknown",
          authorAvatar: author?.avatar_url || "",
          authorId: reply.authorId
        };
      }

      if (type === "forum") {
        const thread = await databases.getDocument(DATABASE_ID, THREADS_COLL, value);
        if (thread.deleted) {
          throw new Error("Thread has been deleted.");
        }
        let author = null;
        if (thread.authorId) {
          try {
            author = await databases.getDocument(DATABASE_ID, USERS_COLL, thread.authorId);
          } catch (err) {
            console.warn("[useLinkMetadata] Failed fetching author profile:", err);
          }
        }
        return {
          id: thread.$id,
          title: thread.title,
          content: thread.content ? stripHtml(thread.content) : "",
          repliesCount: thread.repliesCount || 0,
          viewCount: thread.viewCount || 0,
          upvotes: thread.upvotes || 0,
          isLocked: thread.isLocked || false,
          isPinned: thread.isPinned || false,
          authorName: author?.username || "unknown",
          authorAvatar: author?.avatar_url || "",
          authorId: thread.authorId
        };
      }

      // External 3rd party or generic link via Microlink API
      const response = await fetch(`https://api.microlink.io?url=${encodeURIComponent(url)}`);
      if (!response.ok) {
        throw new Error(`HTTP error ${response.status}`);
      }
      const json = await response.json();
      if (json.status !== "success") {
        throw new Error(json.message || "Microlink failed to fetch metadata.");
      }
      const d = json.data;
      return {
        title: d.title || "",
        description: d.description || "",
        image: d.image?.url || d.logo?.url || null,
        logo: d.logo?.url || null,
        publisher: d.publisher || "",
        url: d.url || url
      };
    } catch (err) {
      console.error(`[useLinkMetadata] Fetch error for ${url}:`, err);
      throw err;
    }
  })();

  pendingRequests[url] = promise;

  try {
    const data = await promise;
    metadataCache[url] = { data, fetchedAt: Date.now() };
    saveCacheToStorage();
    return data;
  } finally {
    delete pendingRequests[url];
  }
}

/**
 * React hook for loading embed previews reactive to message content.
 */
export function useLinkMetadata(messageText) {
  const url = extractFirstUrl(messageText);
  const { type, value } = detectUrlType(url);
  const serializedValue = value && typeof value === "object" ? JSON.stringify(value) : value;

  const { registerEmbedStart, registerEmbedFinish } = useEmbedLoading();

  const cached = url ? metadataCache[url] : null;
  const isCachedValid = cached && (Date.now() - cached.fetchedAt < CACHE_TTL_MS);

  const [state, setState] = useState({
    data: isCachedValid ? cached.data : null,
    loading: !!url && !isCachedValid,
    error: null,
    type,
    resolvedUrl: url
  });

  useEffect(() => {
    if (!url) {
      setState({
        data: null,
        loading: false,
        error: null,
        type: null,
        resolvedUrl: null
      });
      return;
    }

    const cached = metadataCache[url];
    if (cached && (Date.now() - cached.fetchedAt < CACHE_TTL_MS)) {
      setState({
        data: cached.data,
        loading: false,
        error: null,
        type,
        resolvedUrl: url
      });
      return;
    }

    let isSubscribed = true;
    let hasRegistered = false;

    // Immediately show loaders with type hints
    setState({
      data: null,
      loading: true,
      error: null,
      type,
      resolvedUrl: url
    });

    registerEmbedStart();
    hasRegistered = true;

    fetchMetadata(url, type, value)
      .then((data) => {
        if (isSubscribed) {
          setState({
            data,
            loading: false,
            error: null,
            type,
            resolvedUrl: url
          });
        }
        if (hasRegistered) {
          registerEmbedFinish();
          hasRegistered = false;
        }
      })
      .catch((err) => {
        if (isSubscribed) {
          setState({
            data: null,
            loading: false,
            error: err,
            type,
            resolvedUrl: url
          });
        }
        if (hasRegistered) {
          registerEmbedFinish();
          hasRegistered = false;
        }
      });

    return () => {
      isSubscribed = false;
      if (hasRegistered) {
        registerEmbedFinish();
        hasRegistered = false;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, type, serializedValue, registerEmbedStart, registerEmbedFinish]);

  return state;
}
