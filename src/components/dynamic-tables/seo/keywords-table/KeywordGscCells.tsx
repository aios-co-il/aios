import { formatGscCtrPercent } from "@/lib/gscFormat";
import type { SeoKeyword } from "./seoKeyword";

const DASH = <span className="text-muted-foreground">—</span>;

/**
 * Clicks, impressions and CTR cells. Clicks fall back to the Ahrefs traffic
 * estimate when Search Console has none.
 */
export function KeywordGscCells({ kw }: { kw: SeoKeyword }) {
  const gscClicks = kw.gsc_clicks != null ? Number(kw.gsc_clicks) : null;
  const ahrefsTraffic = kw.traffic != null ? Number(kw.traffic) : null;
  const displayClicks =
    gscClicks && gscClicks > 0
      ? gscClicks
      : ahrefsTraffic && ahrefsTraffic > 0
        ? ahrefsTraffic
        : gscClicks;
  return (
    <>
      <td
        className="p-3 text-center text-xs"
        title={
          displayClicks === ahrefsTraffic && (!gscClicks || gscClicks === 0)
            ? "הערכת תנועה מ-Ahrefs"
            : undefined
        }
      >
        {displayClicks != null ? displayClicks.toLocaleString() : DASH}
      </td>
      <td className="p-3 text-center text-xs hidden md:table-cell">
        {kw.gsc_impressions != null
          ? Number(kw.gsc_impressions).toLocaleString()
          : DASH}
      </td>
      <td className="p-3 text-center text-xs hidden sm:table-cell">
        {kw.gsc_ctr != null ? formatGscCtrPercent(kw.gsc_ctr) : DASH}
      </td>
    </>
  );
}
