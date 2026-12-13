/** The field placer's active page, page count and the page box's height. */
import { useEffect, useMemo, useState } from "react";
import type { DocumentField } from "../signatureFieldTypes";

type PagesOptions = {
  fields: Array<DocumentField>;
  fileUrl: string;
  fullScreen?: boolean;
  containerRef: React.RefObject<HTMLDivElement>;
  pageTopRef: React.RefObject<HTMLDivElement>;
  clearSelection: () => void;
};

/** Page state, the fields on the active page, and how many fields each page holds. */
export function usePlacerPages(options: PagesOptions) {
  const { fields, fileUrl, fullScreen, containerRef, pageTopRef } = options;
  const [containerHeight, setContainerHeight] = useState(600);
  const [currentPage, setCurrentPage] = useState(1);
  const [numPages, setNumPages] = useState(1);

  const pageFields = useMemo(
    () => fields.filter((f) => (f.position.page ?? 1) === currentPage),
    [fields, currentPage],
  );

  const fieldCountsByPage = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const f of fields) {
      const p = f.position.page ?? 1;
      counts[p] = (counts[p] ?? 0) + 1;
    }

    return counts;
  }, [fields]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) {
      return;
    }

    const update = () => setContainerHeight(el.getBoundingClientRect().height);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fileUrl, fullScreen, currentPage]);

  function goToPage(page: number) {
    const next = Math.min(Math.max(1, page), Math.max(1, numPages));
    setCurrentPage(next);
    options.clearSelection();
    pageTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function onNumPagesChange(n: number) {
    setNumPages(n);
    if (currentPage > n) {
      setCurrentPage(n);
    }
  }

  return {
    containerHeight,
    setContainerHeight,
    currentPage,
    setCurrentPage,
    numPages,
    onNumPagesChange,
    goToPage,
    pageFields,
    fieldCountsByPage,
  };
}
