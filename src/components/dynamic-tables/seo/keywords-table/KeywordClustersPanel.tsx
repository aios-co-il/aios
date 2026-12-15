import { useEffect, useMemo, useState } from "react";
import { Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { KeywordCluster } from "@/lib/seoKeywordClusters";
import { KeywordClusterItem } from "./KeywordClusterItem";
import type {
  KeywordColumnProps,
  KeywordMarkProps,
  SeoKeyword,
} from "./seoKeyword";

/** Props for {@link KeywordClustersPanel}. */
export interface KeywordClustersPanelProps
  extends KeywordColumnProps, KeywordMarkProps {
  clusters: Array<KeywordCluster<SeoKeyword>>;
  dimmedSet?: Set<string>;
}

/** Whether a cluster's label, key or one of its phrases holds the query. */
function clusterMatches(
  cluster: KeywordCluster<SeoKeyword>,
  q: string,
): boolean {
  if (
    cluster.label.toLowerCase().includes(q) ||
    cluster.key.toLowerCase().includes(q)
  ) {
    return true;
  }
  return cluster.keywords.some((kw) =>
    String(kw.keyword || "")
      .toLowerCase()
      .includes(q),
  );
}

/** Keyword clusters with a word search; a search that leaves one cluster opens it. */
export function KeywordClustersPanel({
  clusters,
  ...tableProps
}: KeywordClustersPanelProps) {
  const [search, setSearch] = useState("");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return clusters;
    }
    return clusters.filter((cluster) => clusterMatches(cluster, q));
  }, [clusters, search]);

  useEffect(() => {
    if (filtered.length === 1) {
      setOpenKey(filtered[0].key);
    }
  }, [filtered]);

  return (
    <div dir="rtl">
      <div className="flex items-center justify-between gap-3 px-3 py-2 bg-muted/30 border-b flex-wrap">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Layers className="h-4 w-4 text-primary" />
          אשכולות מילים
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto min-w-0">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="שאלו מילה — ארגנטינה, צ׳ילה, טרק..."
            className="h-8 w-full min-w-0 sm:w-64 rounded-md border border-input bg-background px-2 text-xs outline-none focus:ring-2 focus:ring-ring"
          />
          <Badge variant="outline" className="text-xs">
            {filtered.length}
            {search.trim() ? ` / ${clusters.length}` : ""} אשכולות
          </Badge>
        </div>
      </div>
      {filtered.length === 0 ? (
        <div className="px-3 py-8 text-center text-sm text-muted-foreground">
          {search.trim()
            ? "לא נמצא אשכול למילה הזו"
            : "אין מספיק ביטויים לחלוקה לאשכולות"}
        </div>
      ) : (
        <div className="divide-y">
          {filtered.map((cluster) => {
            const open = openKey === cluster.key;
            return (
              <KeywordClusterItem
                key={cluster.key}
                cluster={cluster}
                open={open}
                onToggle={() => setOpenKey(open ? null : cluster.key)}
                {...tableProps}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
