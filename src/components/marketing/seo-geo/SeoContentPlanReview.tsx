import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ContentPlanActions } from "./content-plan-review/ContentPlanActions";
import { ContentPlanFeedback } from "./content-plan-review/ContentPlanFeedback";
import { ContentPlanItemList } from "./content-plan-review/ContentPlanItemList";
import { ContentPlanResearchCard } from "./content-plan-review/ContentPlanResearchCard";
import {
  type ContentPlanReviewInput,
  useContentPlanReview,
} from "./content-plan-review/useContentPlanReview";

export type { ContentPlanItem } from "./seoPayload";

/** Review the SEO content plan: edit items, ask Carmen to revise, or approve. */
export function SeoContentPlanReview(props: ContentPlanReviewInput) {
  const { payload } = props;
  const plan = payload?.seo_plan;
  const approved = String(payload?.seo_plan_status ?? "pending") === "approved";
  const review = useContentPlanReview(props);

  if (!plan?.contentPlan?.length) {
    return (
      <Card className="m-4 p-6 text-center text-sm text-muted-foreground">
        אין תוכנית תוכן עדיין — השלימי intake ומחקר, ואז כרמן תציע תוכנית כאן.
      </Card>
    );
  }

  return (
    <div className="space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold">תוכנית תוכן — אישור לפני גאנט</h3>
          <p className="text-[11px] text-muted-foreground">
            עריכה ידנית, הערות לכרמן, או אישור והמשך לגאנט וכתיבה
          </p>
        </div>
        <Badge
          variant="outline"
          className={
            approved
              ? "border-emerald-500 text-emerald-800"
              : "border-amber-400 text-amber-800"
          }
        >
          {approved ? "אושרה" : "ממתינה לאישור"}
        </Badge>
      </div>
      <ContentPlanResearchCard payload={payload} />
      <ContentPlanItemList items={review.items} setItems={review.setItems} />
      <ContentPlanActions
        saving={review.saving}
        approved={approved}
        onSave={() => review.savePlan(review.items)}
        onApprove={review.approve}
      />
      <ContentPlanFeedback
        feedback={review.feedback}
        setFeedback={review.setFeedback}
        revising={review.revising}
        onRevise={review.reviseWithCarmen}
      />
    </div>
  );
}
