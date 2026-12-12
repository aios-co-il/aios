import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { AssetPicker } from "./AssetPicker";
import { DiagnoseSection } from "./DiagnoseSection";
import { ManualFields } from "./ManualFields";
import { ManualSync } from "./ManualSync";
import { ManualTokenAlert } from "./ManualTokenAlert";
import type { useDiagnose } from "./useLineActions";
import type { ManualConnect } from "./useManualConnect";
import type { Integration, MetaConfig } from "./types";

type Props = {
  manual: ManualConnect;
  config: MetaConfig | undefined;
  integrations: Array<Integration>;
  diagnoseMutation: ReturnType<typeof useDiagnose>;
  metaHidden: boolean;
};

/** The manual Access Token + PIN route: the reliable one for Pending numbers. */
export function ManualConnectCard({
  manual,
  config,
  integrations,
  diagnoseMutation,
  metaHidden,
}: Props) {
  const { showManual, setShowManual, assets } = manual;
  return (
    <Card
      id="meta-manual-connect"
      className={metaHidden ? "hidden" : "mb-6 border-emerald-500/40"}
    >
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <KeyRound className="h-5 w-5 text-emerald-600" />
              חיבור ידני עם Access Token + PIN
            </CardTitle>
            <CardDescription>
              המסלול הנכון למספר Pending: אסימון System User, PIN בן 6 ספרות,
              סנכרון, בחירת מספר וחיבור. AIOS מריצה את הרישום ל־Cloud API.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowManual((value) => !value)}
          >
            {showManual ? "הסתרה" : "פתיחה"}
          </Button>
        </div>
      </CardHeader>
      {showManual && (
        <CardContent className="space-y-5">
          <ManualTokenAlert config={config} />
          <ManualFields manual={manual} config={config} />
          <ManualSync manual={manual} config={config} />
          {assets && (
            <AssetPicker
              manual={manual}
              assets={assets}
              integrations={integrations}
            />
          )}

          <Separator />

          <DiagnoseSection diagnoseMutation={diagnoseMutation} />
        </CardContent>
      )}
    </Card>
  );
}
