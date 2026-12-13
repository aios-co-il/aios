import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { GraphifyCommunity } from "../hooks/useGraphify";

/** One card per community, with its size and top file types. */
export function CommunityGrid({
  communities,
  onOpen,
}: {
  communities: Array<GraphifyCommunity>;
  onOpen: (c: GraphifyCommunity) => void;
}) {
  return (
    <div>
      <h2 className="text-sm font-semibold mb-3">
        קהילות בגרף ({communities.length})
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {communities.map((c) => (
          <Card
            key={c.group_key}
            className="cursor-pointer hover:border-primary/50 hover:shadow-md transition-all"
            onClick={() => onOpen(c)}
          >
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-medium text-sm truncate">{c.name}</h3>
                <Badge variant="secondary" className="shrink-0">
                  {c.nodes}
                </Badge>
              </div>
              {c.file_types && (
                <div className="flex flex-wrap gap-1">
                  {Object.entries(c.file_types)
                    .slice(0, 4)
                    .map(([ft, cnt]) => (
                      <span
                        key={ft}
                        className="text-[10px] text-muted-foreground bg-muted rounded px-1.5 py-0.5"
                      >
                        {ft} · {cnt}
                      </span>
                    ))}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
