import { useState } from "react";

/**
 * Gmail pages by token: keeps the current token and the tokens before it so
 * the user can step back, and clears the selection on every page change.
 */
export function useInboxPaging(clearSelection: () => void) {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageTokenHistory, setPageTokenHistory] = useState<Array<string>>([]);
  const [currentPageToken, setCurrentPageToken] = useState<
    string | undefined
  >();

  /** Back to the first page. */
  function resetPagination() {
    setCurrentPage(1);
    setCurrentPageToken(undefined);
    setPageTokenHistory([]);
    clearSelection();
  }

  /** Moves to the page after the current one, when Gmail returned a token for it. */
  function goToNextPage(nextPageToken: string | undefined) {
    if (nextPageToken) {
      setPageTokenHistory((prev) => [...prev, currentPageToken || ""]);
      setCurrentPageToken(nextPageToken);
      setCurrentPage((prev) => prev + 1);
      clearSelection();
    }
  }

  /** Moves back one page. */
  function goToPrevPage() {
    if (currentPage > 1) {
      const newHistory = [...pageTokenHistory];
      const prevToken = newHistory.pop();
      setPageTokenHistory(newHistory);
      setCurrentPageToken(prevToken === "" ? undefined : prevToken);
      setCurrentPage((prev) => prev - 1);
      clearSelection();
    }
  }

  return {
    currentPage,
    currentPageToken,
    resetPagination,
    goToNextPage,
    goToPrevPage,
  };
}
