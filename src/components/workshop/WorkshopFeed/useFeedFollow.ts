import { useEffect, useRef, useState } from "react";
import { shouldFollow } from "../workshopFeedModel";

/**
 * Follows the board's newest page like a chat: while following, a new page scrolls into view;
 * scrolling up stops following. A new project starts following again.
 */
export function useFeedFollow(shown: number, itemId: string | undefined) {
  const [following, setFollowing] = useState(true);
  const scroller = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const seen = useRef(0);

  useEffect(() => {
    if (shouldFollow(seen.current, shown, following)) {
      bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
    seen.current = shown;
  }, [shown, following]);

  useEffect(() => {
    setFollowing(true);
    seen.current = 0;
  }, [itemId]);

  /** Follows again only while the board is scrolled to (near) its bottom. */
  function onScroll() {
    const el = scroller.current;
    if (!el) {
      return;
    }
    setFollowing(el.scrollHeight - el.scrollTop - el.clientHeight < 80);
  }

  /** Scrolls to the newest page and follows again. */
  function jumpToLatest() {
    setFollowing(true);
    bottom.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }

  return { following, scroller, bottom, onScroll, jumpToLatest };
}
