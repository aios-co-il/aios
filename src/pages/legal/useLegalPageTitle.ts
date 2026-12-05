import { usePageTitle } from "@/components/Landing/usePageTitle";
import type { LegalPage } from "./legalPages";

/**
 * Sets the tab title while a legal page is shown. The static HTML sets it on a
 * direct load; this keeps it right after client-side navigation.
 */
export function useLegalPageTitle(page: LegalPage): void {
  usePageTitle(page.title);
}
