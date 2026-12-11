import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Save } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ArticleSourceDetails } from "./ArticleSourceDetails";
import type { PublishingArticle } from "./types";
import type { PublishingStudioState } from "./usePublishingStudio";

/** The editor fields under the preview: source details, client, title, excerpt and paragraphs. */
export function ArticleEditForm({
  studio,
  editingArticle,
}: {
  studio: PublishingStudioState;
  editingArticle: PublishingArticle;
}) {
  const {
    clients,
    editorContent,
    editorExcerpt,
    editorTitle,
    saveArticle,
    savingArticle,
    setEditingArticle,
    setEditorContent,
    setEditorExcerpt,
    setEditorTitle,
    siteById,
    updateArticleClient,
  } = studio;

  return (
    <div className="border-t bg-muted/20 px-6 py-6">
      <div className="mx-auto max-w-4xl space-y-5">
        <ArticleSourceDetails article={editingArticle} siteById={siteById} />
        <div>
          <Label>שיוך ללקוח במערכת</Label>
          <Select
            value={editingArticle.client_id ?? "none"}
            onValueChange={async (value) => {
              await updateArticleClient(editingArticle, value);
              setEditingArticle({
                ...editingArticle,
                client_id: value === "none" ? null : value,
              });
            }}
          >
            <SelectTrigger className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">לא משויך</SelectItem>
              {clients.map((client) => (
                <SelectItem key={client.id} value={client.id}>
                  {client.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>כותרת המאמר</Label>
          <Input
            className="mt-1"
            value={editorTitle}
            onChange={(event) => setEditorTitle(event.target.value)}
            placeholder="כותרת המאמר"
          />
        </div>
        <div>
          <Label>תקציר</Label>
          <Textarea
            className="mt-1 min-h-24"
            value={editorExcerpt}
            onChange={(event) => setEditorExcerpt(event.target.value)}
            placeholder="תקציר קצר שיופיע בכרטיס המאמר"
          />
        </div>
        <div>
          <Label>גוף המאמר</Label>
          <Textarea
            className="mt-1 min-h-[360px] leading-7"
            value={editorContent}
            onChange={(event) => setEditorContent(event.target.value)}
            placeholder="המאמר עדיין לא נכתב. לאחר יצירת התוכן הוא יופיע כאן ויהיה ניתן לערוך אותו לפני אישור."
          />
          <div className="mt-1 text-[10px] text-muted-foreground">
            הפרד פסקאות באמצעות שורה ריקה. הקישור לביטוי העוגן יתווסף בפרסום.
          </div>
        </div>
        <div className="flex items-center justify-between">
          <Badge variant="outline">{editingArticle.status}</Badge>
          <Button
            onClick={saveArticle}
            disabled={savingArticle || !editorTitle.trim()}
          >
            {savingArticle ? (
              <Loader2 className="ml-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="ml-2 h-4 w-4" />
            )}
            שמור מאמר
          </Button>
        </div>
      </div>
    </div>
  );
}
