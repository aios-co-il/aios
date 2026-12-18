import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

/** A labelled right-to-left radio row, as the Meta step uses for its choices. */
export function MetaRadioRow({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; id: string; text: string }>;
}) {
  return (
    <div className="space-y-2">
      <Label className="block text-right">{label}</Label>
      <RadioGroup
        value={value}
        onValueChange={onChange}
        className="flex justify-end gap-4"
        dir="rtl"
      >
        {options.map((option) => (
          <div key={option.value} className="flex items-center gap-2">
            <RadioGroupItem value={option.value} id={option.id} />
            <Label htmlFor={option.id} className="cursor-pointer text-sm">
              {option.text}
            </Label>
          </div>
        ))}
      </RadioGroup>
    </div>
  );
}
