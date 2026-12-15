import { Globe, Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ClientSelector } from "@/components/marketing/ClientSelector";
import { IntakePathFields } from "./intake/IntakePathFields";
import { IntakePreviewCard } from "./intake/IntakePreviewCard";
import { PriorBriefList } from "./intake/PriorBriefList";
import { useIntakeForm } from "./intake/useIntakeForm";
import { useIntakeSubmit } from "./intake/useIntakeSubmit";

interface Props {
  open: boolean;
  onClose: () => void;
  tenantId: string;
  defaultClientId?: string | null;
  onCreated: (id: string) => void | Promise<void>;
}

/** Open a new SEO/GEO project for a client: from a prior brief, by Carmen, or from five answers. */
export function SeoProjectIntakeDialog({
  open,
  onClose,
  tenantId,
  defaultClientId,
  onCreated,
}: Props) {
  const form = useIntakeForm(open, tenantId, defaultClientId);
  const { clientId, setClientId, title, setTitle, preview, path, saving } =
    form;
  const submit = useIntakeSubmit(form, tenantId, onCreated);

  return (
    <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent
        className="max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-2xl overflow-hidden p-4 sm:p-6"
        dir="rtl"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-emerald-600" />
            פרויקט SEO / GEO חדש
          </DialogTitle>
        </DialogHeader>
        <ScrollArea className="max-h-[70vh] pr-3">
          <div className="grid gap-4 py-2">
            <div>
              <Label>לקוח</Label>
              <div className="mt-1">
                <ClientSelector
                  tenantId={tenantId}
                  value={clientId}
                  onChange={setClientId}
                  allowGeneral={false}
                />
              </div>
              {!clientId && (
                <p className="mt-2 text-[11px] text-amber-700">
                  פרויקט SEO דורש לקוח — נמשך את האתר, וורדפרס ובריפים מהמערכת.
                </p>
              )}
            </div>

            <div>
              <Label>שם התוכנית</Label>
              <Input
                className="mt-1"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="לדוגמה: תוכנית SEO רבעון 4"
              />
            </div>

            {clientId && <IntakePreviewCard form={form} />}
            {clientId && preview && preview.priorBriefs.length > 0 && (
              <PriorBriefList briefs={preview.priorBriefs} form={form} />
            )}
            <IntakePathFields form={form} />
            <Button
              onClick={submit}
              disabled={saving || !clientId || !title.trim()}
              className="gap-2 bg-emerald-600 hover:bg-emerald-700"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {path === "carmen"
                ? "קרמן — צור בריף ופתח מחקר"
                : path === "pick_brief"
                  ? "המשך מבריף קיים"
                  : "שמור בריף ופתח מחקר"}
            </Button>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
