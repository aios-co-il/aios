import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { NamedOption } from "./types";

/** Picks the supplier, client or agency an invoice belongs to; "none" clears it. */
export function InvoiceLinkSelect({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  options: Array<NamedOption>;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  return (
    <div>
      <Label className="text-xs">{label}</Label>
      <Select
        value={value || "none"}
        onValueChange={(v) => onChange(v === "none" ? "" : v)}
        disabled={disabled}
      >
        <SelectTrigger>
          <SelectValue placeholder="ללא" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">ללא</SelectItem>
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {option.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
