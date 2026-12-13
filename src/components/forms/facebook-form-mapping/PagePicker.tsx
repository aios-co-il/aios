import { CheckCircle2, Edit2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ManualPageInput } from "./ManualPageInput";
import { NoPagesAlert } from "./NoPagesAlert";
import { PageSelect } from "./PageSelect";
import type { FormMappingSection } from "./useFormMappingSection";

/** Choosing the Facebook page: from the list, or typed by hand. */
export function PagePicker({ m }: { m: FormMappingSection }) {
  const { pages, showManualPageInput } = m;
  const loadingPages = m.pagesQuery.isLoading;
  const busy = loadingPages || m.pagesQuery.isFetching;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>בחר עמוד פייסבוק</Label>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => m.setShowManualPageInput(!showManualPageInput)}
            title="הזן Page ID ידנית"
          >
            <Edit2 className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              m.pagesQuery.refetch();
            }}
            disabled={busy}
            className="gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
            רענן עמודים
          </Button>
        </div>
      </div>

      {/* Pages count indicator */}
      {pages.length > 0 && (
        <div className="flex items-center gap-2 text-sm">
          <CheckCircle2 className="h-4 w-4 text-green-600" />
          <span className="text-green-700">נמצאו {pages.length} עמודים</span>
        </div>
      )}

      {showManualPageInput ? <ManualPageInput m={m} /> : <PageSelect m={m} />}

      {pages.length === 0 && !loadingPages && !showManualPageInput && (
        <NoPagesAlert onManual={() => m.setShowManualPageInput(true)} />
      )}

      {m.selectedPageId && (
        <p className="text-xs text-muted-foreground">
          Page ID: {m.selectedPageId}
        </p>
      )}
    </div>
  );
}
