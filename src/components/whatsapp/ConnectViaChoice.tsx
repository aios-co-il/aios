import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

export type ConnectVia = "kapso" | "meta";

type Props = {
  value: ConnectVia;
  onChange: (value: ConnectVia) => void;
};

const OPTIONS: Array<{
  value: ConnectVia;
  title: string;
  description: string;
}> = [
  {
    value: "kapso",
    title: "דרך Kapso (מומלץ)",
    description: "חיבור מהיר בלי אסימונים ובלי הגדרות במטא.",
  },
  {
    value: "meta",
    title: "חיבור ישיר למטא",
    description: "Embedded Signup או חיבור ידני עם Access Token ו־PIN.",
  },
];

/** The one choice at the top of the official-WhatsApp screen: Kapso or Meta directly. */
export function ConnectViaChoice({ value, onChange }: Props) {
  return (
    <RadioGroup
      value={value}
      onValueChange={(next) => onChange(next as ConnectVia)}
      className="mb-6 grid gap-3 sm:grid-cols-2"
      aria-label="דרך החיבור ל־WhatsApp רשמי"
    >
      {OPTIONS.map((option) => (
        <Label
          key={option.value}
          htmlFor={`connect-via-${option.value}`}
          className="flex cursor-pointer items-start gap-3 rounded-lg border p-4 has-[[data-state=checked]]:border-emerald-500"
        >
          <RadioGroupItem
            id={`connect-via-${option.value}`}
            value={option.value}
            className="mt-1"
          />
          <span>
            <span className="block font-semibold">{option.title}</span>
            <span className="text-sm font-normal text-muted-foreground">
              {option.description}
            </span>
          </span>
        </Label>
      ))}
    </RadioGroup>
  );
}
