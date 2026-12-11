import { Card } from "@/components/ui/card";
import type { SeoPayload } from "../seoPayload";

/** The intake research (keyword seeds and competitors) above the plan, if any. */
export function ContentPlanResearchCard({
  payload,
}: {
  payload: SeoPayload | null;
}) {
  const research = payload?.seo_research
    ? {
        seeds: payload.seo_research.keyword_seeds ?? [],
        competitors: payload.seo_research.competitors ?? [],
      }
    : null;
  if (
    !research ||
    (research.seeds.length === 0 && research.competitors.length === 0)
  ) {
    return null;
  }
  return (
    <Card className="p-3 text-xs">
      <div className="font-semibold text-emerald-800">מחקר intake</div>
      {research.seeds.length > 0 && (
        <p className="mt-1">
          ביטויים: {research.seeds.slice(0, 12).join(" · ")}
        </p>
      )}
      {research.competitors.length > 0 && (
        <p className="mt-1 text-muted-foreground">
          מתחרים: {research.competitors.join(", ")}
        </p>
      )}
    </Card>
  );
}
