import { createContext } from "react"

/**
 * GlowCtx — carries a callback from a ChildRow down to its child Reply.
 * When the child Reply (or any of its descendants) is hovered, it calls
 * the callback with `true` so the parent ChildRow's connector lines glow.
 * Defaults to null so depth-0 replies safely skip notifyParent calls.
 */
const GlowCtx = createContext(null)

export default GlowCtx
