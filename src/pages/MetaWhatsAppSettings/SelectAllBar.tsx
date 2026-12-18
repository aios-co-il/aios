import { Button } from "@/components/ui/button";
import type { Integration, MetaAsset } from "./types";

type Props = {
  assets: Array<MetaAsset>;
  integrations: Array<Integration>;
  selectedPhones: Array<string>;
  setSelectedPhones: (phones: Array<string>) => void;
};

/** How many numbers are picked, with select-all over the ones not yet connected. */
export function SelectAllBar({
  assets,
  integrations,
  selectedPhones,
  setSelectedPhones,
}: Props) {
  const connectedIds = new Set(
    integrations
      .map((integration) => integration.settings?.phone_number_id)
      .filter(Boolean),
  );
  const available = assets.flatMap((account) =>
    account.phone_numbers
      .filter((phone) => !connectedIds.has(phone.id))
      .map((phone) => `${account.waba_id}::${phone.id}`),
  );
  if (!available.length) {
    return null;
  }
  const allSelected = available.every((value) =>
    selectedPhones.includes(value),
  );
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/40 p-3">
      <span className="text-sm">
        {selectedPhones.length
          ? `${selectedPhones.length} מספרים נבחרו לחיבור`
          : "בחרו מספר אחד או כמה מספרים"}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setSelectedPhones(allSelected ? [] : available)}
      >
        {allSelected ? "נקה בחירה" : "בחר הכול"}
      </Button>
    </div>
  );
}
