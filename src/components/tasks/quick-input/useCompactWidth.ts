import { useEffect, useState, type RefObject } from "react";

/** True while the element is narrower than the given width. */
export function useCompactWidth(
  ref: RefObject<HTMLElement | null>,
  width: number,
) {
  const [compact, setCompact] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    const node: HTMLElement = el;
    function update() {
      setCompact(node.clientWidth < width);
    }
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, width]);
  return compact;
}
