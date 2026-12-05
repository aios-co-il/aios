import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/**
 * Starts each public page at the top, or at the section its link names.
 * The router keeps the previous page's scroll offset on its own.
 */
export function usePageScroll() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (target) {
      target.scrollIntoView();
      return;
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
}
