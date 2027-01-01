import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { keywordDisplayPosition } from "@/lib/gscPosition";
import { formatDecimal, safePathname } from "./keywordFormat";
import { KeywordGscCells } from "./KeywordGscCells";
import { KeywordNameCell } from "./KeywordNameCell";
import { PositionChange } from "./PositionChange";
import type {
  KeywordColumnProps,
  KeywordMarkProps,
  SeoKeyword,
} from "./seoKeyword";

/** The rank change from an earlier rank to the current one; positive is better. */
function rankChange(
  kw: SeoKeyword,
  earlier: SeoKeyword["position"],
): number | null {
  return earlier != null && kw.position != null
    ? Number(earlier) - Number(kw.position)
    : null;
}

/** The rank cell: a badge by tier, marked GSC when Search Console gave it. */
function RankCell({ kw }: { kw: SeoKeyword }) {
  const shownRank = keywordDisplayPosition(kw);
  if (shownRank == null) {
    return <span className="text-muted-foreground">—</span>;
  }
  const variant =
    shownRank.position <= 3
      ? "default"
      : shownRank.position <= 10
        ? "secondary"
        : "outline";
  return (
    <span className="inline-flex items-center gap-1">
      <Badge variant={variant} className="font-mono">
        {formatDecimal(shownRank.position)}
      </Badge>
      {shownRank.source === "gsc" && (
        <Badge
          variant="outline"
          className="text-[9px] px-1 py-0 font-normal text-blue-600 border-blue-300"
          title="מיקום ממוצע מ-Google Search Console"
        >
          GSC
        </Badge>
      )}
    </span>
  );
}

/** One keyword row with the columns the table shows. */
export function KeywordRow({
  kw,
  show3Month,
  showYearly,
  showPrevMonth,
  showGsc,
  dimmed,
  ...markProps
}: KeywordColumnProps &
  KeywordMarkProps & { kw: SeoKeyword; dimmed?: boolean }) {
  return (
    <tr
      className={cn(
        "border-b last:border-0 hover:bg-muted/30",
        dimmed && "opacity-55 bg-muted/20",
      )}
    >
      <KeywordNameCell kw={kw} dimmed={dimmed} {...markProps} />
      <td className="p-3 text-center">
        <RankCell kw={kw} />
      </td>
      {showPrevMonth && (
        <td className="p-3 text-center">
          <PositionChange value={rankChange(kw, kw.position_prev_month)} />
        </td>
      )}
      {show3Month && (
        <td className="p-3 text-center hidden lg:table-cell">
          <PositionChange value={rankChange(kw, kw.position_3month)} />
        </td>
      )}
      {showYearly && (
        <td className="p-3 text-center hidden lg:table-cell">
          <PositionChange value={rankChange(kw, kw.position_yearly)} />
        </td>
      )}
      {showGsc && <KeywordGscCells kw={kw} />}
      <td className="p-3 text-center hidden md:table-cell">
        {kw.traffic != null ? Number(kw.traffic).toLocaleString() : "—"}
      </td>
      <td className="p-3 text-center hidden md:table-cell">
        {kw.volume != null ? Number(kw.volume).toLocaleString() : "—"}
      </td>
      <td
        className="p-3 text-right text-xs max-w-[200px] truncate hidden lg:table-cell"
        title={kw.url ?? undefined}
      >
        {kw.url ? (
          <a
            href={kw.url}
            target="_blank"
            rel="noopener noreferrer"
            dir="ltr"
            className="text-primary hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {safePathname(kw.url)}
          </a>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </td>
    </tr>
  );
}
