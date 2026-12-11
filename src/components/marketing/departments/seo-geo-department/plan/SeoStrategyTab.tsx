import { Card } from "@/components/ui/card";
import { TabsContent } from "@/components/ui/tabs";
import { SEO_STRATEGY_FIELDS } from "@/components/marketing/seo-geo/seoPayload";
import type { SeoPlan } from "@/components/marketing/seo-geo/seoPayload";

/** The named strategy fields the plan holds. */
export function SeoStrategyTab({ plan }: { plan: SeoPlan }) {
  return (
    <TabsContent value="strategy" className="mt-0 grid gap-3 md:grid-cols-2">
      {SEO_STRATEGY_FIELDS.filter(
        (key) => plan.strategy?.[key] !== undefined,
      ).map((key) => (
        <Card key={key} className="p-4">
          <div className="text-[10px] font-semibold uppercase text-emerald-600">
            {key}
          </div>
          <div className="mt-2 text-sm leading-relaxed">
            {plan.strategy?.[key] || "—"}
          </div>
        </Card>
      ))}
    </TabsContent>
  );
}
