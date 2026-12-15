import { ArticleRow } from "./ArticleRow";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2 } from "lucide-react";
import type { PublishingStudioState } from "./usePublishingStudio";

/** The article tasks table with select-all. */
export function ArticlesTable({ studio }: { studio: PublishingStudioState }) {
  const {
    filteredArticles,
    loadingArticles,
    selectedArticleIds,
    setSelectedArticleIds,
  } = studio;

  return (
    <Card className="overflow-hidden">
      {loadingArticles ? (
        <Loader2 className="mx-auto my-12 h-6 w-6 animate-spin" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-muted/50">
              <tr>
                <th className="p-3">
                  <Checkbox
                    checked={
                      filteredArticles.length > 0 &&
                      filteredArticles.every((article) =>
                        selectedArticleIds.includes(article.id),
                      )
                    }
                    onCheckedChange={(checked) => {
                      const filteredIds = new Set(
                        filteredArticles.map((article) => article.id),
                      );
                      setSelectedArticleIds((current) =>
                        checked
                          ? [...new Set([...current, ...filteredIds])]
                          : current.filter((id) => !filteredIds.has(id)),
                      );
                    }}
                  />
                </th>
                <th className="p-3 text-right">חודש שיוך</th>
                <th className="p-3 text-right">לקוח</th>
                <th className="p-3 text-right">ביטוי וקישור</th>
                <th className="p-3 text-right">נושא</th>
                <th className="p-3 text-right">אתר</th>
                <th className="p-3 text-right">סטטוס</th>
                <th className="p-3 text-right">פעולות</th>
              </tr>
            </thead>
            <tbody>
              {filteredArticles.map((article) => {
                return (
                  <ArticleRow
                    key={article.id}
                    article={article}
                    studio={studio}
                  />
                );
              })}
            </tbody>
          </table>
          {!filteredArticles.length && (
            <div className="p-10 text-center text-sm text-muted-foreground">
              לא נמצאו מאמרים לפי הפילטרים שנבחרו
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
