import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { needsCloudRegistration } from "./metaAuth";
import type { Integration, MetaAsset } from "./types";

type Props = {
  account: MetaAsset;
  phone: MetaAsset["phone_numbers"][number];
  integrations: Array<Integration>;
  selectedPhones: Array<string>;
  setSelectedPhones: (
    update: (current: Array<string>) => Array<string>,
  ) => void;
};

/** One number to tick for connecting; numbers already connected stay ticked and locked. */
export function PhoneOption({
  account,
  phone,
  integrations,
  selectedPhones,
  setSelectedPhones,
}: Props) {
  const value = `${account.waba_id}::${phone.id}`;
  const alreadyConnected = integrations.some(
    (integration) => integration.settings?.phone_number_id === phone.id,
  );
  const checked = alreadyConnected || selectedPhones.includes(value);
  return (
    <Label
      htmlFor={`phone-${phone.id}`}
      className={`flex items-center gap-3 rounded-md border p-3 ${
        alreadyConnected ? "cursor-default bg-muted/40" : "cursor-pointer"
      }`}
    >
      <Checkbox
        id={`phone-${phone.id}`}
        checked={checked}
        disabled={alreadyConnected}
        onCheckedChange={(next) => {
          setSelectedPhones((current) =>
            next
              ? [...new Set([...current, value])]
              : current.filter((item) => item !== value),
          );
        }}
      />
      <span className="flex-1">
        <span className="block font-medium" dir="ltr">
          {phone.display_phone_number || phone.id}
        </span>
        <span className="block text-xs font-normal text-muted-foreground">
          {phone.verified_name || "ללא שם מאומת"}
        </span>
      </span>
      {alreadyConnected && <Badge variant="outline">כבר מחובר</Badge>}
      {phone.is_on_biz_app && <Badge variant="secondary">Coexistence</Badge>}
      {!alreadyConnected && needsCloudRegistration(phone) && (
        <Badge variant="destructive">דורש PIN</Badge>
      )}
    </Label>
  );
}
