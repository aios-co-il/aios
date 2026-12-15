import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Image as ImageIcon, Loader2, Pencil, Sparkles } from "lucide-react";
import { formatSourceMonth } from "./importCells";
import type { PublishingArticle } from "./types";
import type { PublishingStudioState } from "./usePublishingStudio";

/** One article task with its client, site, status and actions. */
export function ArticleRow({
  studio,
  article,
}: {
  studio: PublishingStudioState;
  article: PublishingArticle;
}) {
  const {
    generateArticleImages,
    generateArticles,
    generatingArticleIds,
    imageProgress,
    openArticleEditor,
    selectedArticleIds,
    siteById,
    toggleArticle,
  } = studio;

  const isGenerating = generatingArticleIds.includes(article.id);
  return (
    <tr key={article.id} className="border-t">
      <td className="p-3">
        <Checkbox
          checked={selectedArticleIds.includes(article.id)}
          onCheckedChange={(checked) =>
            toggleArticle(article.id, Boolean(checked))
          }
        />
      </td>
      <td className="whitespace-nowrap p-3 font-medium">
        {formatSourceMonth(article.source_month)}
      </td>
      <td className="p-3">
        <div className="font-medium">{article.customer_name || "מערכתי"}</div>
        <div
          className={`text-[10px] ${article.client_id ? "text-emerald-700" : "text-amber-700"}`}
        >
          {article.client_id ? "משויך" : "לא משויך"}
        </div>
      </td>
      <td className="max-w-xs p-3">
        <div className="font-medium">{article.primary_keyword}</div>
        {article.target_url && (
          <a
            className="block max-w-56 truncate text-[10px] text-blue-600 hover:underline"
            href={article.target_url}
            target="_blank"
            rel="noreferrer"
          >
            {article.target_url}
          </a>
        )}
      </td>
      <td className="max-w-sm p-3">
        <div className="truncate">
          {article.title || article.proposed_topic}
        </div>
        <div className="text-[10px] text-muted-foreground">
          {article.source_sheet}
          {article.source_row ? ` · שורה ${article.source_row}` : ""}
        </div>
      </td>
      <td className="p-3">
        {siteById.get(article.site_id ?? "")?.name ?? "לא משויך"}
        <div className="text-[10px] text-muted-foreground">
          {article.category}
        </div>
      </td>
      <td className="p-3">
        <Badge variant="outline">{article.status}</Badge>
      </td>
      <td className="p-3">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => generateArticles([article.id])}
            disabled={
              Boolean(generatingArticleIds.length) || Boolean(imageProgress)
            }
          >
            {isGenerating ? (
              <Loader2 className="ml-1 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="ml-1 h-3.5 w-3.5" />
            )}
            כתיבה
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => generateArticleImages([article.id])}
            disabled={
              Boolean(imageProgress) ||
              Boolean(generatingArticleIds.length) ||
              !article.title
            }
          >
            <ImageIcon className="ml-1 h-3.5 w-3.5" />
            תמונות
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => openArticleEditor(article)}
          >
            <Pencil className="ml-1 h-3.5 w-3.5" />
            צפייה ועריכה
          </Button>
        </div>
      </td>
    </tr>
  );
}
