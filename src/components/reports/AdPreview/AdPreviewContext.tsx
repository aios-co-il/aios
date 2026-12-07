import { createContext, useContext } from "react";

/**
 * How the report reaches ad-preview: the internal page names its table (the
 * viewer's session decides access), a table's share link names its token,
 * and a dashboard share link names its token and the dashboard's table.
 */
export type AdPreviewSource =
  | { tableId: string }
  | { shareToken: string }
  | { dashboardShareToken: string; tableId: string };

/** Null where the report has no ad previews. */
export const AdPreviewContext = createContext<AdPreviewSource | null>(null);

/** The report's ad preview source, or null without one. */
export function useAdPreviewSource(): AdPreviewSource | null {
  return useContext(AdPreviewContext);
}
