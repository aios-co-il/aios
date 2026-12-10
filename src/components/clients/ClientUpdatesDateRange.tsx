import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

type DateRange = "week" | "month" | "all";

const OPTIONS: Array<{ value: DateRange; label: string }> = [
  { value: "week", label: "שבוע" },
  { value: "month", label: "חודש" },
  { value: "all", label: "הכל" },
];

interface ClientUpdatesDateRangeProps {
  value: DateRange;
  onChange: (value: DateRange) => void;
}

/** Week / month / all picker for the client's update history. */
export function ClientUpdatesDateRange({
  value,
  onChange,
}: ClientUpdatesDateRangeProps) {
  return (
    <RadioGroup
      value={value}
      onValueChange={(next) => onChange(next as DateRange)}
      className="flex gap-3 flex-wrap pb-1"
    >
      {OPTIONS.map((option) => (
        <div
          key={option.value}
          className="flex items-center space-x-2 space-x-reverse"
        >
          <RadioGroupItem value={option.value} id={option.value} />
          <Label htmlFor={option.value} className="cursor-pointer text-sm">
            {option.label}
          </Label>
        </div>
      ))}
    </RadioGroup>
  );
}
