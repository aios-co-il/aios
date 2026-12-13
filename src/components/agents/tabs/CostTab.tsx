import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CostByModel } from "./cost/CostByModel";
import { CostKpis } from "./cost/CostKpis";
import type { CostRange } from "./cost/costStats";
import { DailyCostChart } from "./cost/DailyCostChart";
import { useAgentCost } from "./cost/useAgentCost";

/** The agent's cost dashboard over the last 7 or 30 days. */
export function CostTab({
  agent,
}: {
  agent: { id: string; tenant_id: string };
}) {
  const [range, setRange] = useState<CostRange>("7d");
  const { stats, isLoading } = useAgentCost(agent, range);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">דשבורד עלות</h3>
          <p className="text-xs text-muted-foreground">
            מבוסס על agent_action_log — מתעדכן כאשר ריצות מתעדות tokens/cost
          </p>
        </div>
        <Tabs value={range} onValueChange={(v) => setRange(v as CostRange)}>
          <TabsList>
            <TabsTrigger value="7d">7 ימים</TabsTrigger>
            <TabsTrigger value="30d">30 ימים</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <CostKpis stats={stats} />
      <DailyCostChart byDay={stats.byDay} />
      <CostByModel byModel={stats.byModel} />
    </div>
  );
}
