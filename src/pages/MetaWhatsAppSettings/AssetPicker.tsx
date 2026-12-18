import { CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AssetAccount } from "./AssetAccount";
import { SelectAllBar } from "./SelectAllBar";
import type { ManualConnect } from "./useManualConnect";
import type { Integration, MetaAsset } from "./types";

type Props = {
  manual: ManualConnect;
  assets: Array<MetaAsset>;
  integrations: Array<Integration>;
};

/** The synced accounts to pick numbers from, the PIN state and the connect button. */
export function AssetPicker({ manual, assets, integrations }: Props) {
  const {
    metaAppId,
    selectedPhones,
    setSelectedPhones,
    selectedPhonesNeedPin,
    manualPin,
    connectManualMutation,
  } = manual;
  return (
    <div className="space-y-3">
      <SelectAllBar
        assets={assets}
        integrations={integrations}
        selectedPhones={selectedPhones}
        setSelectedPhones={setSelectedPhones}
      />
      {assets.length === 0 && (
        <p className="text-sm text-muted-foreground">
          לא נמצאו חשבונות WhatsApp Business.
        </p>
      )}
      {assets.map((account) => (
        <AssetAccount
          key={account.waba_id}
          account={account}
          metaAppId={metaAppId}
          integrations={integrations}
          selectedPhones={selectedPhones}
          setSelectedPhones={setSelectedPhones}
        />
      ))}

      {selectedPhonesNeedPin && !/^\d{6}$/.test(manualPin) && (
        <Alert className="border-destructive/40">
          <KeyRound className="h-4 w-4" />
          <AlertTitle>חסר PIN</AlertTitle>
          <AlertDescription className="text-sm">
            המספר דורש רישום Cloud API. גללו לראש החיבור הידני והזינו PIN בן 6
            ספרות בשלב 1, ואז לחצו חיבור.
          </AlertDescription>
        </Alert>
      )}

      {selectedPhonesNeedPin && /^\d{6}$/.test(manualPin) && (
        <Alert className="border-emerald-500/40">
          <CheckCircle2 className="h-4 w-4" />
          <AlertTitle>PIN מוכן</AlertTitle>
          <AlertDescription className="text-sm">
            הקוד שהזנתם בראש הכרטיס ישמש לרישום המספר. לחצו חיבור להשלמה.
          </AlertDescription>
        </Alert>
      )}

      <Button
        onClick={() => connectManualMutation.mutate()}
        disabled={
          !selectedPhones.length ||
          connectManualMutation.isPending ||
          (selectedPhonesNeedPin && !/^\d{6}$/.test(manualPin))
        }
      >
        {connectManualMutation.isPending && (
          <Loader2 className="ml-2 h-4 w-4 animate-spin" />
        )}
        {selectedPhonesNeedPin && !/^\d{6}$/.test(manualPin)
          ? "הזינו PIN בשלב 1 למעלה"
          : selectedPhones.length === 1
            ? "4. חיבור המספר הנבחר"
            : `4. חיבור ${selectedPhones.length} המספרים שנבחרו`}
      </Button>
    </div>
  );
}
