import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type {
  GraphifyCommunity,
  GraphifySearchHit,
} from "../hooks/useGraphify";
import { communityOfHit } from "./groupKey";

/** The search hits, each with a link to its community when one matches. */
export function SearchResults({
  hits,
  searching,
  communities,
  onOpen,
}: {
  hits: Array<GraphifySearchHit>;
  searching: boolean;
  communities: Array<GraphifyCommunity>;
  onOpen: (c: GraphifyCommunity) => void;
}) {
  return (
    <Card>
      <CardContent className="p-4 space-y-2">
        <p className="text-xs text-muted-foreground">
          {searching ? "מחפש…" : `${hits.length} תוצאות`}
        </p>
        <div className="max-h-72 overflow-auto divide-y">
          {hits.map((hit) => {
            const c = communityOfHit(hit, communities);
            return (
              <div key={hit.node_id} className="py-2 flex items-start gap-3">
                <Badge
                  variant={hit.distance === 0 ? "default" : "secondary"}
                  className="mt-0.5 shrink-0"
                >
                  {hit.distance === 0 ? "התאמה" : `מרחק ${hit.distance}`}
                </Badge>
                <div className="min-w-0">
                  <p className="text-sm font-medium break-all">{hit.label}</p>
                  <p
                    className="text-xs text-muted-foreground font-mono break-all"
                    dir="ltr"
                  >
                    {hit.source_file}
                  </p>
                  {c ? (
                    <button
                      className="text-xs text-primary hover:underline"
                      onClick={() => onOpen(c)}
                    >
                      פתח בקבוצה: {c.name}
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
