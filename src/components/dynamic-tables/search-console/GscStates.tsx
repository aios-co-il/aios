import { Search, Target } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** Placeholders while the aggregated data loads. */
export function GscLoadingState() {
  return (
    <div className="space-y-6" dir="rtl">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i}>
            <CardContent className="pt-4">
              <Skeleton className="h-4 w-20 mb-2" />
              <Skeleton className="h-8 w-24" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-32" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-48 w-full" />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-32" />
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {[...Array(10)].map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/** No synced Search Console rows: the tracked phrases' stored Ahrefs ranks. */
export function GscEmptyState({
  stored,
}: {
  stored: Array<{ keyword: string; position: number | null }>;
}) {
  return (
    <div className="space-y-4" dir="rtl">
      <div className="text-center py-8 text-muted-foreground">
        <Search className="h-12 w-12 mx-auto mb-4 opacity-50" />
        <p>
          אין נתוני Search Console מסונכרנים לאינטגרציה. המיקומים נמשכים מהדוחות
          השמורים.
        </p>
      </div>
      {stored.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Target className="h-5 w-5" />
              מעקב ביטויים
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {stored.map((row) => (
              <div
                key={row.keyword}
                className="flex items-center justify-between gap-3 rounded-lg bg-muted/30 p-3"
              >
                <span className="text-sm truncate">{row.keyword}</span>
                <Badge variant="outline" className="font-mono">
                  {row.position}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
