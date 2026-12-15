import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { TabsContent } from "@/components/ui/tabs";
import { priorityClass } from "../seoItem";
import type { SeoPlan } from "@/components/marketing/seo-geo/seoPayload";

/** The plan's technical priorities. */
export function SeoTechnicalTab({ plan }: { plan: SeoPlan }) {
  return (
    <TabsContent value="technical" className="mt-0 space-y-2">
      {(plan.technicalPriorities ?? []).map((item, index) => (
        <Card key={`${item.issue}-${index}`} className="p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">{item.issue}</h3>
            <Badge variant="outline" className={priorityClass(item.priority)}>
              {item.priority}
            </Badge>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            השפעה: {item.impact}
          </p>
          <p className="mt-1 text-xs">פעולה: {item.action}</p>
        </Card>
      ))}
    </TabsContent>
  );
}
