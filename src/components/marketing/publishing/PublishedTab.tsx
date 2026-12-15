import { Card } from "@/components/ui/card";
import { PublishedArticleRow } from "./PublishedArticleRow";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TabsContent } from "@/components/ui/tabs";
import type { PublishingStudioState } from "./usePublishingStudio";

/** The published tab: every live article and its link. */
export function PublishedTab({ studio }: { studio: PublishingStudioState }) {
  const { publishedArticles } = studio;

  return (
    <TabsContent value="published" className="min-h-0 flex-1 mt-0">
      <ScrollArea className="h-full">
        <div className="p-5">
          <Card className="overflow-hidden">
            {publishedArticles.length === 0 ? (
              <div className="p-10 text-center text-sm text-muted-foreground">
                עדיין אין מאמרים שפורסמו בפועל.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="p-3 text-right">תאריך שיוך</th>
                      <th className="p-3 text-right">לקוח</th>
                      <th className="p-3 text-right">מאמר</th>
                      <th className="p-3 text-right">האתר שבו פורסם</th>
                      <th className="p-3 text-right">קישור המאמר</th>
                      <th className="p-3 text-right">הקישור במאמר</th>
                    </tr>
                  </thead>
                  <tbody>
                    {publishedArticles.map((article) => {
                      return (
                        <PublishedArticleRow
                          key={article.id}
                          article={article}
                          studio={studio}
                        />
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </ScrollArea>
    </TabsContent>
  );
}
