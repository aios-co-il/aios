/** Reports the page stage's height now and whenever it resizes. */
import { useEffect, type RefObject } from "react";

/** Re-observes when the document, page or render readiness changes. */
export function useStageHeight(
  pageStageRef: RefObject<HTMLDivElement | null>,
  onHeightChange: ((height: number) => void) | undefined,
  deps: {
    fileUrl: string | null;
    pdfReady: boolean;
    kind: string;
    page: number;
  },
): void {
  const { fileUrl, pdfReady, kind, page } = deps;
  useEffect(() => {
    const el = pageStageRef.current;
    if (!el || !onHeightChange) {
      return;
    }
    const stage = el;
    const report = onHeightChange;
    function update(): void {
      report(stage.getBoundingClientRect().height);
    }
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [onHeightChange, fileUrl, pdfReady, kind, page, pageStageRef]);
}
