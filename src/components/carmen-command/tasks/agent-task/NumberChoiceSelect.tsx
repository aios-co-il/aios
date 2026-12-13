import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type NumberChoice = { value: number; label: string };

/** A select over a few numbers (minutes, hours, weekday). */
export function NumberChoiceSelect({
  value,
  choices,
  onChange,
}: {
  value: number;
  choices: Array<NumberChoice>;
  onChange: (value: number) => void;
}) {
  return (
    <Select value={String(value)} onValueChange={(v) => onChange(Number(v))}>
      <SelectTrigger>
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="z-[120]">
        {choices.map((choice) => (
          <SelectItem key={choice.value} value={String(choice.value)}>
            {choice.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
