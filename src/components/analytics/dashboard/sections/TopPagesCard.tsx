import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { topPagesOf } from "../queries/topPages";

/** The most viewed pages, ranked. */
export function TopPagesCard({
  pages,
}: {
  pages: ReturnType<typeof topPagesOf>;
}) {
  return (
    <Card className="md:col-span-2">
      <CardHeader>
        <CardTitle className="text-base">דפים פופולריים</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {pages.map((page, index) => (
            <div key={page.path} className="flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <Badge variant="outline" className="shrink-0">
                  {index + 1}
                </Badge>
                <span className="text-sm truncate" title={page.title}>
                  {page.title || page.path}
                </span>
              </div>
              <Badge variant="secondary">{page.views}</Badge>
            </div>
          ))}
          {pages.length === 0 && (
            <p className="text-muted-foreground text-center py-4">אין נתונים</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
