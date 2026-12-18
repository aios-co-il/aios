import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

/** The WhatsApp providers the picker offers. */
export type WaProvider = "green_api" | "manus_wa";

interface ProviderRadioProps {
  provider: WaProvider;
  onProvider: (provider: WaProvider) => void;
  hasGreen: boolean;
  hasManus: boolean;
}

/** Green API or Manus, each marked when the tenant has no such connection. */
export function ProviderRadio({
  provider,
  onProvider,
  hasGreen,
  hasManus,
}: ProviderRadioProps) {
  return (
    <RadioGroup
      value={provider}
      onValueChange={(v) => onProvider(v as "green_api" | "manus_wa")}
      className="flex gap-4"
    >
      <div className="flex items-center gap-2">
        <RadioGroupItem
          value="green_api"
          id="wa-prov-pick-green"
          disabled={!hasGreen && !hasManus}
        />
        <Label htmlFor="wa-prov-pick-green" className="cursor-pointer text-sm">
          Green API {hasGreen ? "" : "(אין חיבור)"}
        </Label>
      </div>
      <div className="flex items-center gap-2">
        <RadioGroupItem
          value="manus_wa"
          id="wa-prov-pick-manus"
          disabled={!hasManus && !hasGreen}
        />
        <Label htmlFor="wa-prov-pick-manus" className="cursor-pointer text-sm">
          Manus WA {hasManus ? "" : "(אין חיבור)"}
        </Label>
      </div>
    </RadioGroup>
  );
}
