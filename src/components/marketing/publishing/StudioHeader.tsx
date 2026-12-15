import { Badge } from "@/components/ui/badge";
import { Globe2, Pencil } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatSourceMonth } from "./importCells";
import type { PublishingStudioState } from "./usePublishingStudio";

/** The studio title, counts and the quick article picker. */
export function StudioHeader({ studio }: { studio: PublishingStudioState }) {
  const { articles, openArticleEditor, visiblePbnSites } = studio;

  return (
    <>
      <div className="flex items-center gap-3 border-b bg-card/70 px-5 py-3">
        <Globe2 className="h-5 w-5 text-emerald-600" />
        <div className="flex-1">
          <h2 className="text-sm font-bold">ניהול PBN ומאמרים</h2>
          <p className="text-[11px] text-muted-foreground">
            Excel → כתיבה ועריכה → בחירת יעד → אישור → פרסום
          </p>
        </div>
        <Badge variant="outline">{visiblePbnSites.length} אתרי PBN</Badge>
        <Badge variant="outline">{articles.length} משימות</Badge>
      </div>
      <div className="flex items-center gap-3 border-b bg-background px-5 py-3">
        <Pencil className="h-4 w-4 text-emerald-600" />
        <div className="min-w-48">
          <div className="text-xs font-bold">צפייה ועריכת מאמר</div>
          <div className="text-[10px] text-muted-foreground">
            בחר מאמר כדי לפתוח את העורך המלא
          </div>
        </div>
        <Select
          onValueChange={(articleId) => {
            const article = articles.find((item) => item.id === articleId);
            if (article) {
              openArticleEditor(article);
            }
          }}
        >
          <SelectTrigger className="max-w-xl flex-1">
            <SelectValue placeholder="בחר לקוח, חודש או נושא..." />
          </SelectTrigger>
          <SelectContent>
            {articles.map((article) => (
              <SelectItem key={article.id} value={article.id}>
                {formatSourceMonth(article.source_month)} ·{" "}
                {article.customer_name || "מערכתי"} ·{" "}
                {article.title ||
                  article.proposed_topic ||
                  article.primary_keyword}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}
