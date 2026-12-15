import { Loader2, PenLine, Send, Settings2 } from "lucide-react";
import { asText, typeLabel } from "./copyText";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CopyHandoff } from "./useCopyHandoff";
import type { CopyItem } from "./types";
import type { SelectedCopy } from "./useSelectedCopy";

/** Header of the open project: name, owner, settings and the handoff to creative. */
export function CopyProjectHeader({
  selected,
  view,
  handoff,
  onOpenSettings,
}: {
  selected: CopyItem;
  view: SelectedCopy;
  handoff: CopyHandoff;
  onOpenSettings: () => void;
}) {
  return (
    <header className="flex items-center gap-3 border-b bg-background px-5 py-2.5">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-600 text-white">
        <PenLine className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1 overflow-hidden text-right">
        <div
          className="truncate text-sm font-semibold [unicode-bidi:plaintext]"
          dir="auto"
          title={selected.title ?? ""}
        >
          {selected.title}
        </div>
        <div
          className="truncate text-[11px] text-muted-foreground [unicode-bidi:plaintext]"
          dir="rtl"
        >
          {view.agencyName ? `${view.agencyName} · ` : ""}
          {view.clientName || "לא משויך ללקוח"} ·{" "}
          {typeLabel(asText(selected.payload?.content_type) || "posts")} · כרמן
          · קופירייטר
        </div>
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="gap-1.5 text-muted-foreground"
        onClick={onOpenSettings}
      >
        <Settings2 className="h-4 w-4" />
        הגדרות
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="gap-1.5"
        onClick={() => void handoff.start()}
        disabled={handoff.pending || handoff.loadingTargets}
        title={
          view.approvedConcepts.length === 0
            ? "אשרו לפחות קונספט אחד"
            : view.approvedCopies.length === 0 && view.copyVariations.length > 0
              ? "אשרו לפחות וריאציית קופי אחת"
              : "שייך קונספטים לפרויקט קריאייטיב קיים או חדש"
        }
      >
        {handoff.pending || handoff.loadingTargets ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Send className="h-3.5 w-3.5" />
        )}
        לקריאייטיב
        {view.approvedConcepts.length > 0 && (
          <Badge variant="secondary" className="h-4 px-1 text-[9px]">
            {view.approvedConcepts.length}
          </Badge>
        )}
      </Button>
    </header>
  );
}
