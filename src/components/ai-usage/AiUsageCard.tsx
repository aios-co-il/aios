import { useState } from "react";
import { BarChart3 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { formatUnitCost } from "@/lib/currency";
import { summarizeUsage } from "./summarize";
import { UsageTable } from "./UsageTable";
import { useAiUsage } from "./useAiUsage";

const PERIODS = [7, 30, 90] as const;

/** AI spend per use and per model, for org owners and admins (super admin: the whole system). */
export function AiUsageCard() {
  const { tenantId } = useCurrentTenant();
  const [days, setDays] = useState<number>(30);
  const { data, isLoading, error } = useAiUsage(tenantId, days);
  const summary = summarizeUsage(data ?? []);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <BarChart3 className="h-4 w-4" />
          שימוש ב-AI
        </CardTitle>
        <ToggleGroup
          type="single"
          value={String(days)}
          onValueChange={(value) => value && setDays(Number(value))}
        >
          {PERIODS.map((period) => (
            <ToggleGroupItem key={period} value={String(period)}>
              {period} ימים
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading && <p className="text-sm text-muted-foreground">טוען...</p>}
        {error && (
          <p className="text-sm text-muted-foreground">
            רק בעלים ומנהלים של הארגון רואים את השימוש ב-AI.
          </p>
        )}
        {data && (
          <>
            <p className="text-sm">
              סך הכול: {summary.total.calls.toLocaleString("he-IL")} קריאות,{" "}
              <span dir="ltr">
                {formatUnitCost(summary.total.costUsd, "USD")}
              </span>
            </p>
            <UsageTable title="לפי שימוש" rows={summary.byUse} />
            <UsageTable title="לפי מודל" rows={summary.byModel} />
            <p className="text-xs text-muted-foreground">
              העלות היא הערכה לפי מחירון המודל. בשיחה קולית נספרות השיחות בלבד,
              בלי העלות.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
