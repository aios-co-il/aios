import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { TabsContent } from "@/components/ui/tabs";
import { priorityClass } from "../seoItem";
import type { SeoPlan } from "@/components/marketing/seo-geo/seoPayload";

/** The plan's content items. */
export function SeoContentTab({ plan }: { plan: SeoPlan }) {
  return (
    <TabsContent value="content" className="mt-0 space-y-2">
      {(plan.contentPlan ?? []).map((content, index) => (
        <Card
          key={`${content.title}-${index}`}
          className="flex flex-col gap-3 p-4 sm:grid sm:grid-cols-[1fr_170px_120px] sm:items-center sm:gap-4"
        >
          <div>
            <div className="text-sm font-bold">{content.title}</div>
            <div className="mt-1 text-[11px] text-muted-foreground">
              {content.angle}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-emerald-700">
              {content.primaryKeyword}
            </div>
            <div className="text-[10px] text-muted-foreground">
              {content.cluster} · {content.intent}
            </div>
          </div>
          <div className="flex flex-wrap gap-1 sm:justify-end">
            <Badge variant="outline">{content.contentType}</Badge>
            <Badge
              variant="outline"
              className={priorityClass(content.priority)}
            >
              {content.priority}
            </Badge>
          </div>
        </Card>
      ))}
    </TabsContent>
  );
}
