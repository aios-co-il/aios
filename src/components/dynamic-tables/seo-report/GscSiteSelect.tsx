import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { GscSiteOption } from "./seoReportTypes";

/** Picks the GSC site of the chosen connection; unverified sites are disabled. */
export function GscSiteSelect({
  value,
  onChange,
  sites,
}: {
  value: string;
  onChange: (value: string) => void;
  sites: Array<GscSiteOption>;
}) {
  return (
    <div className="space-y-1.5 md:col-span-2">
      <Label>בחר אתר ב-GSC</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue placeholder="בחר site" />
        </SelectTrigger>
        <SelectContent>
          {sites.map((s) => (
            <SelectItem
              key={s.siteUrl}
              value={s.siteUrl as string}
              disabled={s.permissionLevel === "siteUnverifiedUser"}
            >
              {s.siteUrl}{" "}
              {s.permissionLevel === "siteUnverifiedUser" ? "· ללא הרשאה" : ""}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
