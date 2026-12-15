import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import type { PublishingStudioState } from "./usePublishingStudio";

/** The dialog that creates a Vercel site or deploys the whole PBN network. */
export function SiteDialog({ studio }: { studio: PublishingStudioState }) {
  const {
    busy,
    createMissingPbnSites,
    createVercelSite,
    networkProgress,
    newSiteName,
    pbnRows,
    refreshPbnDesign,
    setNewSiteName,
    setSiteDialogOpen,
    siteDialogOpen,
  } = studio;

  return (
    <Dialog open={siteDialogOpen} onOpenChange={setSiteDialogOpen}>
      <DialogContent dir="rtl" className="max-w-md">
        <DialogHeader>
          <DialogTitle>ניהול פריסת האתרים</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <div className="font-semibold">רשת אתרי ה־PBN</div>
            <p className="mt-1 text-xs text-muted-foreground">
              אפשר להשלים אתרים חסרים או לפרוס מחדש את עיצוב המגזין. שלושת
              האתרים הראשונים (נקודת מבט, המצפן, מרחב עסקי) מקבלים עיצובי מגזין
              נפרדים לגמרי.
            </p>
            {networkProgress && (
              <div className="mt-3 text-xs font-medium">
                {networkProgress.current} מתוך {networkProgress.total} ·{" "}
                {networkProgress.name}
              </div>
            )}
            <Button
              className="mt-3 w-full"
              onClick={createMissingPbnSites}
              disabled={
                busy ||
                !pbnRows.some(
                  (row) => row.project?.deployment?.state !== "READY",
                )
              }
            >
              {busy && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}פרסם{" "}
              {
                pbnRows.filter(
                  (row) => row.project?.deployment?.state !== "READY",
                ).length
              }{" "}
              אתרים חסרים
            </Button>
            <Button
              className="mt-2 w-full"
              variant="outline"
              onClick={refreshPbnDesign}
              disabled={busy || !pbnRows.length}
            >
              {busy && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}שדרג
              עיצוב בכל {pbnRows.length} האתרים
            </Button>
          </div>
          <div className="border-t pt-4">
            <Label>או צור אתר בודד</Label>
            <div className="mt-2">
              <Label>שם האתר</Label>
              <Input
                className="mt-1"
                value={newSiteName}
                onChange={(event) => setNewSiteName(event.target.value)}
                placeholder="לדוגמה: מגזין חדשנות"
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            האתר ישוכפל מתבנית המגזין ויופיע אוטומטית ב־Vercel.
          </p>
          <Button
            className="w-full"
            onClick={createVercelSite}
            disabled={busy || !newSiteName.trim()}
          >
            {busy && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}צור אתר
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
