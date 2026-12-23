import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useUserRole } from "@/hooks/useUserRole";
import {
  TRANSCRIPTION_ENGINES,
  type TranscriptionEngine,
} from "../../../../../supabase/functions/_shared/transcription-engines/engines.ts";
import { ENGINE_LABELS } from "./engineLabels";
import { useOrgEngine, useSaveOrgEngine } from "./useOrgEngine";

/** The org's engine for new meetings, for the people who may change it. */
export function OrgEngineSelect({ tenantId }: { tenantId: string }) {
  const { isOwner, isAgencyOwner, isSuperAdmin } = useUserRole();
  const engine = useOrgEngine(tenantId);
  const save = useSaveOrgEngine(tenantId);

  if (!(isOwner || isAgencyOwner || isSuperAdmin)) {
    return null;
  }
  if (engine.isError) {
    return <p className="text-sm text-destructive">מנוע הארגון לא נטען.</p>;
  }
  if (!engine.data) {
    return null;
  }
  return (
    <div className="flex items-center gap-3 border-t pt-3">
      <Label htmlFor="org-transcription-engine">
        מנוע לפגישות הבאות בארגון
      </Label>
      <Select
        dir="rtl"
        value={engine.data}
        disabled={save.isPending}
        onValueChange={(value) => save.mutate(value as TranscriptionEngine)}
      >
        <SelectTrigger id="org-transcription-engine" className="w-52">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {TRANSCRIPTION_ENGINES.map((option) => (
            <SelectItem key={option} value={option}>
              {ENGINE_LABELS[option]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
