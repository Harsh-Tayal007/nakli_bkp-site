// src/context/ScrollerContext.jsx
import { createContext, useContext } from "react";

export const ScrollerContext = createContext(null);

/**
 * useScroller()
 * Returns the DOM element used as the overflow-scroll container by GlobalLayout.
 * Will be null before the layout mounts, so always guard: `scroller || window`.
 */
export function useScroller() {
    return useContext(ScrollerContext);
}