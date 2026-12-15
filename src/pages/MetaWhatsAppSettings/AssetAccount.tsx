import { OtherAppsAlert } from "./OtherAppsAlert";
import { PhoneOption } from "./PhoneOption";
import type { Integration, MetaAsset } from "./types";

type Props = {
  account: MetaAsset;
  metaAppId: string;
  integrations: Array<Integration>;
  selectedPhones: Array<string>;
  setSelectedPhones: (
    update: (current: Array<string>) => Array<string>,
  ) => void;
};

/** One WhatsApp Business Account found by the sync, with its numbers. */
export function AssetAccount({
  account,
  metaAppId,
  integrations,
  selectedPhones,
  setSelectedPhones,
}: Props) {
  return (
    <div className="rounded-lg border p-4">
      <div className="mb-3">
        <div className="font-semibold">
          {account.name || "WhatsApp Business Account"}
        </div>
        <div className="font-mono text-xs text-muted-foreground" dir="ltr">
          {account.waba_id}
        </div>
      </div>
      {account.error && (
        <p className="text-sm text-destructive">{account.error}</p>
      )}
      <OtherAppsAlert account={account} metaAppId={metaAppId} />
      {account.phone_numbers.length === 0 && !account.error && (
        <p className="text-sm text-muted-foreground">אין מספרים בחשבון הזה.</p>
      )}
      <div className="grid gap-2">
        {account.phone_numbers.map((phone) => (
          <PhoneOption
            key={phone.id}
            account={account}
            phone={phone}
            integrations={integrations}
            selectedPhones={selectedPhones}
            setSelectedPhones={setSelectedPhones}
          />
        ))}
      </div>
    </div>
  );
}
