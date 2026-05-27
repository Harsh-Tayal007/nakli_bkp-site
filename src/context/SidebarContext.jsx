import { createContext, useContext, useState, useEffect, useCallback } from "react"

const SidebarContext = createContext(null)

export const SidebarProvider = ({ children }) => {
  const [isOpen, setIsOpen] = useState(false)
  const [isPinned, setIsPinned] = useState(false)
  const [isMobile, setIsMobile] = useState(() => typeof window !== "undefined" ? window.innerWidth < 1024 : false)

  useEffect(() => {
    const handler = () => {
      const mobile = window.innerWidth < 1024
      setIsMobile(mobile)
      if (mobile) { setIsOpen(false); setIsPinned(false) }
    }
    window.addEventListener("resize", handler)
    return () => window.removeEventListener("resize", handler)
  }, [])

  // Mobile scroll lock — lock both <html> and <body> to prevent any scroll bleed
  useEffect(() => {
    if (isMobile && isOpen) {
      const scrollY = window.scrollY;
      document.body.style.overflow = "hidden";
      document.body.style.position = "fixed";
      document.body.style.top = `-${scrollY}px`;
      document.body.style.width = "100%";
      document.documentElement.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = "";
        document.body.style.position = "";
        document.body.style.top = "";
        document.body.style.width = "";
        document.documentElement.style.overflow = "";
        window.scrollTo(0, scrollY);
      };
    }
  }, [isOpen, isMobile])

  const handleEdgeHover = useCallback(() => {
    if (!isMobile && !isPinned) setIsOpen(true)
  }, [isMobile, isPinned])

  const toggleSidebar = useCallback(() => {
    if (isMobile) {
      setIsOpen(v => !v)
    } else {
      if (isPinned) { setIsPinned(false); setIsOpen(false) }
      else { setIsPinned(true); setIsOpen(true) }
    }
  }, [isMobile, isPinned])

  const togglePin = useCallback(() => {
    if (isMobile) { setIsOpen(false); setIsPinned(false); return }
    if (isPinned) { setIsPinned(false); setIsOpen(false) }
    else { setIsPinned(true); setIsOpen(true) }
  }, [isMobile, isPinned])

  const handleSidebarLeave = useCallback(() => {
    if (!isMobile && !isPinned) setIsOpen(false)
  }, [isMobile, isPinned])

  return (
    <SidebarContext.Provider value={{
      isOpen, setIsOpen,
      isPinned, setIsPinned,
      isMobile,
      handleEdgeHover,
      handleSidebarLeave,
      toggleSidebar,
      togglePin,
    }}>
      {children}
    </SidebarContext.Provider>
  )
}

export const useSidebar = () => {
  const ctx = useContext(SidebarContext)
  if (!ctx) throw new Error("useSidebar must be inside SidebarProvider")
  return ctx
}