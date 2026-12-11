import { formatSourceMonth } from "./importCells";
import type { PublishingArticle, PublishingSite } from "./types";

/** Where the article came from: its Excel month, keyword, target link and magazine. */
export function ArticleSourceDetails({
  article,
  siteById,
}: {
  article: PublishingArticle;
  siteById: Map<string, PublishingSite>;
}) {
  return (
    <div className="grid gap-3 rounded-xl border bg-muted/30 p-4 md:grid-cols-3">
      <div>
        <div className="text-[10px] text-muted-foreground">
          חודש שיוך מהאקסל
        </div>
        <div className="font-semibold">
          {formatSourceMonth(article.source_month)}
        </div>
      </div>
      <div>
        <div className="text-[10px] text-muted-foreground">ביטוי לקידום</div>
        <div className="font-semibold">{article.primary_keyword}</div>
      </div>
      <div>
        <div className="text-[10px] text-muted-foreground">אתר פרסום</div>
        <div className="font-semibold">
          {siteById.get(article.site_id ?? "")?.name ?? "לא משויך"}
        </div>
      </div>
      <div className="md:col-span-3">
        <div className="text-[10px] text-muted-foreground">עמוד יעד</div>
        {article.target_url ? (
          <a
            href={article.target_url}
            target="_blank"
            rel="noreferrer"
            className="break-all text-sm text-blue-600 hover:underline"
          >
            {article.target_url}
          </a>
        ) : (
          <span>—</span>
        )}
      </div>
    </div>
  );
}
