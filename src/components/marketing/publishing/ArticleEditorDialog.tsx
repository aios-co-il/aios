import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatSourceMonth } from "./importCells";
import { ArticleBody } from "./ArticleBody";
import { ArticleEditForm } from "./ArticleEditForm";
import type { PublishingStudioState } from "./usePublishingStudio";

/** The full-page article preview and editor. */
export function ArticleEditorDialog({
  studio,
}: {
  studio: PublishingStudioState;
}) {
  const {
    editingArticle,
    editorExcerpt,
    editorTitle,
    setEditingArticle,
    siteById,
  } = studio;

  return (
    <Dialog
      open={Boolean(editingArticle)}
      onOpenChange={(open) => !open && setEditingArticle(null)}
    >
      <DialogContent
        dir="rtl"
        className="max-h-[94vh] max-w-6xl overflow-y-auto p-0"
      >
        <div className="sticky top-0 z-10 border-b bg-background/95 px-6 py-4 backdrop-blur">
          <DialogHeader>
            <DialogTitle>צפייה ועריכת מאמר</DialogTitle>
          </DialogHeader>
        </div>
        {editingArticle && (
          <div className="space-y-5">
            <article className="mx-auto w-full max-w-4xl px-6 pt-6">
              <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <Badge variant="outline">
                  {editingArticle.category || "מגזין"}
                </Badge>
                <span>{formatSourceMonth(editingArticle.source_month)}</span>
                <span>·</span>
                <span>
                  {siteById.get(editingArticle.site_id ?? "")?.name ??
                    "לא משויך"}
                </span>
              </div>
              <h1 className="max-w-3xl text-3xl font-black leading-tight md:text-5xl">
                {editorTitle || editingArticle.proposed_topic || "ללא כותרת"}
              </h1>
              {editorExcerpt && (
                <p className="mt-5 max-w-3xl text-lg leading-8 text-muted-foreground md:text-xl">
                  {editorExcerpt}
                </p>
              )}
              {editingArticle.hero_image_url && (
                <img
                  src={editingArticle.hero_image_url}
                  alt={editingArticle.image_alt || editorTitle}
                  className="mt-7 aspect-[16/8] w-full rounded-2xl object-cover shadow-sm"
                />
              )}
              <ArticleBody editingArticle={editingArticle} studio={studio} />
            </article>
            <ArticleEditForm editingArticle={editingArticle} studio={studio} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
