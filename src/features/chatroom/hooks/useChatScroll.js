import { useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";

export function useChatScroll({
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
}) {
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [newMessagesCount, setNewMessagesCount] = useState(0);
  const [latestNewMessage, setLatestNewMessage] = useState(null);
  const programmaticScrollRef = useRef(false);

  const handleScroll = useCallback((e) => {
    if (cancelGlobalHold) cancelGlobalHold();
    if (draggedMsgId && !dragLockRef?.current && !programmaticScrollRef.current) {
      if (setDraggedMsgId) setDraggedMsgId(null);
    }
    const el = e.currentTarget;
    if (
      el.scrollTop <= 40 &&
      hasMore &&
      !loadingMore &&
      !loadingHistory &&
      messagesRef?.current?.length > 0
    ) {
      loadOlderMessages();
    }

    const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const isScrolledUp = distanceToBottom > 300;
    setShowScrollBottom(isScrolledUp);

    if (distanceToBottom < 50) {
      setNewMessagesCount(0);
      setLatestNewMessage(null);
    }
  }, [
    cancelGlobalHold,
    hasMore,
    loadingMore,
    loadingHistory,
    loadOlderMessages,
    draggedMsgId,
    setDraggedMsgId,
    dragLockRef,
    messagesRef,
  ]);

  const scrollToBottom = useCallback(() => {
    programmaticScrollRef.current = true;
    requestAnimationFrame(() => {
      if (messagesEndRef?.current) {
        messagesEndRef.current.scrollIntoView({ behavior: "instant", block: "end" });
      } else if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
      }
      programmaticScrollRef.current = false;
    });
    setShowScrollBottom(false);
    setNewMessagesCount(0);
    setLatestNewMessage(null);
  }, [scrollContainerRef, messagesEndRef]);

  /* ── Scroll to bottom after initial load ── */
  const hasDoneInitialScrollRef = useRef(false);

  // Synchronous immediate scroll on history load before browser paint
  useLayoutEffect(() => {
    if (loadingHistory || hasDoneInitialScrollRef.current) {
      return;
    }

    const el = scrollContainerRef.current;
    if (!el) return;

    programmaticScrollRef.current = true;
    el.scrollTop = el.scrollHeight;
    requestAnimationFrame(() => {
      programmaticScrollRef.current = false;
    });
  }, [loadingHistory, scrollContainerRef]);

  // Observer to handle layout stabilization and preserve bottom-pinning on content expansion
  useEffect(() => {
    if (loadingHistory) {
      return;
    }

    const el = scrollContainerRef.current;
    if (!el) return;

    const innerEl = el.querySelector(".chat-messages-inner") || el;

    const getLastMessageRect = () => {
      const msgEls = el.querySelectorAll('[id^="msg-"]');
      if (msgEls.length === 0) return null;
      const lastEl = msgEls[msgEls.length - 1];
      const rect = lastEl.getBoundingClientRect();
      return {
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left,
        right: rect.right,
        width: rect.width,
        height: rect.height
      };
    };

    const getMetrics = () => {
      return {
        scrollTop: el.scrollTop,
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
        distanceFromBottom: el.scrollHeight - el.scrollTop - el.clientHeight,
        viewportHeight: window.visualViewport ? window.visualViewport.height : window.innerHeight,
        lastMessageRect: getLastMessageRect()
      };
    };

    console.log(
      "[INITIAL IMMEDIATE SCROLL]",
      JSON.stringify(getMetrics())
    );

    let lastHeight = innerEl.scrollHeight;

    const handleResize = () => {
      const currentHeight = innerEl.scrollHeight;
      if (currentHeight === lastHeight) return;

      // Check relative to the previous height
      const oldDistanceToBottom = lastHeight - el.scrollTop - el.clientHeight;
      const wasNearBottom = oldDistanceToBottom < 150;
      const isInitialStabilizing = !hasDoneInitialScrollRef.current;

      if (wasNearBottom || isInitialStabilizing) {
        programmaticScrollRef.current = true;
        el.scrollTop = el.scrollHeight;
        requestAnimationFrame(() => {
          programmaticScrollRef.current = false;
        });
      }

      lastHeight = currentHeight;
    };

    const observer = new ResizeObserver(() => {
      handleResize();
    });

    observer.observe(innerEl);

    // Initial check in case it changed between layout effect and effect mounting
    handleResize();

    let stableTimer = setTimeout(() => {
      if (!hasDoneInitialScrollRef.current) {
        hasDoneInitialScrollRef.current = true;
        console.log(
          "[STABILIZED SCROLL TO BOTTOM]",
          JSON.stringify(getMetrics())
        );

        // Log 1s later to verify stability
        setTimeout(() => {
          console.log(
            "[STABILIZED AFTER 1s]",
            JSON.stringify(getMetrics())
          );
        }, 1000);
      }
    }, 350);

    return () => {
      observer.disconnect();
      clearTimeout(stableTimer);
    };
  }, [loadingHistory, scrollContainerRef]);

  /* ── Keyboard resizing & scroll synchronization (Instagram behavior) ── */
  useEffect(() => {
    const isMobile = window.innerWidth < 768;
    if (!isMobile) return;

    const vv = window.visualViewport;
    if (!vv) return;

    const rootEl = document.querySelector(".chatroom-root");

    const onViewportChange = () => {
      if (!rootEl) return;

      // Determine if the user was near the bottom before the height change
      let wasNearBottom = false;
      if (scrollContainerRef.current) {
        const el = scrollContainerRef.current;
        const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
        wasNearBottom = distanceToBottom < 150;
      }

      const height = vv.height;
      const offsetTop = vv.offsetTop;

      // Set height and top position to match the visual viewport exactly (forces override of CSS !important rules)
      rootEl.style.setProperty("height", `${height}px`, "important");
      rootEl.style.setProperty("top", `${offsetTop}px`, "important");

      // Force scroll to bottom when keyboard opens to keep conversation history in view only if the user was already near the bottom
      if (wasNearBottom) {
        requestAnimationFrame(() => {
          if (scrollContainerRef.current) {
            programmaticScrollRef.current = true;
            scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
            requestAnimationFrame(() => {
              programmaticScrollRef.current = false;
            });
          }
        });
      }
    };

    // Listen to both resize and scroll on visualViewport to ensure instantaneous feedback
    vv.addEventListener("resize", onViewportChange);
    vv.addEventListener("scroll", onViewportChange);

    // Initial call
    onViewportChange();

    return () => {
      vv.removeEventListener("resize", onViewportChange);
      vv.removeEventListener("scroll", onViewportChange);

      if (rootEl) {
        rootEl.style.removeProperty("height");
        rootEl.style.removeProperty("top");
      }
    };
  }, [scrollContainerRef]);

  return {
    showScrollBottom,
    newMessagesCount,
    setNewMessagesCount,
    latestNewMessage,
    setLatestNewMessage,
    handleScroll,
    scrollToBottom,
    programmaticScrollRef,
  };
}
