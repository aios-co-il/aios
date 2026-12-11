import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExternalLink } from "lucide-react";
import { formatSourceMonth } from "./importCells";
import type { PublishingArticle } from "./types";
import type { PublishingStudioState } from "./usePublishingStudio";

/** One published article with its live link. */
export function PublishedArticleRow({
  studio,
  article,
}: {
  studio: PublishingStudioState;
  article: PublishingArticle;
}) {
  const { siteById } = studio;

  const site = siteById.get(article.site_id ?? "");
  return (
    <tr key={article.id} className="border-t">
      <td className="whitespace-nowrap p-3">
        {formatSourceMonth(article.source_month)}
      </td>
      <td className="p-3 font-medium">{article.customer_name || "מערכתי"}</td>
      <td className="max-w-sm p-3">
        <div className="font-medium">
          {article.title || article.proposed_topic}
        </div>
        <div className="mt-1 text-[10px] text-muted-foreground">
          {article.primary_keyword}
        </div>
      </td>
      <td className="p-3">
        <div className="font-medium">{site?.name ?? "אתר לא ידוע"}</div>
        <div
          className="max-w-52 truncate text-[10px] text-muted-foreground"
          dir="ltr"
        >
          {site?.base_url ?? ""}
        </div>
      </td>
      <td className="p-3">
        {article.live_url ? (
          <Button size="sm" variant="outline" asChild>
            <a href={article.live_url} target="_blank" rel="noreferrer">
              <ExternalLink className="ml-1 h-3.5 w-3.5" />
              למאמר באתר
            </a>
          </Button>
        ) : (
          <Badge variant="outline" className="border-amber-300 text-amber-700">
            חסר קישור חי
          </Badge>
        )}
      </td>
      <td className="max-w-xs p-3">
        <div className="font-medium">
          {article.anchor_text || article.primary_keyword}
        </div>
        {article.target_url ? (
          <a
            className="block max-w-64 truncate text-[10px] text-blue-600 hover:underline"
            href={article.target_url}
            target="_blank"
            rel="noreferrer"
          >
            {article.target_url}
          </a>
        ) : (
          "—"
        )}
      </td>
    </tr>
  );
}
