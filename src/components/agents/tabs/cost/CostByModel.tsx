import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCount, formatUsd, type ModelBucket } from "./costStats";

/** Calls, tokens and cost per model, costliest first. */
export function CostByModel({ byModel }: { byModel: Array<ModelBucket> }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">פילוח לפי מודל</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {byModel.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">
            אין נתונים בטווח הנבחר. ריצות חדשות שיתעדו model/cost יופיעו כאן.
          </p>
        ) : (
          byModel.map((m) => (
            <div
              key={m.model}
              className="flex items-center justify-between p-2 rounded-md border bg-card"
            >
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs">
                  {m.model}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  {m.calls} ריצות · {formatCount(m.tokens)} טוקנים
                </span>
              </div>
              <span className="text-sm font-semibold tabular-nums">
                {formatUsd(m.cost)}
              </span>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
