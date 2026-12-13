import { Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SeoMonthlyLandingPageCapture } from "@/components/seo/SeoMonthlyLandingPage";
import { ArticlesSection } from "./monthly-work/ArticlesSection";
import { LinksSection } from "./monthly-work/LinksSection";
import { MonthlyWorkActions } from "./monthly-work/MonthlyWorkActions";
import { MonthlyWorkHeader } from "./monthly-work/MonthlyWorkHeader";
import { OnsiteSection } from "./monthly-work/OnsiteSection";
import { useSeoMonthlyWorkTab } from "./monthly-work/useSeoMonthlyWorkTab";

type Props = {
  clientId: string;
  /** Prefer the SEO report tenant (shared-agency aware). Falls back to current tenant. */
  tenantId?: string;
};

/**
 * Monthly SEO work log of a client: on-site work, articles and links per
 * month, saved per (client, month), with a public report page and a PDF.
 */
export function SeoMonthlyWorkTab({ clientId, tenantId }: Props) {
  const view = useSeoMonthlyWorkTab(clientId, tenantId);
  const { editor, data } = view;
  const { work, patchWork } = editor;
  return (
    <div className="space-y-4" dir="rtl">
      <Card>
        <CardHeader className="pb-3">
          <MonthlyWorkHeader view={view} />
          <MonthlyWorkActions view={view} />
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-sm">סיכום כללי</Label>
            <Textarea
              value={work.summary || ""}
              onChange={(e) =>
                patchWork((p) => ({ ...p, summary: e.target.value }))
              }
              placeholder="מה עשינו החודש במשפט־שניים..."
              rows={2}
              className="resize-none"
            />
          </div>
        </CardContent>
      </Card>
      {(data.isLoading || data.isFetching) && !data.row ? (
        <div className="flex items-center justify-center py-10 text-muted-foreground text-sm gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          טוען...
        </div>
      ) : (
        <>
          <OnsiteSection
            items={work.onsite}
            onChange={(onsite) => patchWork((p) => ({ ...p, onsite }))}
          />
          <ArticlesSection
            items={work.articles}
            onChange={(articles) => patchWork((p) => ({ ...p, articles }))}
          />
          <LinksSection
            items={work.links}
            onChange={(links) => patchWork((p) => ({ ...p, links }))}
          />
        </>
      )}
      {/* Offscreen capture stack for PDF */}
      <SeoMonthlyLandingPageCapture
        snapshot={view.share.snapshot}
        reportRef={view.captureRef}
      />
    </div>
  );
}
