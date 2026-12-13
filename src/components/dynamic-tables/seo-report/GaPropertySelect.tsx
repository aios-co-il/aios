import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { gaPropertyItem } from "./seoIntegrationOptions";
import type { GaPropertyOption } from "./seoReportTypes";

/** Picks the GA property of the chosen connection. */
export function GaPropertySelect({
  value,
  onChange,
  properties,
}: {
  value: string;
  onChange: (value: string) => void;
  properties: Array<GaPropertyOption>;
}) {
  return (
    <div className="space-y-1.5">
      <Label>בחר Property ב-GA</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue placeholder="בחר property" />
        </SelectTrigger>
        <SelectContent>
          {properties.map((p, idx) => {
            const { id, name } = gaPropertyItem(p);
            return (
              <SelectItem key={id || idx} value={id}>
                {name}
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
    </div>
  );
}
