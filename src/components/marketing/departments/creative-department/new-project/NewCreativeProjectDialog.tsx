import {
  ALL_CLIENTS_FILTER,
  type MarketingClientFilter,
} from "@/components/marketing/clientFilter";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2, Sparkles } from "lucide-react";
import {
  type NewProjectMode,
  useNewCreativeProject,
} from "./useNewCreativeProject";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BriefFields } from "./BriefFields";
import { Button } from "@/components/ui/button";
import { ClientField } from "./ClientField";
import { CopyProjectPicker } from "./CopyProjectPicker";
import { ProjectBasicsFields } from "./ProjectBasicsFields";
import { ScrollArea } from "@/components/ui/scroll-area";

/** Dialog that creates a creative project from a manual brief or an existing copy project. */
export function NewCreativeProjectDialog({
  open,
  onClose,
  tenantId,
  clientFilter,
  defaultClientId,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  tenantId: string;
  clientFilter: MarketingClientFilter;
  defaultClientId?: string | null;
  onCreated: (id: string, createdClientId: string | null) => void;
}) {
  const form = useNewCreativeProject({
    open,
    tenantId,
    defaultClientId,
    onCreated,
  });
  const clientLocked = !!clientFilter && clientFilter !== ALL_CLIENTS_FILTER;
  return (
    <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent
        className="flex max-h-[min(90vh,760px)] max-w-2xl flex-col gap-0 overflow-hidden p-0"
        dir="rtl"
      >
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>פרויקט קריאייטיב חדש</DialogTitle>
        </DialogHeader>
        <ScrollArea className="min-h-0 flex-1">
          <div className="grid gap-4 px-6 py-4">
            <Tabs
              value={form.mode}
              onValueChange={(value) => form.setMode(value as NewProjectMode)}
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="manual">בריף ידני</TabsTrigger>
                <TabsTrigger value="from_copy">מפרויקט קיים בקופי</TabsTrigger>
              </TabsList>
            </Tabs>
            <ClientField
              form={form}
              tenantId={tenantId}
              clientLocked={clientLocked}
            />
            {form.mode === "from_copy" ? (
              <CopyProjectPicker form={form} />
            ) : null}
            <ProjectBasicsFields form={form} />
            <BriefFields form={form} />
          </div>
        </ScrollArea>
        <div className="shrink-0 border-t bg-background px-6 py-4">
          {form.createHint ? (
            <p className="mb-2 text-xs text-amber-600">{form.createHint}</p>
          ) : null}
          <Button
            onClick={form.create}
            disabled={form.saving || !form.canCreate}
            className="w-full gap-1.5 bg-pink-600 hover:bg-pink-700"
          >
            {form.saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {form.mode === "from_copy"
              ? "צור קריאייטיב מקופי קיים"
              : "הכנס למחלקת קריאייטיב"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
