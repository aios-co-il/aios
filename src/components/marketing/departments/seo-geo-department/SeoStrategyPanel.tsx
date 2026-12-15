import { Brain, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { SeoPlan } from "@/components/marketing/seo-geo/seoPayload";
import { SeoContentPlanReview } from "@/components/marketing/seo-geo/SeoContentPlanReview";
import { SeoPlanView } from "./plan/SeoPlanView";
import type { SeoItem } from "./seoItem";

/** The plan's approval and strategy tabs, or an offer to build a plan. */
export function SeoStrategyPanel({
  selected,
  plan,
  onRefresh,
  onOpenAi,
}: {
  selected: SeoItem;
  plan: SeoPlan | null | undefined;
  onRefresh: () => Promise<void>;
  onOpenAi: () => void;
}) {
  return plan ? (
    <Tabs defaultValue="approve" className="flex min-h-0 flex-1 flex-col">
      <TabsList className="mx-3 mt-2 flex h-auto w-[calc(100%-1.5rem)] flex-wrap gap-1 sm:mx-4 sm:w-fit">
        <TabsTrigger value="approve" className="flex-1 sm:flex-none">
          אישור תוכנית
        </TabsTrigger>
        <TabsTrigger value="detail" className="flex-1 sm:flex-none">
          אסטרטגיה ו-GEO
        </TabsTrigger>
      </TabsList>
      <TabsContent value="approve" className="mt-0 flex-1 overflow-auto">
        <SeoContentPlanReview
          workItemId={selected.id}
          payload={selected.payload}
          onUpdated={onRefresh}
        />
      </TabsContent>
      <TabsContent value="detail" className="mt-0 flex-1 overflow-hidden">
        <SeoPlanView plan={plan} />
      </TabsContent>
    </Tabs>
  ) : (
    <div className="flex flex-col items-center justify-center p-8 text-center">
      <Brain className="mb-4 h-14 w-14 text-emerald-400/40" />
      <h3 className="text-lg font-black">אין תוכנית עדיין</h3>
      <Button className="mt-4 gap-2 bg-emerald-600" onClick={onOpenAi}>
        <Sparkles className="h-4 w-4" />
        בני תוכנית
      </Button>
    </div>
  );
}
