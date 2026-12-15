import { Card } from "@/components/ui/card";
import { TabsContent } from "@/components/ui/tabs";
import type { SeoPlan } from "@/components/marketing/seo-geo/seoPayload";

/** The plan's GEO lists. */
export function SeoGeoTab({ plan }: { plan: SeoPlan }) {
  return (
    <TabsContent value="geo" className="mt-0 grid gap-4 md:grid-cols-2">
      <ListCard title="שאלות למנועי AI" values={plan.geo?.questions} />
      <ListCard title="ישויות מותג" values={plan.geo?.entities} />
      <ListCard
        title="מקורות סמכות וציטוט"
        values={plan.geo?.citationTargets}
      />
      <ListCard title="Schema מומלץ" values={plan.geo?.schemaRecommendations} />
    </TabsContent>
  );
}

/** One titled list of plan values. */
function ListCard({
  title,
  values = [],
}: {
  title: string;
  values?: Array<string>;
}) {
  return (
    <Card className="p-4">
      <h3 className="text-sm font-bold">{title}</h3>
      <ul className="mt-3 space-y-2">
        {values.map((value, index) => (
          <li
            key={`${value}-${index}`}
            className="flex gap-2 text-xs leading-relaxed"
          >
            <span className="text-emerald-500">●</span>
            {value}
          </li>
        ))}
      </ul>
    </Card>
  );
}
