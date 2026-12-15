import {
  ALL_CLIENTS_FILTER,
  type MarketingClientFilter,
} from "@/components/marketing/clientFilter";
import type { SeoPlan } from "@/components/marketing/seo-geo/seoPayload";
import { SeoGeoWorkflowStudio } from "@/components/marketing/seo-geo/SeoGeoWorkflowStudio";
import { SeoProjectHeader } from "./SeoProjectHeader";
import { SeoStrategyPanel } from "./SeoStrategyPanel";
import type { SeoItem } from "./seoItem";

/** The open plan's workflow studio, or why none is open. */
export function SeoProjectMain({
  selected,
  plan,
  clientFilter,
  tenantId,
  onRefresh,
  onOpenAi,
}: {
  selected: SeoItem | null;
  plan: SeoPlan | null | undefined;
  clientFilter: MarketingClientFilter;
  tenantId: string;
  onRefresh: () => Promise<void>;
  onOpenAi: () => void;
}) {
  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col">
      {selected && clientFilter !== ALL_CLIENTS_FILTER ? (
        <>
          <SeoProjectHeader title={selected.title} onOpenAi={onOpenAi} />
          <SeoGeoWorkflowStudio
            workItem={selected}
            tenantId={tenantId}
            clientId={clientFilter}
            onPlanRefresh={onRefresh}
            strategyPanel={
              <SeoStrategyPanel
                selected={selected}
                plan={plan}
                onRefresh={onRefresh}
                onOpenAi={onOpenAi}
              />
            }
          />
        </>
      ) : selected ? (
        <div className="flex flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground">
          בחר לקוח ספציפי (לא &quot;כללי&quot;) כדי לפתוח גאנט, ביטויים ופרסום.
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
          בחר תוכנית או פתח חדשה
        </div>
      )}
    </main>
  );
}
