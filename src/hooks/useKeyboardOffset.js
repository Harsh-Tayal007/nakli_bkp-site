import { useEffect, useState } from "react"

/**
 * Returns the visual keyboard height offset in pixels on mobile.
 * Uses the VisualViewport API when available, falls back to 0.
 */
export default function useKeyboardOffset() {
  const [offset, setOffset] = useState(0)

  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return

    const update = () => {
      const kbHeight = window.innerHeight - vv.height - vv.offsetTop
      setOffset(Math.max(0, kbHeight))
    }

    vv.addEventListener("resize", update)
    vv.addEventListener("scroll", update)
    update()

    return () => {
      vv.removeEventListener("resize", update)
      vv.removeEventListener("scroll", update)
    }
  }, [])

  return offset
}
