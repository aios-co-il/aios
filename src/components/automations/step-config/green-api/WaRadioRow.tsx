import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

/** A labelled right-to-left radio row, as the Green API step uses for its choices. */
export function WaRadioRow({
  bare = false,
  label,
  value,
  onChange,
  options,
}: {
  /** Leave out the wrapping block, when the caller already lays the row out. */
  bare?: boolean;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; id: string; text: string }>;
}) {
  const row = (
    <>
      <Label className="text-right block">{label}</Label>
      <RadioGroup
        value={value}
        onValueChange={onChange}
        className="flex gap-4 justify-end"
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
    </>
  );
  return bare ? row : <div className="space-y-2">{row}</div>;
}
