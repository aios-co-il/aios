import { Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { KeywordCluster } from "@/lib/seoKeywordClusters";
import { KeywordTable } from "./KeywordTable";
import type {
  KeywordColumnProps,
  KeywordMarkProps,
  SeoKeyword,
} from "./seoKeyword";

/** Props for {@link KeywordClusterItem}. */
export interface KeywordClusterItemProps
  extends KeywordColumnProps, KeywordMarkProps {
  cluster: KeywordCluster<SeoKeyword>;
  open: boolean;
  onToggle: () => void;
  dimmedSet?: Set<string>;
}

/** One cluster: a summary button that opens its keyword table. */
export function KeywordClusterItem({
  cluster,
  open,
  onToggle,
  ...tableProps
}: KeywordClusterItemProps) {
  return (
    <div>
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 px-3 py-3 text-right hover:bg-muted/30"
        onClick={onToggle}
      >
        <div className="min-w-0">
          <div className="font-medium">{cluster.label}</div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
            <Badge variant="outline" className="text-[10px] h-5">
              {cluster.keywords.length} ביטויים
            </Badge>
            <Badge variant="outline" className="text-[10px] h-5">
              ממוצע מיקום {cluster.avgPosition ?? "—"}
            </Badge>
            {cluster.bestPosition != null && (
              <Badge variant="outline" className="text-[10px] h-5">
                הטוב ביותר {cluster.bestPosition}
              </Badge>
            )}
            <span>קצר {cluster.shortTail}</span>
            <span>ארוך {cluster.longTail}</span>
          </div>
        </div>
        <span className="text-xs text-muted-foreground">
          {open ? "הסתר" : "הצג"}
        </span>
      </button>
      {open && (
        <KeywordTable
          keywords={cluster.keywords}
          title={`${cluster.label} — כל המיקומים`}
          icon={<Layers className="h-4 w-4 text-primary" />}
          {...tableProps}
          hideSearch
        />
      )}
    </div>
  );
}
