import { useEffect, useMemo, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import {
  connectionLabel,
  type WaIntegration,
} from "./wa-provider/connectionLabel";
import { ProviderRadio } from "./wa-provider/ProviderRadio";

interface Props {
  integrations: Array<WaIntegration> | undefined;
  value: string | undefined;
  onChange: (id: string) => void;
}

/**
 * Picks a WhatsApp connection: first the provider (Green API or Manus), then
 * one of its connections; a provider with a single connection picks it.
 */
export function WaProviderConnectionPicker({
  integrations,
  value,
  onChange,
}: Props) {
  const list = integrations || [];
  const hasGreen = list.some((i) => i.integration_type === "green_api");
  const hasManus = list.some((i) => i.integration_type === "manus_wa");

  // Derive initial provider from currently selected integration if any
  const currentIntegration = list.find((i) => i.id === value);
  const [provider, setProvider] = useState<"green_api" | "manus_wa">(
    (currentIntegration?.integration_type as "green_api" | "manus_wa") ||
      (hasGreen ? "green_api" : hasManus ? "manus_wa" : "green_api"),
  );

  // Keep provider in sync if integration changes externally
  useEffect(() => {
    if (
      currentIntegration &&
      currentIntegration.integration_type !== provider
    ) {
      setProvider(
        currentIntegration.integration_type as "green_api" | "manus_wa",
      );
    }
  }, [currentIntegration?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = useMemo(
    () => list.filter((i) => i.integration_type === provider),
    [list, provider],
  );

  // Auto-pick when exactly one option of selected provider
  useEffect(() => {
    if (filtered.length === 0) {
      return;
    }
    const stillValid = value && filtered.some((i) => i.id === value);
    if (!stillValid) {
      if (filtered.length === 1) {
        onChange(filtered[0].id);
      } else if (value) {
        onChange("");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, filtered.length]);

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label className="text-xs">ספק WhatsApp</Label>
        <ProviderRadio
          provider={provider}
          onProvider={setProvider}
          hasGreen={hasGreen}
          hasManus={hasManus}
        />
      </div>

      <div className="space-y-1">
        <Label className="text-xs">חיבור</Label>
        <Select value={value || ""} onValueChange={onChange}>
          <SelectTrigger>
            <SelectValue
              placeholder={
                filtered.length
                  ? "בחר חיבור..."
                  : `אין חיבור ${provider === "manus_wa" ? "Manus" : "Green API"} פעיל`
              }
            />
          </SelectTrigger>
          <SelectContent className="bg-background z-[100]">
            {filtered.length === 0 ? (
              <div className="py-2 px-3 text-sm text-muted-foreground">
                לא נמצאו חיבורים
              </div>
            ) : (
              filtered.map((i) => {
                const { name, idShort } = connectionLabel(i);
                return (
                  <SelectItem key={i.id} value={i.id}>
                    {name}
                    {idShort ? ` (··${idShort})` : ""}
                  </SelectItem>
                );
              })
            )}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
