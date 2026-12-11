import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ManualConnect } from "./useManualConnect";
import type { MetaConfig } from "./types";

type Props = { manual: ManualConnect; config: MetaConfig | undefined };

/** Steps 1-2 of the manual card: the PIN, the token and the optional ids. */
export function ManualFields({ manual, config }: Props) {
  const {
    manualPin,
    setManualPin,
    manualToken,
    setManualToken,
    setAssets,
    setSelectedPhones,
    manualWabaId,
    setManualWabaId,
    manualBusinessId,
    setManualBusinessId,
  } = manual;
  return (
    <>
      <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/5 p-4">
        <Label htmlFor="meta-wa-manual-pin-top">
          1. PIN בן 6 ספרות לרישום Cloud API
        </Label>
        <Input
          id="meta-wa-manual-pin-top"
          value={manualPin}
          onChange={(event) =>
            setManualPin(event.target.value.replace(/\D/g, "").slice(0, 6))
          }
          inputMode="numeric"
          dir="ltr"
          placeholder="למשל 482193"
          className="max-w-48 bg-background"
        />
        <p className="text-xs text-muted-foreground">
          אתם בוחרים את הקוד ושומרים אותו. בלי PIN המספר ישאר Pending ולא יתחבר.
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="meta-wa-token">2. Access Token</Label>
        <Input
          id="meta-wa-token"
          type="password"
          value={manualToken}
          onChange={(event) => {
            setManualToken(event.target.value);
            setAssets(null);
            setSelectedPhones([]);
          }}
          dir="ltr"
          autoComplete="off"
          placeholder={
            config?.has_saved_token
              ? "השאירו ריק כדי להשתמש באסימון השמור"
              : "EAAG..."
          }
          className="font-mono text-xs"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="meta-wa-waba-id">
            WhatsApp Business Account ID
            <span className="text-muted-foreground"> — אופציונלי</span>
          </Label>
          <Input
            id="meta-wa-waba-id"
            value={manualWabaId}
            onChange={(event) =>
              setManualWabaId(event.target.value.replace(/\D/g, ""))
            }
            dir="ltr"
            inputMode="numeric"
            placeholder="104938271625483"
            className="font-mono text-xs"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="meta-wa-business-id">
            Business Portfolio ID
            <span className="text-muted-foreground"> — אופציונלי</span>
          </Label>
          <Input
            id="meta-wa-business-id"
            value={manualBusinessId}
            onChange={(event) =>
              setManualBusinessId(event.target.value.replace(/\D/g, ""))
            }
            dir="ltr"
            inputMode="numeric"
            placeholder="1029384756102938"
            className="font-mono text-xs"
          />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        מלאו את השדות האלה רק אם השליפה האוטומטית לא מוצאת את החשבון. את ה־WABA
        ID רואים ב־App Dashboard → WhatsApp → API Setup, או ב־Business Settings
        → WhatsApp accounts.
      </p>
    </>
  );
}
