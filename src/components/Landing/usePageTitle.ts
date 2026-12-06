import { useEffect } from "react";
import { DEFAULT_DOCUMENT_TITLE } from "@/pages/legal/legalPages";

/**
 * Sets the tab title while a public page is shown, and restores the site's
 * default when the visitor leaves it.
 */
export function usePageTitle(title: string): void {
  useEffect(() => {
    document.title = title;

    return () => {
      document.title = DEFAULT_DOCUMENT_TITLE;
    };
  }, [title]);
}
