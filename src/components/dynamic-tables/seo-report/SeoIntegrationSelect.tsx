import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { SeoIntegrationOption } from "./seoReportTypes";

/** Picks a GSC or GA connection for a new report, marking shared ones. */
export function SeoIntegrationSelect({
  label,
  fallbackName,
  value,
  onChange,
  integrations,
}: {
  label: string;
  fallbackName: string;
  value: string;
  onChange: (value: string) => void;
  integrations: Array<SeoIntegrationOption>;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue
            placeholder={
              integrations.length ? "בחר חיבור" : "אין חיבורים זמינים"
            }
          />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">ללא</SelectItem>
          {integrations.map((i) => (
            <SelectItem key={i.id} value={i.id}>
              {i.settings?.google_email || i.name || fallbackName}{" "}
              {i._isOwn ? "" : "· משותף"}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
