import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { SeoPlan } from "@/components/marketing/seo-geo/seoPayload";
import { SeoClustersTab } from "./SeoClustersTab";
import { SeoContentTab } from "./SeoContentTab";
import { SeoGeoTab } from "./SeoGeoTab";
import { SeoStrategyTab } from "./SeoStrategyTab";
import { SeoTechnicalTab } from "./SeoTechnicalTab";

/** The plan's strategy, clusters, content, GEO and technical tabs. */
export function SeoPlanView({ plan }: { plan: SeoPlan }) {
  return (
    <Tabs defaultValue="strategy" className="flex min-h-0 flex-1 flex-col">
      <div className="border-b px-2 pt-2 sm:px-4">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 overflow-x-auto">
          <TabsTrigger value="strategy" className="text-xs sm:text-sm">
            אסטרטגיה
          </TabsTrigger>
          <TabsTrigger value="clusters" className="text-xs sm:text-sm">
            אשכולות ({plan.clusters?.length ?? 0})
          </TabsTrigger>
          <TabsTrigger value="content" className="text-xs sm:text-sm">
            תוכן ({plan.contentPlan?.length ?? 0})
          </TabsTrigger>
          <TabsTrigger value="geo" className="text-xs sm:text-sm">
            GEO
          </TabsTrigger>
          <TabsTrigger value="technical" className="text-xs sm:text-sm">
            טכני
          </TabsTrigger>
        </TabsList>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-3 sm:p-5">
          <SeoStrategyTab plan={plan} />
          <SeoClustersTab plan={plan} />
          <SeoContentTab plan={plan} />
          <SeoGeoTab plan={plan} />
          <SeoTechnicalTab plan={plan} />
        </div>
      </ScrollArea>
    </Tabs>
  );
}
