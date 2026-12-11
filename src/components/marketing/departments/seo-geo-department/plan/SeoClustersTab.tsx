import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { TabsContent } from "@/components/ui/tabs";
import { priorityClass } from "../seoItem";
import type { SeoPlan } from "@/components/marketing/seo-geo/seoPayload";

/** The plan's keyword clusters. */
export function SeoClustersTab({ plan }: { plan: SeoPlan }) {
  return (
    <TabsContent
      value="clusters"
      className="mt-0 grid gap-3 md:grid-cols-2 xl:grid-cols-3"
    >
      {(plan.clusters ?? []).map((cluster, index) => (
        <Card key={`${cluster.name}-${index}`} className="p-4">
          <div className="flex items-start justify-between">
            <h3 className="text-sm font-bold">{cluster.name}</h3>
            <Badge
              variant="outline"
              className={priorityClass(cluster.priority)}
            >
              {cluster.priority}
            </Badge>
          </div>
          <div className="mt-2 text-xs font-medium text-emerald-700">
            {cluster.pillarKeyword}
          </div>
          <div className="mt-3 flex flex-wrap gap-1">
            {cluster.supportingKeywords?.map((keyword) => (
              <Badge key={keyword} variant="secondary" className="text-[10px]">
                {keyword}
              </Badge>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground">
            {cluster.intent} · {cluster.evidence}
          </p>
        </Card>
      ))}
    </TabsContent>
  );
}
