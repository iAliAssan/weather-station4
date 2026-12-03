"use client";

import { useEffect } from "react";

/**
 * ViewportGuard — app-like zoom behaviour.
 *
 * The viewport meta (maximumScale=1, userScalable=false) already
 * disables pinch zoom on most browsers; iOS Safari ignores it, so
 * we also cancel its proprietary "gesturestart"/"gesturechange"
 * events. Double-tap zoom is disabled globally through
 * `touch-action: manipulation` on <body> (globals.css).
 *
 * Keyboard / screen-reader accessibility is untouched, and a future
 * gallery lightbox can zoom images with its own CSS-transform
 * controls without relying on browser zoom.
 */
export function ViewportGuard() {
  useEffect(() => {
    const prevent = (e: Event) => e.preventDefault();
    document.addEventListener("gesturestart", prevent, { passive: false });
    document.addEventListener("gesturechange", prevent, { passive: false });
    return () => {
      document.removeEventListener("gesturestart", prevent);
      document.removeEventListener("gesturechange", prevent);
    };
  }, []);

  return null;
}
