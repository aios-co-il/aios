import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type { AlertOption } from "./alertOptions";

interface OptionSelectProps {
  label: string;
  value: string;
  options: Array<AlertOption>;
  onChange: (value: string) => void;
}

/** A labelled select over a fixed list of options. */
export function OptionSelect({
  label,
  value,
  options,
  onChange,
}: OptionSelectProps) {
  return (
    <div>
      <Label>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
