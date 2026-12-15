import { Copy, Download, Loader2, Presentation } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { SeoMonthlyWorkView } from "./useSeoMonthlyWorkTab";

/** Explanation line, the open/copy/PDF buttons and the share URL. */
export function MonthlyWorkActions({ view }: { view: SeoMonthlyWorkView }) {
  const { actions, saveMutation, data, editor } = view;
  const busy = actions.openingDeck || saveMutation.isPending || data.isLoading;
  return (
    <>
      <p className="text-xs text-muted-foreground mt-1">
        סיכום העבודה ל־{view.monthLabel}: באתר (מטא/כותרות), מאמרים שכתבנו,
        וקישורים. עמוד הדוח נפתח תמיד עם העדכונים האחרונים שנשמרו, וה־PDF נשמר
        בקבצי הלקוח.
        {editor.dirty && (
          <Badge variant="outline" className="mr-2 text-[10px]">
            יש שינויים שלא נשמרו
          </Badge>
        )}
      </p>
      <div className="flex flex-wrap items-center gap-2 pt-2">
        <Button
          type="button"
          size="sm"
          className="h-8 gap-1.5"
          disabled={busy}
          onClick={actions.openPresentation}
        >
          {actions.openingDeck ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Presentation className="h-3.5 w-3.5" />
          )}
          פתח דוח
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5"
          disabled={busy}
          onClick={actions.copyShareLink}
        >
          <Copy className="h-3.5 w-3.5" />
          העתק קישור שיתוף
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5"
          disabled={
            actions.exportingPdf ||
            actions.openingDeck ||
            saveMutation.isPending
          }
          onClick={actions.exportPdf}
        >
          {actions.exportingPdf ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Download className="h-3.5 w-3.5" />
          )}
          יצוא PDF
        </Button>
      </div>
      {view.share.shareUrl && (
        <p
          className="mt-1 truncate text-[11px] text-muted-foreground"
          dir="ltr"
        >
          {view.share.shareUrl}
        </p>
      )}
    </>
  );
}
