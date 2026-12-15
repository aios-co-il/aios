import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { copyPullSummary } from "@/components/marketing/copyHandoff";
import type { NewCreativeProjectForm } from "./useNewCreativeProject";

/** List of the client's copy projects with copy or concepts, to link the new project to. */
export function CopyProjectPicker({ form }: { form: NewCreativeProjectForm }) {
  return (
    <div>
      <Label>פרויקט קופי לשיוך</Label>
      <ScrollArea className="mt-2 max-h-40 rounded-xl border">
        <div className="space-y-2 p-2">
          {!form.assignedClientId ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              בחר לקוח קודם
            </p>
          ) : form.pullableCopyItems.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              אין פרויקטי קופי עם טקסט או קונספטים ללקוח הזה
            </p>
          ) : (
            form.pullableCopyItems.map((item) => {
              const summary = copyPullSummary(item.payload);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => form.setSelectedCopyId(item.id)}
                  className={cn(
                    "w-full rounded-xl border p-3 text-right transition-colors",
                    form.selectedCopyId === item.id
                      ? "border-pink-400 bg-pink-50 dark:bg-pink-950/20"
                      : "hover:bg-muted/50",
                  )}
                >
                  <div className="text-sm font-semibold">
                    {item.title || "ללא כותרת"}
                  </div>
                  {summary.copyText && (
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                      {summary.copyText}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {summary.conceptCount > 0 && (
                      <Badge variant="secondary" className="h-5 font-normal">
                        {summary.conceptCount} קונספטים
                      </Badge>
                    )}
                    {summary.approvedCount > 0 && (
                      <Badge className="h-5 bg-emerald-600 hover:bg-emerald-600">
                        {summary.approvedCount} מאושרים
                      </Badge>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
