import { useState, useEffect, useRef, useCallback } from "react";

export function useChatScroll({
  scrollContainerRef,
  loadOlderMessages,
  hasMore,
  loadingMore,
  loadingHistory,
  draggedMsgId,
  setDraggedMsgId,
  dragLockRef,
  cancelGlobalHold,
  messagesRef,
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
    if (scrollContainerRef.current) {
      programmaticScrollRef.current = true;
      scrollContainerRef.current.scrollTo({
        top: scrollContainerRef.current.scrollHeight,
        behavior: "smooth",
      });
      setShowScrollBottom(false);
      setNewMessagesCount(0);
      setLatestNewMessage(null);
      setTimeout(() => {
        programmaticScrollRef.current = false;
      }, 600);
    }
  }, [scrollContainerRef]);

  /* ── Scroll to bottom after initial load ── */
  useEffect(() => {
    if (!loadingHistory && scrollContainerRef.current) {
      setTimeout(() => {
        if (scrollContainerRef.current) {
          programmaticScrollRef.current = true;
          scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
          requestAnimationFrame(() => {
            programmaticScrollRef.current = false;
          });
        }
      }, 80);
    }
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
