import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

/** The program's WordPress site and Carmen auto-approval. */
export function ProgramSettings({
  program,
  wpSites,
  loadingProgram,
  updateProgram,
}: {
  program:
    | { wordpress_site_id?: string | null; auto_approve?: boolean | null }
    | null
    | undefined;
  wpSites: Array<{
    id: string;
    site_url: string | null;
    site_name: string | null;
  }>;
  loadingProgram: boolean;
  updateProgram: (patch: Record<string, unknown>) => Promise<void>;
}) {
  return (
    <>
      <div className="flex w-full min-w-0 flex-col gap-1 sm:w-auto sm:flex-row sm:items-center sm:gap-2">
        <Label className="text-xs shrink-0">אתר WordPress</Label>
        <Select
          value={program?.wordpress_site_id ?? ""}
          onValueChange={(v) =>
            updateProgram({ wordpress_site_id: v || null }).catch((e) =>
              toast.error(String(e)),
            )
          }
        >
          <SelectTrigger className="h-9 w-full min-w-0 sm:h-8 sm:w-52">
            <SelectValue placeholder="בחר אתר" />
          </SelectTrigger>
          <SelectContent>
            {wpSites.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.site_name || s.site_url}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-start">
        <Switch
          checked={!!program?.auto_approve}
          disabled={loadingProgram}
          onCheckedChange={(checked) =>
            updateProgram({ auto_approve: checked }).catch((e) =>
              toast.error(String(e)),
            )
          }
        />
        <Label className="text-xs">אישור אוטומטי (כרמן)</Label>
      </div>
    </>
  );
}
