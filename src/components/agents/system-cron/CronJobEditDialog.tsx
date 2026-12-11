import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getCronMeta, describeCronExpression } from "@/lib/cronJobsCatalog";
import { CRON_PRESETS } from "./cronJob";
import type { CronJobEdit } from "./useCronJobEdit";

/** Edit a job's schedule (preset or expression) and active flag. */
export function CronJobEditDialog({
  edit,
  onSave,
  saving,
}: {
  edit: CronJobEdit;
  onSave: () => void;
  saving: boolean;
}) {
  const { editing, close, custom } = edit;

  return (
    <Dialog open={!!editing} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle>עריכת לוח זמנים</DialogTitle>
        </DialogHeader>
        {editing && (
          <div className="space-y-4">
            <div>
              <Label className="text-xs">ג'וב</Label>
              <p className="text-sm font-medium">
                {getCronMeta(editing.jobname).label}
              </p>
            </div>
            <CronScheduleFields edit={edit} />
            <div className="flex items-center justify-between border rounded-lg p-3">
              <Label className="text-sm">פעיל</Label>
              <Switch checked={edit.active} onCheckedChange={edit.setActive} />
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={close}>
            ביטול
          </Button>
          <Button onClick={onSave} disabled={saving || !custom.trim()}>
            {saving ? "שומר..." : "שמור"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** The preset picker and the cron expression it fills, read back in words. */
function CronScheduleFields({ edit }: { edit: CronJobEdit }) {
  return (
    <>
      <div>
        <Label className="text-xs">לוח זמנים</Label>
        <Select value={edit.preset} onValueChange={edit.choosePreset}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CRON_PRESETS.map((p) => (
              <SelectItem key={p.value} value={p.value}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-xs">Cron expression</Label>
        <Input
          value={edit.custom}
          onChange={(e) => edit.setCustom(e.target.value)}
          placeholder="0 9 * * *"
          className="font-mono"
        />
        <p className="text-[11px] text-muted-foreground mt-1">
          {describeCronExpression(edit.custom)}
        </p>
      </div>
    </>
  );
}
