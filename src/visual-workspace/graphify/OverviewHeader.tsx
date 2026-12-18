import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Boxes, GitBranch, Search } from "lucide-react";
import type { GraphifyOverview } from "../hooks/useGraphify";

/** Node and edge counts, the graph's commit and the search box. */
export function OverviewHeader({
  overview,
  search,
  onSearch,
}: {
  overview: GraphifyOverview;
  search: string;
  onSearch: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="flex items-center gap-2">
        <Boxes className="h-4 w-4 text-primary" />
        <span className="text-sm">
          <b>{overview.node_count?.toLocaleString()}</b> צמתים
        </span>
      </div>
      <div className="flex items-center gap-2">
        <GitBranch className="h-4 w-4 text-primary" />
        <span className="text-sm">
          <b>{overview.edge_count?.toLocaleString()}</b> קשרים
        </span>
      </div>
      {overview.commit_sha && (
        <Badge variant="outline" className="font-mono text-[10px]" dir="ltr">
          {overview.commit_sha.slice(0, 10)}
        </Badge>
      )}
      <div className="flex-1" />
      <div className="relative w-72">
        <Search className="absolute right-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="חיפוש רכיב, טבלה, פונקציה…"
          className="pr-8"
          dir="rtl"
        />
      </div>
    </div>
  );
}
