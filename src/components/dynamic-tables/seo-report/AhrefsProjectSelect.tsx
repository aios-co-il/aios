import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AhrefsProject } from "./seoReportTypes";

/** Picks the Ahrefs project for a new report, or none to go by domain. */
export function AhrefsProjectSelect({
  value,
  onChange,
  projects,
  loading,
}: {
  value: string;
  onChange: (value: string) => void;
  projects: Array<AhrefsProject>;
  loading: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label>פרויקט Ahrefs</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue placeholder={loading ? "טוען..." : "ללא / לפי דומיין"} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">ללא — לפי דומיין בלבד</SelectItem>
          {projects.map((p) => (
            <SelectItem key={p.project_id} value={String(p.project_id)}>
              {p.project_name} {p.domain ? `· ${p.domain}` : ""}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
