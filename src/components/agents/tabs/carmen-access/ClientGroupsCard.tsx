import { MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  accessFlagsFor,
  DEFAULT_GROUP_REPLY_LEVEL,
} from "../../../../../supabase/functions/_shared/carmen/group-reply-level.ts";
import { ClientGroupRowEditor } from "./ClientGroupRowEditor";
import type { AccessDraft } from "./useAccessDraft";
import type { ConversationAccessQueries } from "./useConversationAccessQueries";

/** The client ↔ group links: whom Carmen answers in each client's group. */
export function ClientGroupsCard({
  data,
  draft,
}: {
  data: ConversationAccessQueries;
  draft: AccessDraft;
}) {
  const { clients, manusGroupIdSet } = data;
  const { clientRows, setClientRows } = draft;

  function addClientGroupRow() {
    const c = (clients || []).find(
      (cl) => cl.whatsapp_group_id && manusGroupIdSet.has(cl.whatsapp_group_id),
    );
    setClientRows([
      ...clientRows,
      {
        client_id: c?.id || "",
        whatsapp_group_id: c?.whatsapp_group_id || "",
        ...accessFlagsFor(DEFAULT_GROUP_REPLY_LEVEL),
        info_boundary: "external_only",
      },
    ]);
  }

  return (
    <Card className="p-4 space-y-4 w-full">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={addClientGroupRow}
          className="self-end"
        >
          + לקוח ↔ קבוצה
        </Button>
        <h3 className="font-medium flex items-center gap-2 justify-end">
          <MessageSquare className="h-4 w-4 shrink-0" />
          לקוח ↔ קבוצה (scope)
        </h3>
      </div>
      <p className="text-xs text-muted-foreground text-right">
        לכל קבוצת לקוח: רק אוטומציות (כרמן לא עונה), עונה לצוות, או עונה לצוות
        וללקוח. לקוח מקבל תודה קבועה, והבקשה שלו עוברת לצוות בפרטי.
      </p>
      {clientRows.map((row, idx) => (
        <ClientGroupRowEditor
          key={idx}
          row={row}
          idx={idx}
          data={data}
          draft={draft}
        />
      ))}
    </Card>
  );
}
