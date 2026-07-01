import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { databases } from "@/lib/appwrite";
import { useNavigate } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import { useAuthStore } from "@/store/useAuthStore";
import { useToast } from "@/context/ToastContext";
import { motion, AnimatePresence } from "framer-motion";
import {
  Loader2, Sparkles, MessageSquare, ChevronLeft, AlertTriangle
} from "lucide-react";

import { EMPTY_ARRAY } from "../../features/chatroom/constants";
import { getDaySeparatorText } from "../../features/chatroom/helpers";
import { useChatMessages } from "../../features/chatroom/hooks/useChatMessages";
import { useChatTyping } from "../../features/chatroom/hooks/useChatTyping";
import { useChatReactions } from "../../features/chatroom/hooks/useChatReactions";
import { useChatSeen } from "../../features/chatroom/hooks/useChatSeen";
import { useChatScroll } from "../../features/chatroom/hooks/useChatScroll";
import { useChatInput } from "../../features/chatroom/hooks/useChatInput";
import { useMentions } from "../../features/chatroom/hooks/useMentions";

import { TypingIndicator } from "../../features/chatroom/components/TypingIndicator";
import { ImageLightbox } from "../../features/chatroom/components/ImageLightbox";
import { MessageBubbleMemo } from "../../features/chatroom/components/MessageBubble";
import { ChatInputBar } from "../../features/chatroom/components/ChatInputBar";
import { ReactionsModal } from "../../features/chatroom/components/ReactionsModal";
import { EmbedLoadingProvider, useEmbedLoading } from "../../features/chatroom/context/EmbedLoadingContext";

function ChatroomInner() {
  const { user, profile } = useAuthStore();
  const navigate = useNavigate();
  const { showSuccess, showError } = useToast();

  const triggerAuthModal = useCallback(() => {
    window.dispatchEvent(
      new CustomEvent("trigger-auth-modal", {
        detail: { title: "Sign in to use Chatroom" },
      })
    );
  }, []);

  const scrollContainerRef = useRef(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const textareaRef = useRef(null);
  const giphyContainerRef = useRef(null);
  const imageInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const typingTimerRef = useRef(null);

  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [draggedMsgId, setDraggedMsgId] = useState(null);
  const [dragViewMode, setDragViewMode] = useState("both");
  const [lightboxSrc, setLightboxSrc] = useState(null);
  const [reactionsModalMsgId, setReactionsModalMsgId] = useState(null);
  const [activeReactionsTab, setActiveReactionsTab] = useState("All");
  const [highlightedMsgId, setHighlightedMsgId] = useState(null);
  const [inputBarHeight, setInputBarHeight] = useState(90);

  useEffect(() => {
    const el = document.querySelector(".chat-input-bar");
    if (!el) return;

    const observer = new ResizeObserver((entries) => {
      for (let entry of entries) {
        setInputBarHeight(entry.target.offsetHeight);
      }
    });

    observer.observe(el);

    return () => observer.disconnect();
  }, []);

  // Giphy search state coords
  const [showGiphy, setShowGiphy] = useState(false);
  const [giphySearch, setGiphySearch] = useState("");
  const [giphyGifs, setGiphyGifs] = useState([]);
  const [loadingGiphy, setLoadingGiphy] = useState(false);
  const [giphyError, setGiphyError] = useState("");
  const [activeGiphyCategory, setActiveGiphyCategory] = useState("trending");

  const dragLockRef = useRef(false);
  const globalHoldTimerRef = useRef(null);
  const isManualCloseRef = useRef(false);
  const showGiphyRef = useRef(showGiphy);
  const lightboxSrcRef = useRef(lightboxSrc);

  useEffect(() => {
    showGiphyRef.current = showGiphy;
  }, [showGiphy]);
  useEffect(() => {
    lightboxSrcRef.current = lightboxSrc;
  }, [lightboxSrc]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const observer = new ResizeObserver(() => {
      console.log(
        "[HEIGHT CHANGE]",
        JSON.stringify({
          scrollHeight: el.scrollHeight,
          time: Date.now()
        })
      );
    });

    observer.observe(el);

    return () => observer.disconnect();
  }, []);

  const lockDragBriefly = useCallback(() => {
    dragLockRef.current = true;
    const release = () => {
      dragLockRef.current = false;
    };
    requestAnimationFrame(() => requestAnimationFrame(release));
  }, []);

  const cancelGlobalHold = useCallback(() => {
    if (globalHoldTimerRef.current) {
      clearTimeout(globalHoldTimerRef.current);
      globalHoldTimerRef.current = null;
    }
  }, []);

  // Sync scroll badge and lists
  const programmaticScrollRef = useRef(false);
  const setNewMessagesCountRef = useRef(null);
  const setLatestNewMessageRef = useRef(null);

  // Custom Hooks calls
  const {
    messages,
    reactionsMap,
    loadingHistory,
    hasMore,
    loadingMore,
    loadOlderMessages,
    messagesRef,
    setMessages,
    fetchReactionsFor,
  } = useChatMessages({
    user,
    scrollContainerRef,
    messagesEndRef,
    programmaticScrollRef,
    setNewMessagesCount: (val) => setNewMessagesCountRef.current?.(val),
    setLatestNewMessage: (val) => setLatestNewMessageRef.current?.(val),
  });

  const { typers, isTyping, setIsTyping, setTypingStatus } = useChatTyping({
    user,
    profile,
  });

  const { handleToggleReaction } =
    useChatReactions({
      user,
      profile,
      triggerAuthModal,
      showError,
      reactionsMap,
      fetchReactionsFor,
    });

  // reactionsEnabled / setReactionsMap stubs (store handles all mutation)
  const reactionsEnabled = { current: true };
  const setReactionsMap  = () => {};

  const { seenMap, setSeenMap, seenEnabled } = useChatSeen({
    user,
    profile,
    messages,
    loadingHistory,
  });

  const { pendingEmbeds } = useEmbedLoading();

  const scrollInfo = useChatScroll({
    scrollContainerRef,
    messagesEndRef,
    loadOlderMessages,
    hasMore,
    loadingMore,
    loadingHistory,
    draggedMsgId,
    setDraggedMsgId,
    dragLockRef,
    cancelGlobalHold,
    messagesRef,
    pendingEmbeds,
  });

  // Keep references stable for real-time messages callbacks
  setNewMessagesCountRef.current = scrollInfo.setNewMessagesCount;
  setLatestNewMessageRef.current = scrollInfo.setLatestNewMessage;

  const chatInput = useChatInput({
    user,
    profile,
    scrollContainerRef,
    programmaticScrollRef: scrollInfo.programmaticScrollRef,
    setTypingStatus,
    showSuccess,
    showError,
    triggerAuthModal,
    messages,
    setMessages,
    messagesRef,
    reactionsMap,
    seenMap,
    reactionsEnabled,
    seenEnabled,
    textareaRef,
    inputRef,
    imageInputRef,
    cameraInputRef,
    setShowGiphy,
  });

  const {
    mentionSearch,
    mentionSuggestions,
    showMentions,
    mentionIndex,
    setMentionIndex,
    setShowMentions,
    handleSelectMention,
    setMentionSearch,
    setMentionSuggestions,
  } = useMentions({
    messageText: chatInput.messageText,
    setMessageText: chatInput.setMessageText,
    inputRef,
  });

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Track active page + broadcast to SW (Gate 4)
  useEffect(() => {
    const notifySW = (active) => {
      if (Capacitor.isNativePlatform()) return;
      navigator.serviceWorker?.ready
        .then((reg) => {
          reg.active?.postMessage({ type: "CHATROOM_ACTIVE", active });
        })
        .catch(() => {});
    };
    notifySW(true);

    const handleVisibility = () => notifySW(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      notifySW(false);
      document.removeEventListener("visibilitychange", handleVisibility);
      if (globalHoldTimerRef.current) clearTimeout(globalHoldTimerRef.current);
      clearTimeout(typingTimerRef.current);
    };
  }, []);

  // Capturing back gesture handler to cleanly close GIPHY bottom sheet or Image Lightbox
  useEffect(() => {
    if (!isMobile) return;

    const handlePopState = (e) => {
      if (isManualCloseRef.current) {
        isManualCloseRef.current = false;
        e.stopImmediatePropagation();
        return;
      }

      if (lightboxSrcRef.current) {
        e.stopImmediatePropagation();
        setLightboxSrc(null);
        return;
      }

      if (showGiphyRef.current) {
        e.stopImmediatePropagation();
        setShowGiphy(false);
      }
    };

    window.addEventListener("popstate", handlePopState, true);
    return () => {
      window.removeEventListener("popstate", handlePopState, true);
    };
  }, [isMobile]);

  // Push dummy state to window history when GIPHY bottom sheet is shown
  useEffect(() => {
    if (!isMobile) return;

    if (showGiphy) {
      if (!window.history.state?.giphyOpen) {
        window.history.pushState({ giphyOpen: true }, "");
      }
    } else {
      if (window.history.state?.giphyOpen) {
        isManualCloseRef.current = true;
        window.history.back();
      }
    }
  }, [showGiphy, isMobile]);

  // Push dummy state to window history when Image Lightbox is shown
  useEffect(() => {
    if (!isMobile) return;

    if (lightboxSrc) {
      if (!window.history.state?.lightboxOpen) {
        window.history.pushState({ lightboxOpen: true }, "");
      }
    } else {
      if (window.history.state?.lightboxOpen) {
        isManualCloseRef.current = true;
        window.history.back();
      }
    }
  }, [lightboxSrc, isMobile]);

  const handleStartHold = useCallback(
    (msgId) => {
      if (!user) {
        triggerAuthModal();
        return;
      }
      cancelGlobalHold();
      globalHoldTimerRef.current = setTimeout(() => {
        setDragViewMode("both");
        lockDragBriefly();
        setDraggedMsgId(msgId);
        if (navigator.vibrate) {
          navigator.vibrate([10]);
        }
      }, 350);
    },
    [user, triggerAuthModal, cancelGlobalHold, lockDragBriefly]
  );

  const handleEnterDrag = useCallback(
    (id, mode = "both") => {
      if (!user) {
        triggerAuthModal();
        return;
      }
      lockDragBriefly();
      setDragViewMode(mode);
      setDraggedMsgId(id);
    },
    [user, triggerAuthModal, lockDragBriefly]
  );

  const handleExitDrag = useCallback((force = false) => {
    if (dragLockRef.current && force !== true) return;
    setDraggedMsgId(null);
  }, []);

  const handleReply = useCallback(
    (r) => {
      if (!user) {
        triggerAuthModal();
        return;
      }
      chatInput.setReplyingTo(r);
      chatInput.setEditingMessage(null);
      setDraggedMsgId(null);
    },
    [user, triggerAuthModal, chatInput]
  );

  const handleEdit = useCallback(
    (e) => {
      chatInput.handleEditInit(e);
      setDraggedMsgId(null);
    },
    [chatInput]
  );

  const handleImageClick = useCallback((src) => {
    setLightboxSrc(src);
  }, []);

  const handleOpenReactionsModal = useCallback((msgId) => {
    setActiveReactionsTab("All");
    setReactionsModalMsgId(msgId);
  }, []);

  const handleDeleteConfirmOpen = useCallback(
    (id) => {
      if (!user) {
        triggerAuthModal();
        return;
      }
      chatInput.handleDeleteMessage(id);
      setDraggedMsgId(null);
    },
    [user, triggerAuthModal, chatInput]
  );

  const handleScrollToQuote = useCallback(
    (replyId) => {
      const el = document.getElementById(`msg-${replyId}`);
      if (el) {
        scrollInfo.programmaticScrollRef.current = true;
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => {
          scrollInfo.programmaticScrollRef.current = false;
        }, 800);
        setHighlightedMsgId(replyId);
        setTimeout(() => setHighlightedMsgId(null), 1500);
      } else {
        showError("Original message no longer in view.");
      }
    },
    [scrollInfo, showError]
  );

  const handleInputChange = (e) => {
    if (!user) {
      triggerAuthModal();
      return;
    }
    const value = e.target.value;
    chatInput.setMessageText(value);
    if (!isTyping) {
      setIsTyping(true);
      setTypingStatus(true);
    }
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      setIsTyping(false);
      setTypingStatus(false);
    }, 2500);

    // Mention detection
    const selectionStart = e.target.selectionStart || 0;
    const prefix = value.substring(0, selectionStart);
    const match = prefix.match(/\B@([a-zA-Z0-9_]*)$/);
    if (match) {
      const q = match[1];
      setMentionSearch(q);
      setShowMentions(true);
    } else {
      setShowMentions(false);
      setMentionSuggestions([]);
    }
  };

  const handleInputKeyDown = (e) => {
    if (!user) {
      e.preventDefault();
      triggerAuthModal();
      return;
    }
    const isMobileOrTablet =
      isMobile || /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    if (showMentions && mentionSuggestions.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setMentionIndex((prev) => (prev + 1) % mentionSuggestions.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setMentionIndex(
          (prev) => (prev - 1 + mentionSuggestions.length) % mentionSuggestions.length
        );
      } else if (e.key === "Enter") {
        if (mentionIndex >= 0 && mentionIndex < mentionSuggestions.length) {
          e.preventDefault();
          handleSelectMention(mentionSuggestions[mentionIndex].username);
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        setShowMentions(false);
      }
    }

    if (e.key === "Enter" && !e.shiftKey && !isMobileOrTablet && !e.defaultPrevented) {
      e.preventDefault();
      chatInput.handleSendMessage();
    }
  };

  const lastMyMsgId = useMemo(() => {
    return [...chatInput.displayMessages]
      .reverse()
      .find((m) => m.user_id === user?.$id)?.$id;
  }, [chatInput.displayMessages, user?.$id]);

  const isAdmin =
    profile?.role === "admin" ||
    profile?.role === "super_admin" ||
    profile?.role === "moderator";

  const isDragMode = !!draggedMsgId;

  // Sync scroll on replies or edits
  useEffect(() => {
    if (chatInput.replyingTo || chatInput.editingMessage) {
      if (inputRef.current) inputRef.current.focus();
      const scroll = () => {
        if (scrollContainerRef.current) {
          const el = scrollContainerRef.current;
          const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
          if (distanceToBottom < 220) {
            scrollInfo.programmaticScrollRef.current = true;
            el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
            setTimeout(() => {
              scrollInfo.programmaticScrollRef.current = false;
            }, 800);
          }
        }
      };
      setTimeout(scroll, 50);
      setTimeout(scroll, 320); // Syncs visual viewport after keyboard sliding
    }
  }, [chatInput.replyingTo, chatInput.editingMessage, scrollInfo]);

  useEffect(() => {
    if (showGiphy) {
      setTimeout(() => {
        giphyContainerRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
        });
      }, 150);
    }
  }, [showGiphy]);

  return (
    <>
      {/* ── Global styles ── */}
      <style>{`
        @keyframes typingPop {
          0%, 60%, 100% { opacity: 0.2; transform: translateY(0px); }
          30%            { opacity: 1;   transform: translateY(-3px); }
        }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }

        /* Remove default browser clear search button */
        input[type="search"]::-webkit-search-decoration,
        input[type="search"]::-webkit-search-cancel-button,
        input[type="search"]::-webkit-search-results-button,
        input[type="search"]::-webkit-search-results-decoration {
          display: none;
        }

        /* ── Mobile: true full-screen, keyboard-aware ── */
        @media (max-width: 767px) {
          .chatroom-root {
            position: fixed !important;
            top: 0; left: 0; right: 0;
            /* Use dvh so it reflows on keyboard open/close */
            height: 100dvh !important;
            width: 100% !important;
            max-width: 100% !important;
            padding: 0 !important; margin: 0 !important;
            /* Safe-area top only — never pad bottom here */
            padding-top: env(safe-area-inset-top, 0px) !important;
            z-index: 50;
            border-radius: 0 !important;
            display: flex; flex-direction: column;
            overflow: hidden;
            /* Match the root bg so no white shows through */
            background: #0d0d0e !important;
          }
          .chatroom-root .chat-header {
            border-radius: 0 !important;
            border-left: 0 !important; border-right: 0 !important;
            flex-shrink: 0;
            border-top: 0 !important;
            background: #0d0d0e !important;
            z-index: 10 !important;
          }
          .chatroom-root .chat-messages {
            border-radius: 0 !important; border: 0 !important;
            flex: 1 1 0%; min-height: 0;
            overflow-y: auto; overscroll-behavior: contain;
            /* iOS momentum scrolling */
            -webkit-overflow-scrolling: touch;
            padding-bottom: calc(90px + env(safe-area-inset-bottom, 0px)) !important;
          }
          .chatroom-root .chat-messages.has-extra-bar {
            padding-bottom: calc(138px + env(safe-area-inset-bottom, 0px)) !important;
          }
          .chatroom-root .chat-input-bar {
            position: absolute !important;
            bottom: 0 !important;
            left: 0 !important;
            right: 0 !important;
            z-index: 30 !important;
            border: 0 !important;
            padding-bottom: calc(14px + env(safe-area-inset-bottom, 0px)) !important;
            background: linear-gradient(to top, #0d0d0e 60%, rgba(13, 13, 14, 0)) !important;
          }
          .chatroom-root .chat-input-bar::after {
            display: none !important;
          }
        }

        /* ── Desktop: fixed height, scrolls inside ── */
        @media (min-width: 768px) {
          .chatroom-root {
            /* Subtract navbar height + 2×margin (adjust --navbar-h if yours differs) */
            --navbar-h: 64px;
            height: calc(100vh - var(--navbar-h) - 2rem);
            max-height: calc(100vh - var(--navbar-h) - 2rem);
            display: flex; flex-direction: column;
            overflow: hidden;
            position: relative !important;
          }
          .chatroom-root .chat-messages {
            flex: 1 1 0%; min-height: 0;
            overflow-y: auto;
          }
          .chatroom-root .chat-input-bar {
            position: absolute !important;
            bottom: 0 !important;
            left: 0 !important;
            right: 0 !important;
            z-index: 30 !important;
            border: 0 !important;
            padding-bottom: 16px !important;
            background: linear-gradient(to top, #0d0d0e 60%, rgba(13, 13, 14, 0)) !important;
          }
        }

        /* Prevent iOS font-size zoom on focus & hide textarea scrollbars & remove outlines/tap highlight & ensure absolutely no focus glow */
        .chatroom-root input[type="text"],
        .chatroom-root textarea {
          font-size: 16px !important;
          scrollbar-width: none !important;
          -ms-overflow-style: none !important;
        }
        .chatroom-root textarea::-webkit-scrollbar {
          display: none !important;
        }
        .chatroom-root textarea:focus,
        .chatroom-root button:focus,
        .chatroom-root button:active,
        .chatroom-root button:focus-visible,
        .chatroom-root input:focus,
        .chatroom-root input:active,
        .chatroom-root input:focus-visible,
        .chatroom-root div:focus,
        .chatroom-root div:focus-within {
          outline: none !important;
          box-shadow: none !important;
        }
        .chatroom-root * {
          -webkit-tap-highlight-color: transparent !important;
          outline: none !important;
          box-shadow: none !important;
        }
        .chatroom-root button.no-active-glow:not(.bg-primary\/10) {
          background: transparent !important;
          background-color: transparent !important;
          box-shadow: none !important;
          outline: none !important;
          color: rgba(255, 255, 255, 0.4) !important;
          -webkit-tap-highlight-color: transparent !important;
        }

        .chatroom-root button.no-active-glow:not(.bg-primary\/10):hover,
        .chatroom-root button.no-active-glow:not(.bg-primary\/10):active,
        .chatroom-root button.no-active-glow:not(.bg-primary\/10):focus,
        .chatroom-root button.no-active-glow:not(.bg-primary\/10):focus-visible,
        .chatroom-root button.no-active-glow:not(.bg-primary\/10):focus-within {
          background: transparent !important;
          background-color: transparent !important;
          box-shadow: none !important;
          outline: none !important;
          color: rgba(255, 255, 255, 0.4) !important;
          -webkit-tap-highlight-color: transparent !important;
        }

        /* Only allow color change on true pointer hover (not touch) */
        @media (hover: hover) and (pointer: fine) {
          .chatroom-root button.no-active-glow:not(.bg-primary\/10):hover {
            color: rgba(255, 255, 255, 0.85) !important;
          }
        }

        /* GPU hardware acceleration and render-layer optimizations */
        .chatroom-root .chat-messages:not(.drag-active) {
          will-change: scroll-position;
          transform: translate3d(0, 0, 0);
          -webkit-transform: translate3d(0, 0, 0);
        }

        /* When drag active, dim all messages except the active one */
        .chat-messages.drag-active [id^="msg-"]:not(.lifted-msg) {
          opacity: 0.32 !important;
          pointer-events: none !important;
        }

        /* Disable scroll when drag is active to prevent unmounts/freezes mid-gesture */
        .chatroom-root .chat-messages.drag-active {
          overflow-y: hidden !important;
        }

        .chatroom-root [id^="msg-"].lifted-msg {
          will-change: transform, opacity;
          backface-visibility: hidden;
          -webkit-backface-visibility: hidden;
        }
      `}</style>

      {/* Lightbox */}
      <AnimatePresence>
        {lightboxSrc && (
          <ImageLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />
        )}
      </AnimatePresence>

      {/* ── Root container ── */}
      <div
        className="chatroom-root relative container mx-auto px-0 md:px-0 max-w-3xl md:my-4 bg-[#0d0d0e] md:rounded-2xl md:border md:border-white/[0.05] overflow-hidden"
        style={{ isolation: "isolate" }}
        onClick={() => {
          if (isDragMode) setDraggedMsgId(null);
        }}
      >
        {/* Global Backdrop */}
        <AnimatePresence>
          {isDragMode && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/45 z-[49] cursor-pointer"
              onPointerDown={() => setDraggedMsgId(null)}
              onTouchStart={() => setDraggedMsgId(null)}
            />
          )}
        </AnimatePresence>

        {/* ── Header ── */}
        <div className="chat-header flex items-center justify-between border-b border-white/[0.06] px-4 py-3 bg-[#0d0d0e]/95 backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate(-1)}
              className="mr-1 p-1 rounded-lg text-white/50 hover:text-white hover:bg-white/[0.08] active:scale-95 transition-all flex items-center justify-center shrink-0"
              title="Go back"
              aria-label="Go back"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-primary" />
              <h1 className="text-sm font-bold tracking-tight">Live Chat Room</h1>
            </div>
            <span className="text-white/20 text-xs">·</span>
            <div className="flex items-center gap-1 text-[10px] text-primary font-semibold">
              <span className="w-1.5 h-1.5 bg-primary rounded-full animate-pulse" />
              Live
            </div>
          </div>
          <p className="text-[9px] text-white/25 hidden sm:block">Be respectful · Keep it organic</p>
        </div>

        {/* ── Messages ── */}
        <div
          ref={scrollContainerRef}
          onScroll={scrollInfo.handleScroll}
          style={{
            position: "relative",
            zIndex: "auto",
            paddingBottom: `${inputBarHeight + 12}px`
          }}
          className={`chat-messages no-scrollbar px-4 py-3 bg-[#0d0d0e] ${
            isDragMode ? "drag-active" : ""
          }`}
        >
          <div className="chat-messages-inner flex flex-col min-h-full">
            {hasMore && (
              <div className="flex justify-center py-2 shrink-0">
                {loadingMore ? (
                  <Loader2 className="h-4 w-4 animate-spin text-primary/60" />
                ) : (
                  <span className="text-[10px] text-white/20 uppercase tracking-widest font-bold">
                    Scroll up to load older messages
                  </span>
                )}
              </div>
            )}
            {loadingHistory ? (
              <div className="flex flex-col items-center justify-center h-full py-16 gap-3 flex-1">
                <Loader2 className="h-6 w-6 animate-spin text-primary/60" />
                <p className="text-xs text-white/25">Loading messages…</p>
              </div>
            ) : chatInput.displayMessages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full py-16 gap-3 text-center flex-1">
                <MessageSquare className="h-8 w-8 text-white/10" />
                <p className="text-xs text-white/30 font-medium">
                  No messages here yet. Say hello to start the chat!
                </p>
              </div>
            ) : (
              chatInput.displayMessages.map((msg, index) => {
                const prevMsg = chatInput.displayMessages[index - 1];
                const nextMsg = chatInput.displayMessages[index + 1];

                const showSeparator =
                  !prevMsg ||
                  (() => {
                    const currentDate = new Date(msg.created_at).toDateString();
                    const prevDate = new Date(prevMsg.created_at).toDateString();
                    return currentDate !== prevDate;
                  })();

                const isGrouped = !!(
                  prevMsg &&
                  !showSeparator &&
                  prevMsg.user_id === msg.user_id &&
                  new Date(msg.created_at).getTime() - new Date(prevMsg.created_at).getTime() <
                    5 * 60 * 1000
                );

                const nextMsgHasSeparator =
                  nextMsg &&
                  (() => {
                    const nextDate = new Date(nextMsg.created_at).toDateString();
                    const currentDate = new Date(msg.created_at).toDateString();
                    return nextDate !== currentDate;
                  })();

                const isLastInGroup = !!(
                  !nextMsg ||
                  nextMsgHasSeparator ||
                  nextMsg.user_id !== msg.user_id ||
                  new Date(nextMsg.created_at).getTime() - new Date(msg.created_at).getTime() >=
                    5 * 60 * 1000
                );

                const msgReactions = reactionsMap[msg.$id] ?? EMPTY_ARRAY;
                const msgSeenBy =
                  msg.$id === lastMyMsgId ? seenMap[msg.$id] ?? EMPTY_ARRAY : EMPTY_ARRAY;
                const reactionsKey = msgReactions.map((r) => `${r.$id}_${r.emoji}`).join(",");
                const seenByListKey = msgSeenBy.map((s) => s.user_id).join(",");

                return (
                  <div key={msg.$id} className={isGrouped ? "mt-1 space-y-1" : "mt-3.5 space-y-3"}>
                    {showSeparator && (
                      <div className="flex items-center justify-center my-6 relative select-none">
                        <div className="absolute inset-x-0 h-px bg-white/[0.05]" />
                        <span className="relative z-10 px-3 py-1 bg-[#0d0d0e] border border-white/[0.06] rounded-full text-[9px] font-bold text-white/35 uppercase tracking-widest shadow-md">
                          {getDaySeparatorText(msg.created_at)}
                        </span>
                      </div>
                    )}
                    <MessageBubbleMemo
                      msg={msg}
                      isMe={msg.user_id === user?.$id}
                      isAdmin={isAdmin}
                      userId={user?.$id}
                      isHighlighted={highlightedMsgId === msg.$id}
                      isThisDragged={draggedMsgId === msg.$id}
                      dragViewMode={draggedMsgId === msg.$id ? dragViewMode : "both"}
                      onEnterDrag={handleEnterDrag}
                      onExitDrag={handleExitDrag}
                      onReply={handleReply}
                      onEdit={handleEdit}
                      onDeleteConfirm={handleDeleteConfirmOpen}
                      onScrollToQuote={handleScrollToQuote}
                      onImageClick={handleImageClick}
                      seenByList={msgSeenBy}
                      seenByListKey={seenByListKey}
                      onStartHold={handleStartHold}
                      onCancelHold={cancelGlobalHold}
                      reactions={msgReactions}
                      reactionsKey={reactionsKey}
                      onToggleReaction={handleToggleReaction}
                      onSeeReactions={handleOpenReactionsModal}
                      isGrouped={isGrouped}
                      isLastInGroup={isLastInGroup}
                      onLockDrag={lockDragBriefly}
                      dragLockRef={dragLockRef}
                      programmaticScrollRef={scrollInfo.programmaticScrollRef}
                      messagesEndRef={messagesEndRef}
                      scrollContainerRef={scrollContainerRef}
                    />
                  </div>
                );
              })
            )}

            {/* Typing indicator */}
            <AnimatePresence>
              {typers.length > 0 && <TypingIndicator typers={typers} />}
            </AnimatePresence>

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* ── Input bar ── */}
        <ChatInputBar
          messageText={chatInput.messageText}
          editingMessage={chatInput.editingMessage}
          replyingTo={chatInput.replyingTo}
          pendingImageUrls={chatInput.pendingImageUrls}
          editingImageSrc={chatInput.editingImageSrc}
          uploadingImage={chatInput.uploadingImage}
          showGiphy={showGiphy}
          isMobile={isMobile}
          showScrollBottom={scrollInfo.showScrollBottom}
          newMessagesCount={scrollInfo.newMessagesCount}
          latestNewMessage={scrollInfo.latestNewMessage}
          mentionSuggestions={mentionSuggestions}
          mentionIndex={mentionIndex}
          showMentions={showMentions}
          handleInputChange={handleInputChange}
          handleInputKeyDown={handleInputKeyDown}
          handleSendMessage={chatInput.handleSendMessage}
          handleSelectMention={handleSelectMention}
          setReplyingTo={chatInput.setReplyingTo}
          setEditingMessage={chatInput.setEditingMessage}
          setShowGiphy={setShowGiphy}
          scrollToBottom={scrollInfo.scrollToBottom}
          imageInputRef={imageInputRef}
          cameraInputRef={cameraInputRef}
          triggerAuthModal={triggerAuthModal}
          user={user}
          handleCancelImage={chatInput.handleCancelImage}
          handleCloseSlider={chatInput.handleCloseSlider}
          inputRef={inputRef}
          textareaRef={textareaRef}
          giphySearch={giphySearch}
          setGiphySearch={setGiphySearch}
          giphyGifs={giphyGifs}
          setGiphyGifs={setGiphyGifs}
          loadingGiphy={loadingGiphy}
          setLoadingGiphy={setLoadingGiphy}
          giphyError={giphyError}
          setGiphyError={setGiphyError}
          activeGiphyCategory={activeGiphyCategory}
          setActiveGiphyCategory={setActiveGiphyCategory}
          handlePostGif={chatInput.handlePostGif}
          giphyContainerRef={giphyContainerRef}
          setEditingImageSrc={chatInput.setEditingImageSrc}
          setMessageText={chatInput.setMessageText}
          handleImageSelect={chatInput.handleImageSelect}
        />
      </div>

      {/* See Reactions Modal */}
      <ReactionsModal
        reactionsModalMsgId={reactionsModalMsgId}
        reactionsMap={reactionsMap}
        activeReactionsTab={activeReactionsTab}
        setActiveReactionsTab={setActiveReactionsTab}
        onClose={() => setReactionsModalMsgId(null)}
      />
    </>
  );
}

export function Chatroom() {
  const [chatDisabled, setChatDisabled] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const checkStatus = async () => {
      try {
        const local = localStorage.getItem("hb_homepage_config");
        if (local) {
          const parsed = JSON.parse(local);
          setChatDisabled(!!parsed.chatroomDisabled);
        }
        // Fetch fresh config from database to ensure accuracy
        const doc = await databases.getDocument("nakli_bkp_db", "homepage_config", "settings");
        const parsed = JSON.parse(doc.config);
        setChatDisabled(!!parsed.chatroomDisabled);
        localStorage.setItem("hb_homepage_config", doc.config);
      } catch (e) {
        console.warn("Failed to check chatroom status:", e);
      } finally {
        setCheckingStatus(false);
      }
    };
    checkStatus();
  }, []);

  if (checkingStatus) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center bg-[#0d0d0e]">
        <Loader2 className="h-6 w-6 animate-spin text-rose-500 mb-2" />
        <p className="text-xs text-white/25">Checking chatroom status…</p>
      </div>
    );
  }

  if (chatDisabled) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center px-6 py-12 text-center bg-[#0d0d0e] relative overflow-hidden">
        {/* Glow backgrounds */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full bg-rose-500/10 blur-[120px] pointer-events-none" />
        
        <div className="relative z-10 max-w-md w-full space-y-6">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center shadow-lg shadow-rose-500/5 animate-pulse">
            <AlertTriangle className="h-8 w-8 text-rose-500" />
          </div>
          
          <div className="space-y-2">
            <h1 className="font-display font-black text-2xl uppercase tracking-wider text-zinc-100">Chatroom Offline</h1>
            <p className="text-sm text-zinc-400 leading-relaxed font-light">
              The chatroom is temporarily offline by administrators for optimization and maintenance. We will be back shortly!
            </p>
          </div>
          
          <button
            onClick={() => navigate(-1)}
            className="inline-flex items-center justify-center gap-2 px-6 h-11 bg-zinc-900 border border-zinc-800 hover:border-zinc-700/80 hover:bg-zinc-800/60 rounded-xl text-zinc-300 text-xs font-semibold uppercase tracking-wider transition-all"
          >
            <ChevronLeft className="h-4 w-4" /> Go Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <EmbedLoadingProvider>
      <ChatroomInner />
    </EmbedLoadingProvider>
  );
}