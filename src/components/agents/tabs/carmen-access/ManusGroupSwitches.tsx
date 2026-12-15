import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { AccessDraft } from "./useAccessDraft";
import type { ConversationAccessQueries } from "./useConversationAccessQueries";

/** The direct-address and all-groups switches, and select-all / clear. */
export function ManusGroupSwitches({
  data,
  draft,
}: {
  data: ConversationAccessQueries;
  draft: AccessDraft;
}) {
  const { manusGroups } = data;
  const {
    requireDirect,
    setRequireDirect,
    openMemberGroups,
    setOpenMemberGroups,
    setGroupIds,
  } = draft;

  function selectAllGroups() {
    if (openMemberGroups) {
      return;
    }
    setGroupIds((manusGroups || []).map((g: { id: string }) => g.id));
  }

  function clearAllGroups() {
    if (openMemberGroups) {
      return;
    }
    setGroupIds([]);
  }

  return (
    <>
      <div className="space-y-2 w-full">
        <div className="flex w-full flex-row-reverse items-center justify-between gap-3 rounded-md border px-3 py-2">
          <Label
            htmlFor="require-direct"
            className="cursor-pointer text-right flex-1"
          >
            חובה לפנות «כרמן» ישירות (לא מגיבה לשיחה עליה בגוף שלישי)
          </Label>
          <Switch
            checked={requireDirect}
            onCheckedChange={setRequireDirect}
            id="require-direct"
          />
        </div>
        <div className="flex w-full flex-row-reverse items-center justify-between gap-3 rounded-md border px-3 py-2 bg-muted/30">
          <Label
            htmlFor="open-member"
            className="cursor-pointer text-right flex-1"
          >
            <span className="font-medium">כל קבוצות Manus</span>
            <span className="block text-[11px] text-muted-foreground font-normal">
              כרמן מורשית בכל קבוצה שבה היא חברה — הרשימה למטה להצגה בלבד
            </span>
          </Label>
          <Switch
            checked={openMemberGroups}
            onCheckedChange={(v) => {
              setOpenMemberGroups(v);
              if (v) {
                setGroupIds(
                  (manusGroups || []).map((g: { id: string }) => g.id),
                );
              }
            }}
            id="open-member"
          />
        </div>
      </div>

      {!openMemberGroups && (manusGroups || []).length > 0 && (
        <div className="flex flex-wrap gap-2 justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={selectAllGroups}
          >
            סמן את כולן
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clearAllGroups}
          >
            נקה בחירה
          </Button>
        </div>
      )}
    </>
  );
}
