import { Target } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { GscQueryTable } from "./GscQueryTable";
import type {
  GscQueryRow,
  GscSortColumn,
  LangFilter,
  RankOptions,
  languageCounts,
} from "./gscQueries";
import { formatGscCount } from "@/lib/gscFormat";

interface GscQueriesCardProps {
  rows: Array<GscQueryRow>;
  rankOpts: RankOptions;
  counts: ReturnType<typeof languageCounts>;
  langFilter: LangFilter;
  onLangFilter: (lang: LangFilter) => void;
  /** Tracked phrases found in the data; null hides the tracked-only toggle. */
  trackedFound: number | null;
  showTrackedOnly: boolean;
  onToggleTrackedOnly: () => void;
  search: string;
  onSearch: (search: string) => void;
  sortBy: GscSortColumn;
  sortOrder: "asc" | "desc";
  onSort: (column: GscSortColumn) => void;
}

const LANGUAGES: Array<{ key: LangFilter; label: string }> = [
  { key: "all", label: "הכל" },
  { key: "he", label: "עברית" },
  { key: "en", label: "English" },
];

/** The query table with its tracked-only, language and search filters. */
export function GscQueriesCard(props: GscQueriesCardProps) {
  const { rows, rankOpts, counts } = props;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center justify-between flex-wrap gap-2">
          <span>ביטויי חיפוש ({formatGscCount(rows.length)})</span>
          <div className="flex items-center gap-2 flex-wrap">
            {props.trackedFound !== null && (
              <button
                type="button"
                onClick={props.onToggleTrackedOnly}
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 h-7 text-xs font-medium rounded-md border transition-colors",
                  props.showTrackedOnly
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-muted-foreground hover:bg-muted",
                )}
              >
                <Target className="h-3.5 w-3.5" />
                במעקב בלבד ({props.trackedFound})
              </button>
            )}
            <div className="inline-flex rounded-md border bg-background p-0.5">
              {LANGUAGES.map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => props.onLangFilter(key)}
                  className={cn(
                    "px-2.5 h-7 text-xs font-medium rounded-sm transition-colors",
                    props.langFilter === key
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted",
                  )}
                >
                  {label} ({formatGscCount(counts[key])})
                </button>
              ))}
            </div>
            <Input
              placeholder="חפש ביטוי..."
              value={props.search}
              onChange={(e) => props.onSearch(e.target.value)}
              className="h-8 w-full min-w-0 sm:w-[220px] text-sm font-normal"
            />
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <GscQueryTable
          rows={rows}
          rankOpts={rankOpts}
          sortBy={props.sortBy}
          sortOrder={props.sortOrder}
          onSort={props.onSort}
        />
      </CardContent>
    </Card>
  );
}
