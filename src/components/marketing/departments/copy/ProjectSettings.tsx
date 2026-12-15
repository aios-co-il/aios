import { Loader2, Save } from "lucide-react";
import {
  type ProjectSettingsProps,
  useProjectSettings,
} from "./useProjectSettings";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { BriefSources } from "./BriefSources";
import { Button } from "@/components/ui/button";
import { ClientContextCard } from "./ClientContextCard";
import { ClientSelector } from "@/components/marketing/ClientSelector";
import { ContentTypePicker } from "./ContentTypePicker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RecordingPickerDialog } from "./RecordingPickerDialog";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";

/** Side sheet with a copy project's name, client, type, brief and sources. */
export function ProjectSettings(props: ProjectSettingsProps) {
  const settings = useProjectSettings(props);
  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent
        side="left"
        className="flex w-full flex-col overflow-y-auto sm:max-w-md"
        dir="rtl"
      >
        <SheetHeader>
          <SheetTitle>הגדרות פרויקט</SheetTitle>
        </SheetHeader>
        <div className="mt-6 grid gap-5 pb-8">
          <div>
            <Label>שם</Label>
            <Input
              className="mt-1"
              value={settings.title}
              onChange={(event) => settings.setTitle(event.target.value)}
            />
          </div>
          <div>
            <Label>שיוך ללקוח / סוכנות</Label>
            <div className="mt-1">
              <ClientSelector
                tenantId={props.tenantId}
                value={settings.assignedClientId}
                onChange={(id) => void settings.changeClient(id)}
                allowGeneral
                generalLabel="ללא לקוח"
              />
            </div>
          </div>
          {settings.assignedClient && (
            <ClientContextCard client={settings.assignedClient} />
          )}
          <ContentTypePicker
            value={settings.contentType}
            onChange={settings.setContentType}
          />
          <div>
            <Label>בריף</Label>
            <Textarea
              className="mt-1 min-h-32"
              value={settings.brief}
              onChange={(event) => settings.setBrief(event.target.value)}
              placeholder="מטרה, קהל, מסר, דברים שאסור להמציא"
            />
          </div>
          <BriefSources item={props.item} settings={settings} />
          <Separator />
          <Button
            onClick={() => void settings.save()}
            disabled={settings.saving}
            className="gap-1.5"
          >
            {settings.saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            שמור הגדרות
          </Button>
        </div>
      </SheetContent>
      <RecordingPickerDialog settings={settings} />
    </Sheet>
  );
}
