import { Capacitor } from "@capacitor/core";

/**
 * Returns the correct site origin/base URL.
 * Handles the fallback to the production URL when running inside a native mobile app (Capacitor),
 * to prevent generating redirect or sharing links pointing to "http://localhost".
 */
export const getSiteUrl = () => {
  if (Capacitor.isNativePlatform()) {
    return import.meta.env.VITE_SITE_URL || "https://hailbantai.vercel.app";
  }
  return window.location.origin;
};
