import { Loader2 } from "lucide-react";
import {
  CLIENT_AUTO_SEND_KINDS,
  CLIENT_AUTO_SEND_TARGETS,
} from "./clientAutoSendLabels";
import { KindRow } from "./matrix/KindRow";
import { TargetHeader } from "./matrix/TargetHeader";
import { useClientAutoSendOptIns } from "./useClientAutoSendOptIns";
import { useClientCardTargets } from "./useClientCardTargets";
import { useSetClientAutoSend } from "./useSetClientAutoSend";

const READ_ONLY_HINT =
  "רק בעלים, בעלי סוכנות או מנהל הצוות של הלקוח יכולים לשנות";

const PERMISSION_CHECK_FAILED =
  "בדיקת ההרשאה לשינוי נכשלה, ולכן ההגדרה מוצגת לקריאה בלבד";

/**
 * One switch per kind (rows) and target (columns). A switch is off limits
 * when the viewer may not manage the card, while another switch is being
 * saved, and while it is off for a target the card has no address of.
 */
export function AutoSendMatrix({ clientId }: { clientId: string }) {
  const { optIns, canManage } = useClientAutoSendOptIns(clientId);
  const card = useClientCardTargets(clientId);
  const save = useSetClientAutoSend(clientId);
  if (optIns.isPending || card.isPending || canManage.isPending) {
    return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />;
  }
  if (optIns.isError || card.isError) {
    return <p className="text-sm text-destructive">טעינת ההגדרה נכשלה</p>;
  }
  // A failed permission check leaves the switches read-only, and says so.
  const editable = canManage.data === true;
  return (
    <div className="space-y-2">
      {canManage.isError && (
        <p className="text-xs text-destructive">{PERMISSION_CHECK_FAILED}</p>
      )}
      {canManage.isSuccess && !editable && (
        <p className="text-xs text-muted-foreground">{READ_ONLY_HINT}</p>
      )}
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40">
              <th />
              {CLIENT_AUTO_SEND_TARGETS.map((target) => (
                <TargetHeader
                  key={target}
                  target={target}
                  onCard={card.data.targets[target]}
                />
              ))}
            </tr>
          </thead>
          <tbody>
            {CLIENT_AUTO_SEND_KINDS.map((kind) => (
              <KindRow
                key={kind}
                kind={kind}
                optIns={optIns.data}
                card={card.data}
                editable={editable}
                save={save}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
