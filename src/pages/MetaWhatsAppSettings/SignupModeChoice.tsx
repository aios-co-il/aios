import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { SignupMode } from "./types";

type Props = { mode: SignupMode; setMode: (mode: SignupMode) => void };

/** Choose between a number already on WhatsApp Business and a new Cloud API number. */
export function SignupModeChoice({ mode, setMode }: Props) {
  return (
    <RadioGroup
      value={mode}
      onValueChange={(value) => setMode(value as SignupMode)}
      className="grid gap-3"
    >
      <Label
        htmlFor="coexistence"
        className="flex cursor-pointer items-start gap-3 rounded-lg border p-4 has-[[data-state=checked]]:border-emerald-500"
      >
        <RadioGroupItem id="coexistence" value="coexistence" className="mt-1" />
        <span>
          <span className="block font-semibold">
            מספר קיים ב־WhatsApp Business
          </span>
          <span className="text-sm font-normal text-muted-foreground">
            Coexistence: ממשיכים להשתמש באפליקציה בטלפון, ובמקביל מחברים את AIOS
            ל־Cloud API.
          </span>
        </span>
      </Label>
      <Label
        htmlFor="new_number"
        className="flex cursor-pointer items-start gap-3 rounded-lg border p-4 has-[[data-state=checked]]:border-emerald-500"
      >
        <RadioGroupItem id="new_number" value="new_number" className="mt-1" />
        <span className="w-full">
          <span className="block font-semibold">מספר חדש ל־Cloud API</span>
          <span className="text-sm font-normal text-muted-foreground">
            מספר שאינו מחובר כרגע ל־WhatsApp רגיל. Meta תבצע אימות SMS או שיחה.
          </span>
        </span>
      </Label>
    </RadioGroup>
  );
}
