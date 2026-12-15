import type { UseMutationResult } from "@tanstack/react-query";
import { Loader2, Users } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ManusGroupItem } from "./ManusGroupItem";
import { ManusGroupsHelp } from "./ManusGroupsHelp";
import { ManusGroupSwitches } from "./ManusGroupSwitches";
import type { AccessDraft } from "./useAccessDraft";
import type { ConversationAccessQueries } from "./useConversationAccessQueries";

type Action = Pick<
  UseMutationResult<unknown, Error, void>,
  "mutate" | "isPending"
>;

/** Which Manus groups Carmen may answer in, and the introduce-yourself button. */
export function ManusGroupsCard({
  data,
  draft,
  groupsCountMismatch,
  syncing,
  introduce,
}: {
  data: ConversationAccessQueries;
  draft: AccessDraft;
  groupsCountMismatch: boolean;
  syncing: boolean;
  introduce: Action;
}) {
  const { manusGroups, manusSyncInfo } = data;
  const { openMemberGroups, groupIds } = draft;

  return (
    <Card className="p-4 space-y-4 w-full">
      <h3 className="font-medium flex items-center gap-2 justify-end">
        <Users className="h-4 w-4 shrink-0" />
        באילו קבוצות כרמן מורשית להגיב?
      </h3>

      <ManusGroupsHelp manusSyncInfo={manusSyncInfo} />

      {groupsCountMismatch && (
        <Alert variant="destructive" className="text-right" dir="rtl">
          <AlertDescription className="text-xs">
            מ-Manus ידוע על {manusSyncInfo?.count} קבוצות, אבל מוצגות רק{" "}
            {(manusGroups || []).length}. לחץ «סנכרן קבוצות מ-Manus» לרענון מלא
            מה-Gateway.
          </AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {syncing
            ? "מסנכרן קבוצות מ-Manus…"
            : manusSyncInfo?.hasSync
              ? `${(manusGroups || []).length} קבוצות מ-Manus · סונכרון אחרון: ${manusSyncInfo.syncedAt ? new Date(manusSyncInfo.syncedAt).toLocaleString("he-IL") : "—"}`
              : "טרם בוצע סנכרון מ-Manus — מסנכרן אוטומטית…"}
        </span>
        {!openMemberGroups && (manusGroups || []).length > 0 && (
          <span>
            {groupIds.length} / {(manusGroups || []).length} מסומנות להגיבה
          </span>
        )}
      </div>

      <ManusGroupSwitches data={data} draft={draft} />

      <ScrollArea className="h-64 w-full border rounded-md p-2">
        {(manusGroups || []).length === 0 ? (
          <div className="text-xs text-muted-foreground text-right space-y-2 py-4 px-2">
            <p className="font-medium text-foreground">
              אין עדיין קבוצות Manus לרשימה
            </p>
            <p>
              לחץ <strong>סנכרן קבוצות מ-Manus</strong> למשוך את כל הקבוצות שבהן
              כרמן חברה.
            </p>
          </div>
        ) : (
          (manusGroups || []).map((g) => (
            <ManusGroupItem key={g.id} group={g} data={data} draft={draft} />
          ))
        )}
      </ScrollArea>
      {!openMemberGroups && groupIds.length > 0 && (
        <p className="text-[11px] text-muted-foreground text-right">
          נשמרו {groupIds.length} קבוצות מורשות — כרמן תענה בהן בלבד (בנוסף
          לבדיקת זהות שולח).
        </p>
      )}
      <div className="flex flex-col items-end gap-1">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={introduce.isPending}
          onClick={() => introduce.mutate()}
        >
          {introduce.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : null}
          הציגי את עצמך ושלחי קודים
        </Button>
        <p className="text-[11px] text-muted-foreground text-right">
          כל קבוצה מאושרת משויכת ללקוח ולסוכנות. כרמן מציגה את עצמה כמנהלת
          השיווק הדיגיטלי של הסוכנות, שולחת קוד פרטי, והקוד נכתב בקבוצה.
        </p>
      </div>
    </Card>
  );
}
