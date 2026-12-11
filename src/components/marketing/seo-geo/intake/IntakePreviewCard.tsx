import { CheckCircle2, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { useIntakeForm } from "./useIntakeForm";

/** The client's site (editable), its WordPress site and its Ahrefs and tracking counts. */
export function IntakePreviewCard({
  form,
}: {
  form: ReturnType<typeof useIntakeForm>;
}) {
  const {
    loadingPreview,
    preview,
    websiteOverride,
    setWebsiteOverride,
    activeWp,
  } = form;
  return (
    <div className="rounded-xl border bg-muted/30 p-4">
      {loadingPreview ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          טוען אתר, וורדפרס ובריפים…
        </div>
      ) : preview ? (
        <div className="space-y-3">
          <div>
            <Label>אתר</Label>
            <Input
              className="mt-1"
              value={websiteOverride}
              onChange={(e) => setWebsiteOverride(e.target.value)}
              placeholder="https://…"
              dir="ltr"
            />
          </div>
          <div className="flex flex-wrap gap-2 text-[11px]">
            {activeWp ? (
              <Badge
                variant="outline"
                className="gap-1 border-emerald-400 text-emerald-800"
              >
                <CheckCircle2 className="h-3 w-3" />
                WordPress: {activeWp.site_name || activeWp.site_url}
              </Badge>
            ) : (
              <Badge variant="outline">WordPress — לא מחובר ללקוח</Badge>
            )}
            <Badge variant="secondary">
              Ahrefs: {preview.ahrefsReportCount} דוחות
            </Badge>
            <Badge variant="secondary">
              מעקב: {preview.trackedKeywordCount} ביטויים
            </Badge>
          </div>
        </div>
      ) : null}
    </div>
  );
}
