import { useMemo, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { keywordKey } from "./keywordLists";
import { KeywordRow } from "./KeywordRow";
import { KeywordTableHead } from "./KeywordTableHead";
import type {
  KeywordColumnProps,
  KeywordMarkProps,
  SeoKeyword,
} from "./seoKeyword";

/** Props for {@link KeywordTable}. */
export interface KeywordTableProps
  extends KeywordColumnProps, KeywordMarkProps {
  keywords: Array<SeoKeyword>;
  title: string;
  icon: ReactNode;
  /** Normalized phrases shown dimmed as "not relevant?". */
  dimmedSet?: Set<string>;
  hideSearch?: boolean;
}

/** A titled keyword table with a phrase search box and a row count. */
export function KeywordTable({
  keywords,
  title,
  icon,
  dimmedSet,
  hideSearch,
  show3Month,
  showYearly,
  showPrevMonth,
  showGsc,
  ...markProps
}: KeywordTableProps) {
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return keywords;
    }
    return keywords.filter((kw) =>
      String(kw.keyword || "")
        .toLowerCase()
        .includes(q),
    );
  }, [keywords, search]);
  const columns = { show3Month, showYearly, showPrevMonth, showGsc };

  return (
    <div dir="rtl">
      <div className="flex items-center justify-between gap-3 px-3 py-2 bg-muted/30 border-b flex-wrap">
        <div className="flex items-center gap-2 text-sm font-medium">
          {icon}
          {title}
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto min-w-0">
          {!hideSearch && (
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="חיפוש ביטוי..."
              className="h-8 w-full min-w-0 sm:w-48 rounded-md border border-input bg-background px-2 text-xs outline-none focus:ring-2 focus:ring-ring"
            />
          )}
          <Badge variant="outline" className="text-xs">
            {filtered.length}
            {search.trim() ? ` / ${keywords.length}` : ""} ביטויים
          </Badge>
        </div>
      </div>
      {filtered.length === 0 ? (
        <div className="px-3 py-8 text-center text-sm text-muted-foreground">
          {search.trim()
            ? "לא נמצאו ביטויים מתאימים לחיפוש"
            : "אין ביטויים להצגה בפילטר הנוכחי"}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <KeywordTableHead {...columns} />
            <tbody>
              {filtered.map((kw, idx) => {
                const key = keywordKey(kw);
                return (
                  <KeywordRow
                    key={`${key}-${idx}`}
                    kw={kw}
                    {...columns}
                    dimmed={!!dimmedSet?.has(key)}
                    {...markProps}
                  />
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
