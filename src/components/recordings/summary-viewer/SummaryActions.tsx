import { Download, Loader2, Pencil, Share2, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SummaryEditor } from "./useSummaryEditor";

/** Edit / save / cancel, regenerate, share and Word download above the summary. */
export function SummaryActions({
  editor,
  hasDocx,
  onShare,
  onDownload,
}: {
  editor: SummaryEditor;
  hasDocx: boolean;
  onShare: () => void;
  onDownload: () => void;
}) {
  const { editing, saving, regenerating } = editor;
  return (
    <div className="flex gap-2 flex-wrap">
      {editing ? (
        <>
          <Button
            size="sm"
            onClick={editor.save}
            disabled={saving || !editor.dirty}
          >
            {saving ? <Loader2 className="h-4 w-4 ml-1 animate-spin" /> : null}
            שמור
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={editor.cancelEditing}
            disabled={saving}
          >
            <X className="h-4 w-4 ml-1" />
            ביטול
          </Button>
        </>
      ) : (
        <Button size="sm" variant="outline" onClick={editor.startEditing}>
          <Pencil className="h-4 w-4 ml-1" />
          {editor.summaryMd ? "ערוך סיכום" : "כתוב סיכום"}
        </Button>
      )}
      {!editing && (
        <Button
          size="sm"
          variant="outline"
          onClick={editor.regenerate}
          disabled={regenerating}
          title="יוצר סיכום מפורט מחדש מהתמלול, לפי מתודת הסיכום הנוכחית"
        >
          {regenerating ? (
            <Loader2 className="h-4 w-4 ml-1 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4 ml-1" />
          )}
          {regenerating ? "מסכם מחדש..." : "סכם מחדש מפורט"}
        </Button>
      )}
      <Button
        size="sm"
        onClick={onShare}
        disabled={!editor.summaryMd || editing || regenerating}
      >
        <Share2 className="h-4 w-4 ml-1" />
        שתף ללקוח
      </Button>
      {hasDocx && !editing && (
        <Button size="sm" variant="outline" onClick={onDownload}>
          <Download className="h-4 w-4 ml-1" />
          הורד Word
        </Button>
      )}
    </div>
  );
}
